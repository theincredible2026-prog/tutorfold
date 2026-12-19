import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {build} from 'esbuild'
const sql=new DatabaseSync(':memory:')
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+file,'utf8'))
const DB={
 prepare(query){const s=sql.prepare(query);return {bind(...args){return {first:()=>s.get(...args),run:()=>({meta:s.run(...args)})}},all:()=>({results:s.all()})}},
 batch(stmts){return stmts.map(s=>s.run())}
}
globalThis.testing={env:{DB},userId:'operator'}
async function bundle(entry){
 const result=await build({entryPoints:[entry],bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'isolate',setup(b){
 b.onResolve({filter:/cloudflare:workers|chatgpt-auth/},args=>({path:args.path,namespace:'test'}))
 b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.testing.env;export const getChatGPTUser=()=>globalThis.testing'}))
 }}]})
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}
const {POST}=await bundle('app/api/centre/route.ts')
const {advance,bills,demo}=await bundle('app/model.ts')
const send=async(action,data={},expected=200)=>{
 const r=await POST(new Request('https://localhost/api/centre',{method:'POST',headers:{'x-classfold':'1'},body:JSON.stringify({action,...data})}))
 const res=await r.json();assert.equal(r.status,expected,res.error||'Status mismatch');return res
}
assert.equal((await send('load')).admin,true)
const username='demo-test',profile={name:'Test',owner:'Test',phone:''}
const temp=await send('create',{username,profile})
assert.equal((await send('list')).accounts.length,1)
globalThis.testing.userId='centre'
assert.equal((await send('load')).admin,false)
await send('list',{},403)
const first=await send('login',temp)
assert.equal(first.temporary,true);assert(!first.data)
await send('change',{account:username,password:temp.password},400)
const fixed=await send('change',{account:username,password:crypto.randomUUID()})
assert.deepEqual(fixed.data.people,[])
const data=demo('2026-12-18')
await send('save',{account:username,version:fixed.version,data})
assert.deepEqual((await send('load')).data,data)
await send('save',{account:username,version:fixed.version,data},409)
globalThis.testing.userId='operator'
assert(!(await send('load')).data)
await send('reset',{username})
globalThis.testing.userId='centre'
assert(!(await send('load')).data)
await send('login',temp,400)
console.log('PASS centre provisioning, role restrictions, password change, save, reload, version conflicts and reset')
assert.equal(advance('2028-02-29',12),'2029-02-28')
assert.equal(advance('2027-01-31',1),'2027-02-28')
assert.equal(advance('2027-01-31',2),'2027-03-31')
assert.deepEqual(bills({start:'2027-01-31',period:'Monthly',amount:1500,paid:[{due:'2027-02-28',amount:500}]},'2027-03-31').map(x=>x.balance),[1500,1000,1500,1500])
assert.equal(bills({start:'2024-02-29',period:'Yearly',amount:200,paid:[]},'2026-01-01').length,3)
console.log('PASS monthly/yearly schedules, leap years, partial payments and arrears')
const feePlan = {
  start:'2027-01-01', period:'Monthly', amount:1500,
  paid:[{due:'2027-01-01',amount:1500},{due:'2027-02-01',amount:500}]
}
assert.deepEqual(bills(feePlan,'2027-02-12').map(x=>[x.status,x.balance]),[
  ['Fees paid',0],['Fees partly paid',1000],['Upcoming',1500]
])
feePlan.paid.push({due:'2027-02-01',amount:1000})
assert.equal(bills(feePlan,'2027-02-12')[1].status,'Fees paid')
console.log('PASS full, partial, upcoming and settled fee labels')
