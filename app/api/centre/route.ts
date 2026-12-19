import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../../chatgpt-auth'
import {z} from 'zod'
const name=z.string().trim().min(1).max(100), day=z.string().date().refine(x=>x>='2000-01-01'&&x<'2200-01-01')
const amount=z.number().int().positive().max(100000000)
const profile=z.object({name,owner:name,phone:z.string().max(22)})
const dataSchema=profile.extend({
 courses:z.array(z.object({id:name,name,grade:name,time:z.string().max(100),art:z.number().int().min(0).max(5)})),
 people:z.array(z.object({id:name,name,phone:z.string().regex(/^\d{10,15}$/),parent:z.string().max(100)})),
 links:z.array(z.object({id:name,student:name,course:name,start:day,period:z.enum(['Monthly','Yearly']),amount,paid:z.array(z.object({date:day,due:day,amount}))})),
 seen:z.array(name).max(10)
})
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
async function hash(pass:string,salt=crypto.randomUUID() as string){
 const e=new TextEncoder(),key=await crypto.subtle.importKey('raw',e.encode(pass),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:e.encode(salt),iterations:100000,hash:'SHA-256'},key,256)
 return salt+':'+btoa(String.fromCharCode(...new Uint8Array(bits)))
}
type Row={username:string,digest:string,temporary:number,version:number,data:string,until_time:number,failures:number}
export async function POST(req:Request){
 try{
 if(req.headers.get('x-classfold')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return fail('Invalid request',403)
 const user=await getChatGPTUser()
 const visitor=user?.userId||(process.env.NODE_ENV==='development'?'local-preview':'')
 if(!visitor)return fail('Sign in with ChatGPT to use centre accounts.',401)
 const db=env.DB!
 const q=(sql:string,...args:(string|number)[])=>db.prepare(sql).bind(...args)
 const body=await req.json() as any, action=body.action, now=Date.now()
 // First authenticated visit on the owner-private deployment registers the operator.
 if(action==='load')await q('INSERT OR IGNORE INTO operator(id,visitor) VALUES(1,?)',visitor).run()
 const admin=!!await q('SELECT id FROM operator WHERE visitor=?',visitor).first()
 if(action==='logout'){
 await q('DELETE FROM access WHERE visitor=?',visitor).run()
 return reply({admin})}
 if(action==='create' || action==='reset' || action==='list'){
 if(!admin)return fail('Operator access required',403)
 if(action==='list')return reply({accounts:(await db.prepare("SELECT username,json_extract(data,'$.name') AS name, temporary FROM accounts ORDER BY name").all()).results})
 const username=String(body.username).trim().toLowerCase()
 if(!/^[a-z0-9._-]{3,40}$/.test(username))return fail('Use 3–40 letters, numbers, dots, dashes or underscores.')
 const password=crypto.randomUUID().replaceAll('-','').slice(0,16), digest=await hash(password)
 if(action==='create'){
 const info=profile.safeParse(body.profile)
 if(!info.success)return fail('Enter the centre and owner details.')
 const data={...info.data,people:[],courses:[],links:[],seen:[]}
 const result=await q('INSERT OR IGNORE INTO accounts(username,digest,temporary,data) VALUES(?,?,1,?)',username,digest,JSON.stringify(data)).run()
 if(!result.meta.changes)return fail('This account name is already taken.')
 }else{
 const [result]=await db.batch([q('UPDATE accounts SET digest=?,temporary=1,failures=0,until_time=0 WHERE username=?',digest,username),q('DELETE FROM access WHERE username=?',username)])
 if(!result.meta.changes)return fail('Unknown account.')}
 return reply({username,password})
 }
 let row:Row|null
 if(action==='login'){
 const username=String(body.username).trim().toLowerCase()
 row=await q('SELECT * FROM accounts WHERE username=?',username).first<Row>()
 if(row&&row.until_time>now)return fail('Too many attempts. Try again in 5 minutes.')
 const digest=await hash(String(body.password).slice(0,160),row?.digest.split(':')[0])
 if(!row||digest!==row.digest){
 if(row)await q('UPDATE accounts SET failures=(failures+1)%5,until_time=CASE WHEN failures>=4 THEN ? ELSE 0 END WHERE username=?',now+300000,username).run()
 return fail('Check your account name and password.')}
 await db.batch([q('UPDATE accounts SET failures=0 WHERE username=?',username),q('INSERT OR REPLACE INTO access(visitor,username,expires) SELECT ?,username,? FROM accounts WHERE username=? AND digest=?',visitor,now+86400000,username,digest)])
 }else row=await q('SELECT a.* FROM accounts a JOIN access s ON a.username=s.username WHERE s.visitor=? AND s.expires>?',visitor,now).first<Row>()
 if(!row)return action==='load'?reply({admin}):fail('Sign in to your centre again.',401)
 if(!['load','login'].includes(action)&&row.username!==body.account)return fail('Account changed. Reload this page.',409)
 if(action==='change'){
 const password=String(body.password)
 if(password.length<10||password.length>128||password.trim().length<10)return fail('Choose a password with 10–128 characters.')
 if(await hash(password,row.digest.split(':')[0])===row.digest)return fail('Choose a different password.')
 const [changed]=await db.batch([q('UPDATE accounts SET digest=?,temporary=0 WHERE username=? AND digest=?',await hash(password),row.username,row.digest),q('DELETE FROM access WHERE username=? AND visitor<>?',row.username,visitor)])
 if(!changed.meta.changes)return fail('Please sign in again.',409)
 row.temporary=0
 }
 if(row.temporary)return reply({admin,account:row.username,temporary:true})
 if(action==='save'){
 const data=dataSchema.safeParse(body.data)
 if(!data.success)return fail('Check the names, phone numbers, fee amounts and dates.')
 const payload=JSON.stringify(data.data)
 if(new TextEncoder().encode(payload).length>1800000)return fail('Centre storage limit reached. Export the fee records before continuing.')
 const result=await q('UPDATE accounts SET data=?,version=version+1 WHERE username=? AND version=? AND digest=?',payload,row.username,Number(body.version),row.digest).run()
 if(!result.meta.changes)return fail('Newer changes are available. Reload before editing.',409)
 return reply({version:row.version+1})
 }
 return reply({admin,account:row.username,version:row.version,data:JSON.parse(row.data)})
 }catch{return fail('Database unavailable. Please retry.',503)}
}
