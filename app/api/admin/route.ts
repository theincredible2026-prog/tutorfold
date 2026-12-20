import {neon} from '@neondatabase/serverless'
import {cookies} from 'next/headers'
import {randomBytes,createHash,timingSafeEqual,pbkdf2} from 'node:crypto'
import {z} from 'zod'
export const runtime='nodejs'
const name=z.string().trim().min(1).max(100),day=z.string().date().refine(x=>x>='2000-01-01'&&x<'2200-01-01')
const amount=z.number().int().positive().max(100000000)
const profile=z.object({name,owner:name,phone:z.string().max(22)})
const cookieName='classfold_operator'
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
  if(req.headers.get('x-classfold')!=='1'||req.headers.get('sec-fetch-site')==='cross-site'||origin&&new URL(origin).host!==req.headers.get('host'))return fail('Invalid request',403)
  const body=await req.json() as Record<string,any>,action=String(body.action||''),now=Date.now(),db=sql()
  const jar=await cookies(),raw=jar.get(cookieName)?.value||'',visitor=raw?tokenHash('operator-v2:'+raw):''
  const sessions=visitor?await db`SELECT username,admin FROM sessions WHERE token_hash=${visitor} AND admin=TRUE AND username IS NULL AND expires>${now}`:[]
  const session=sessions[0] as {username:string|null,admin:boolean}|undefined
  const admin=Boolean(session?.admin)
  if(action==='load')return reply({admin})
  if(action==='logout'){
   if(visitor)await db`DELETE FROM sessions WHERE token_hash=${visitor}`
   jar.delete(cookieName);return reply({admin:false})
  }
  if(action==='adminLogin'){
   const secret=process.env.CLASSFOLD_ADMIN_KEY||''
   const [scheme,salt,expected]=secret.split(':')
   if(body.username!=='admin'||scheme!=='pbkdf2-v2'||!salt||!expected||typeof body.password!=='string'||body.password.length>128)return fail('Check the admin username and password.',403)
   const actual=await new Promise<string>((resolve,reject)=>pbkdf2(body.password,salt,600000,32,'sha256',(error,key)=>error?reject(error):resolve(key.toString('hex'))))
   if(!safeEqual(actual,expected))return fail('Check the admin username and password.',403)
   const token=randomBytes(32).toString('base64url'),digest=tokenHash('operator-v2:'+token)
   await db`INSERT INTO sessions(token_hash,username,admin,expires) VALUES(${digest},NULL,TRUE,${now+86400000})`
   if(visitor)await db`DELETE FROM sessions WHERE token_hash=${visitor}`
   jar.set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:86400})
   return reply({admin:true})
  }
  if(action==='analytics'){
   if(!admin)return fail('Operator access required',403)
   const metrics=await db`WITH visits AS (
    SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date-(f.started AT TIME ZONE 'Asia/Kolkata')::date AS age,
    f.entry,f.source,f.events, a.username IS NOT NULL AS registered,
    coalesce(jsonb_array_length(a.data->'courses')>0,false) AS course,
    coalesce(jsonb_array_length(a.data->'people')>0,false) AS student
    FROM funnel f LEFT JOIN accounts a ON a.signup_visit=f.visit AND a.self_registered
    WHERE f.started>now()-interval '30 days')
    SELECT age,entry,source,events,registered,course,student,count(*)::int AS n
    FROM visits GROUP BY 1,2,3,4,5,6,7`
   return reply({metrics})
  }
  if(['create','reset','list'].includes(action)){
   if(!admin)return fail('Operator access required',403)
   if(action==='list'){
    const accounts=await db`SELECT username,data->>'name' AS name,temporary,created_at,self_registered FROM accounts ORDER BY created_at DESC NULLS LAST,username`
    return reply({accounts:accounts.map(a=>({username:a.username,name:a.name,created:a.created_at,self:a.self_registered,temporary:a.temporary?1:0}))})
   }
   const username=String(body.username||'').trim().toLowerCase()
   if(username==='admin')return fail('Reserved account name.')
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
  return fail('Invalid action')
 }catch{return fail('Unable to reach the database. Try again.',503)}
}
