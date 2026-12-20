'use client'
import {useEffect,useState,FormEvent} from 'react'
type Centre={name:string,username:string,temporary:number,created:string|null,self:boolean}
async function request(action:string,fields:object={}){
 const res=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json','x-classfold':'1'},body:JSON.stringify({action,...fields})})
 const result=await res.json() as {admin:boolean,accounts:Centre[],username:string,password:string,error:string}
 if(!res.ok)throw Error(result.error)
 return result
}
export default function Admin(){
 const [active,setActive]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState('')
 const [rows,setRows]=useState<Centre[]>([]),[issued,setIssued]=useState<{username:string,password:string}>()
 async function run(fn:()=>Promise<void>){
  setError('');setBusy(true)
  try{await fn()}catch(e){setError(e instanceof Error?e.message:'Please retry.')}finally{setBusy(false)}
 }
 async function refresh(){
  const result=await request('list')
  setRows(result.accounts);setActive(true)
 }
 useEffect(()=>{void run(async()=>{if((await request('load')).admin)await refresh()})},[])
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget,values=Object.fromEntries(new FormData(form))
  void run(async()=>{
   if(active){setIssued(await request('create',{username:values.username,profile:values}));form.reset()}
   else await request('adminLogin',values)
   await refresh()
  })
 }
 return <main className="operator">
 <div className="row"><strong className="logo"><img src="/favicon.svg" alt=""/> Classfold</strong>
 {active&&<button className="secondary" disabled={busy} onClick={()=>run(async()=>{await request('logout');setRows([]);setIssued(undefined);setActive(false)})}>Sign out</button>}</div>
 <h1>{active?'Centre accounts':'Admin sign in'}</h1>
 {error&&<p className="error" role="alert">{error}</p>}
 {issued&&<div className="credentials" role="status">{issued.username}<small>Temporary password</small><code>{issued.password}</code><p>Save it privately before closing.</p><button className="secondary" onClick={()=>setIssued(undefined)}>Done</button></div>}
 <form key={String(active)} onSubmit={submit}>
 {active&&<><label>Tuition centre<input required name="name"/></label><label>Owner name<input required name="owner"/></label><label>Contact number (optional)<input type="tel" name="phone"/></label></>}
 <label>{active?'Account name':'Username'}<input required name="username" autoCapitalize="none" autoComplete={active?'off':'username'}/></label>
 {!active&&<label>Password<input required name="password" type="password" autoComplete="current-password"/></label>}
 <button disabled={busy} className="primary">{busy?'Please wait…':active?'Create account':'Sign in'}</button></form>
 {active&&<div className="row"><strong>Accounts ({rows.length})</strong><button className="secondary" disabled={busy} onClick={()=>run(refresh)}>Refresh</button></div>}
 {active&&rows.map(row=><div key={row.username} className="row history"><span style={{overflowWrap:'anywhere',minWidth:0}}>{row.name}<small>{row.username} · {row.temporary?'Password change pending':'Active'}</small><small>{row.self?'Self-signup':'Admin created'} · {row.created?new Date(row.created).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST':'Date unavailable'}</small></span>
 <button disabled={busy} className="secondary" onClick={()=>{if(confirm('Reset password and sign out '+row.username+'?'))void run(async()=>{setIssued(await request('reset',{username:row.username}));await refresh()})}}>Reset</button></div>)}
 </main>
}
