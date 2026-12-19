import {neon} from '@neondatabase/serverless'
import {cookies} from 'next/headers'
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
import {z} from 'zod'
export const runtime='nodejs'
const name=z.string().trim().min(1).max(100),day=z.string().date().refine(x=>x>='2000-01-01'&&x<'2200-01-01')
const amount=z.number().int().positive().max(100000000)
const profile=z.object({name,owner:name,phone:z.string().max(22)})
const dataSchema=profile.extend({
 courses:z.array(z.object({id:name,name,grade:name,time:z.string().max(100),art:z.number().int().min(0).max(5)})),
 people:z.array(z.object({id:name,name,phone:z.string().regex(/^\d{10,15}$/),parent:z.string().max(100)})),
 links:z.array(z.object({id:name,student:name,course:name,start:day,period:z.enum(['Monthly','Yearly']),amount,paid:z.array(z.object({date:day,due:day,amount}))})),
 seen:z.array(name).max(10)
})
const cookieName='classfold_session'
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
const tokenHash=(value:string)=>createHash('sha256').update(value).digest('hex')
const sql=()=>{if(!process.env.DATABASE_URL)throw Error('DATABASE_URL missing');return neon(process.env.DATABASE_URL)}
async function hash(pass:string,salt=randomBytes(16).toString('hex')){
 const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256)
 return salt+':'+btoa(String.fromCharCode(...new Uint8Array(bits)))
}
type Account={username:string,digest:string,temporary:boolean,version:number,data:object,until_time:number,failures:number}
function safeEqual(left:string,right:string){
 const a=Buffer.from(left),b=Buffer.from(right)
 return a.length===b.length&&timingSafeEqual(a,b)
}
export async function POST(req:Request){
 try{
  const origin=req.headers.get('origin')
  if(req.headers.get('x-classfold')!=='1'||req.headers.get('sec-fetch-site')==='cross-site'||origin&&origin!==new URL(req.url).origin)return fail('Invalid request',403)
  const body=await req.json() as Record<string,any>,action=String(body.action||''),now=Date.now(),db=sql()
  const jar=await cookies(),raw=jar.get(cookieName)?.value||'',visitor=raw?tokenHash(raw):''
  const sessions=visitor?await db`SELECT username,admin FROM sessions WHERE token_hash=${visitor} AND expires>${now}`:[]
  const session=sessions[0] as {username:string|null,admin:boolean}|undefined
  const admin=Boolean(session?.admin)
  if(action==='logout'){
   if(visitor)await db`DELETE FROM sessions WHERE token_hash=${visitor}`
   jar.delete(cookieName);return reply({admin:false})
  }
  if(action==='adminLogin'){
   const secret=process.env.CLASSFOLD_ADMIN_KEY||''
   if(secret.length<32||!safeEqual(String(body.key||''),secret))return fail('Check the operator key.',403)
   const token=randomBytes(32).toString('base64url'),digest=tokenHash(token)
   await db`INSERT INTO sessions(token_hash,username,admin,expires) VALUES(${digest},${session?.username||null},TRUE,${now+86400000})`
   if(visitor)await db`DELETE FROM sessions WHERE token_hash=${visitor}`
   jar.set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:86400})
   return reply({admin:true})
  }
  if(['create','reset','list'].includes(action)){
   if(!admin)return fail('Operator access required',403)
   if(action==='list'){
    const accounts=await db`SELECT username,data->>'name' AS name,temporary FROM accounts ORDER BY name`
    return reply({accounts:accounts.map(a=>({username:a.username,name:a.name,temporary:a.temporary?1:0}))})
   }
   const username=String(body.username||'').trim().toLowerCase()
   if(!/^[a-z0-9._-]{3,40}$/.test(username))return fail('Use 3–40 letters, numbers, dots, dashes or underscores.')
   const password=randomBytes(12).toString('base64url'),digest=await hash(password)
   if(action==='create'){
    const info=profile.safeParse(body.profile)
    if(!info.success)return fail('Enter the centre and owner details.')
    const data={...info.data,people:[],courses:[],links:[],seen:[]}
    const added=await db`INSERT INTO accounts(username,digest,temporary,data) VALUES(${username},${digest},TRUE,${JSON.stringify(data)}::jsonb) ON CONFLICT DO NOTHING RETURNING username`
    if(!added.length)return fail('This account name is already taken.')
   }else{
    const updated=await db`UPDATE accounts SET digest=${digest},temporary=TRUE,failures=0,until_time=0 WHERE username=${username} RETURNING username`
    if(!updated.length)return fail('Unknown account.')
    await db`DELETE FROM sessions WHERE username=${username}`
   }
   return reply({username,password})
  }
  let row:Account|undefined
  if(action==='login'){
   const username=String(body.username||'').trim().toLowerCase()
   const rows=await db`SELECT * FROM accounts WHERE username=${username}`
   row=rows[0] as Account|undefined
   if(row&&Number(row.until_time)>now)return fail('Too many attempts. Try again in 5 minutes.')
   const digest=await hash(String(body.password||'').slice(0,160),row?.digest.split(':')[0])
   if(!row||!safeEqual(digest,row.digest)){
    if(row)await db`UPDATE accounts SET failures=(failures+1)%5,until_time=CASE WHEN failures>=4 THEN ${now+300000} ELSE 0 END WHERE username=${username}`
    return fail('Check your account name and password.')
   }
   await db`UPDATE accounts SET failures=0 WHERE username=${username}`
   const token=randomBytes(32).toString('base64url'),digestToken=tokenHash(token)
   await db`INSERT INTO sessions(token_hash,username,admin,expires) VALUES(${digestToken},${username},${admin},${now+86400000})`
   if(visitor)await db`DELETE FROM sessions WHERE token_hash=${visitor}`
   jar.set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:86400})
  }else if(session?.username){
   const rows=await db`SELECT * FROM accounts WHERE username=${session.username}`
   row=rows[0] as Account|undefined
  }
  if(!row)return action==='load'?reply({admin}):fail('Sign in to your centre again.',401)
  if(!['load','login'].includes(action)&&row.username!==body.account)return fail('Account changed. Reload this page.',409)
  if(action==='change'){
   const password=String(body.password||'')
   if(password.length<10||password.length>128||password.trim().length<10)return fail('Choose a password with 10–128 characters.')
   if(safeEqual(await hash(password,row.digest.split(':')[0]),row.digest))return fail('Choose a different password.')
   const changed=await db`UPDATE accounts SET digest=${await hash(password)},temporary=FALSE WHERE username=${row.username} AND digest=${row.digest} RETURNING username`
   if(!changed.length)return fail('Please sign in again.',409)
   await db`DELETE FROM sessions WHERE username=${row.username} AND token_hash<>${tokenHash(jar.get(cookieName)?.value||'')}`
   row.temporary=false
  }
  if(row.temporary)return reply({admin,account:row.username,temporary:true})
  if(action==='save'){
   const data=dataSchema.safeParse(body.data)
   if(!data.success)return fail('Check the names, phone numbers, fee amounts and dates.')
   const payload=JSON.stringify(data.data)
   if(new TextEncoder().encode(payload).length>1800000)return fail('Centre storage limit reached. Export the fee records before continuing.')
   const changed=await db`UPDATE accounts SET data=${payload}::jsonb,version=version+1 WHERE username=${row.username} AND version=${Number(body.version)} RETURNING version`
   if(!changed.length)return fail('Newer changes are available. Reload before editing.',409)
   return reply({version:changed[0].version})
  }
  return reply({admin,account:row.username,version:row.version,data:row.data})
 }catch(error){
  console.error('Centre API failed',error instanceof Error?error.message:'Unknown error')
  return fail('Database unavailable. Please retry.',503)
 }
}
