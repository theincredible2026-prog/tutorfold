'use client'
import {useEffect,useState,FormEvent} from 'react'
type Metric={age:number,entry:string,source:string,events:string[],registered:boolean,course:boolean,student:boolean,n:number}
type Centre={name:string,username:string,temporary:number,created:string|null,self:boolean}
async function request(action:string,fields:object={}){
 const res=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json','x-classfold':'1'},body:JSON.stringify({action,...fields})})
 const result=await res.json() as {metrics:Metric[],admin:boolean,accounts:Centre[],username:string,password:string,error:string}
 if(!res.ok)throw Error(result.error)
 return result
}
export default function Admin(){
 const [insights,view]=useState(false)
 const [metrics,update]=useState<Metric[]>([])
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
 {active&&<button className="secondary" disabled={busy} onClick={()=>run(async()=>{await request('logout');setRows([]);setIssued(undefined);view(false);update([]);setActive(false)})}>Sign out</button>}</div>
 {active&&<div className="row" style={{marginTop:20}}>
 <button className={insights?'secondary':'primary'} onClick={()=>view(false)}>Accounts</button>
 <button disabled={busy} className={insights?'primary':'secondary'} onClick={()=>run(async()=>{update((await request('analytics')).metrics);view(true)})}>Analytics</button></div>}
 <h1>{active?insights?'Signup analytics':'Centre accounts':'Admin sign in'}</h1>
 {error&&<p className="error" role="alert">{error}</p>}
 {active&&insights?<Analytics data={metrics} reload={()=>run(async()=>update((await request('analytics')).metrics))}/>:<>
 {issued&&<div className="credentials" role="status">{issued.username}<small>Temporary password</small><code>{issued.password}</code><p>Save it privately before closing.</p><button className="secondary" onClick={()=>setIssued(undefined)}>Done</button></div>}
 <form key={String(active)} onSubmit={submit}>
 {active&&<><label>Tuition centre<input required name="name"/></label><label>Owner name<input required name="owner"/></label><label>Contact number (optional)<input type="tel" name="phone"/></label></>}
 <label>{active?'Account name':'Username'}<input required name="username" autoCapitalize="none" autoComplete={active?'off':'username'}/></label>
 {!active&&<label>Password<input required name="password" type="password" autoComplete="current-password"/></label>}
 <button disabled={busy} className="primary">{busy?'Please wait…':active?'Create account':'Sign in'}</button></form>
 {active&&<div className="row"><strong>Accounts ({rows.length})</strong><button className="secondary" disabled={busy} onClick={()=>run(refresh)}>Refresh</button></div>}
 {active&&rows.map(row=><div key={row.username} className="row history"><span style={{overflowWrap:'anywhere',minWidth:0}}>{row.name}<small>{row.username} · {row.temporary?'Password change pending':'Active'}</small><small>{row.self?'Self-signup':'Admin created'} · {row.created?new Date(row.created).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST':'Date unavailable'}</small></span>
 <button disabled={busy} className="secondary" onClick={()=>{if(confirm('Reset password and sign out '+row.username+'?'))void run(async()=>{setIssued(await request('reset',{username:row.username}));await refresh()})}}>Reset</button></div>)}
 </>}
 </main>
}

function Analytics({data,reload}:{data:Metric[],reload:()=>void}){
 const [days,range]=useState(7),[path,select]=useState('Guest')
 const rows=data.filter(r=>r.age<days&&r.entry===path)
 const count=(test:(r:Metric)=>boolean)=>rows.reduce((s,r)=>s+(test(r)?r.n:0),0)
 const event=(key:string)=>count(r=>r.events.includes(key))
 const total=count(()=>true),registered=count(r=>r.registered)
 const guest=path==='Guest'
 const stages:[string,number][]=guest?[
 ['Guest visits',total],['Opened an editor',count(r=>r.events.some(e=>['newCourse','new','profile'].includes(e)))],
 ['Entered details',event('editing')],['Requested save',event('saveIntent')],['Signup shown',event('form')],
 ['Typed credentials',event('typing')],['Submitted signup',event('submit')],['Account + first save',registered]
 ]:[[path==='Demo'?'Page visits':'Signup visits',total],['Form shown',event('form')],['Started typing',event('typing')],['Submitted',event('submit')],['Account created',registered],['Has a class',count(r=>r.course)],['Has a student',count(r=>r.student)]]
 const details=(title:string,items:Record<string,string>)=><div><h3>{title}</h3>{Object.entries(items).map(([key,label])=><div className="row" key={key}><span>{label}</span><strong>{event(key)}</strong></div>)}</div>
 const losses=stages.slice(1,guest?8:5).map(([name,n],i)=>({name,loss:stages[i][1]-n})).sort((a,b)=>b.loss-a.loss)
 return <section className="insights">
 <div className="row"><select aria-label="Page" value={path} onChange={e=>select(e.target.value)}><option value="Guest">/demo · Guest app</option><option value="Demo">Earlier signup page</option><option value="Home">Home</option></select>
 <select aria-label="Period" value={days} onChange={e=>range(Number(e.target.value))}><option value="1">Today</option><option value="7">7 days</option><option value="30">30 days</option></select>
 <button onClick={reload}>Refresh</button></div>
 <div className="rate"><strong>{total?(100*registered/total).toFixed(1)+'%':'—'}</strong> signup rate
 <p>{total?registered+' signups across '+total+' visits':'Waiting for the first tracked visit'}</p></div>
 {total>0&&losses[0].loss>0&&<p>Largest gap before “{losses[0].name}” · {losses[0].loss} visits</p>}
 {stages.map(([name,n])=><div key={name}><div className="row">{name}<strong>{n}</strong></div><progress max={total||1} value={n}/></div>)}
 <h3>Source · signups / visits</h3>
 {['Instagram','Facebook','Meta','Direct','Other'].map(source=><div className="row" key={source}>{source}<strong>{count(r=>r.source===source&&r.registered)} / {count(r=>r.source===source)}</strong></div>)}
 {guest&&<>
 {details('Quick demo',{played:'Started watching',ended:'Watched to the end',skip:'Closed early',fallback:'Playback issue'})}
 {details('Actions per visit',{newCourse:'Add course',new:'Add student',fees:'Viewed fees',alerts:'Checked reminders',profileView:'Viewed profile',profile:'Edited profile',signIn:'Chose sign in',backToEdit:'Returned to draft',draftError:'Draft validation failed'})}
 <h3>After signup</h3>
 <div className="row">Has a course<strong>{count(r=>r.course)}</strong></div>
 <div className="row">Has a student<strong>{count(r=>r.student)}</strong></div>
 </>}
 {path==='Demo'&&details('Preview and navigation',{played:'Playback started',ended:'Watched to end',skip:'Skipped',fallback:'Playback failed or timed out',signIn:'Chose sign in'})}
 {details('Visits with errors',{...(path==='Demo'?{badCentre:'Centre name missing'}:{}),badName:'Account name missing or short',badPassword:'Password missing or short',taken:'Account conflict',invalid:'Other rejected signup',limited:'Rate limited',server:'Server error',network:'Connection or response error',loadError:'Session check failed'})}
 <small>IST · Each page load counts once per event. Home measures signup interest only. Repeat visits, retries and blocked tracking can affect counts. Sources are inferred. Class and student counts reflect current use by these signups.</small>
 </section>
}
