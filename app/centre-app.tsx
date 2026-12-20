'use client'
import {useState,useEffect,useMemo,useRef,ReactNode,FormEvent} from 'react'
import {ArrowUp,Play,BookOpen,IndianRupee,UserRound,Plus,Search,LayoutGrid,List,Bell,ChevronDown,ChevronLeft,ChevronRight,Clock3,CircleHelp,X,Check,CheckCheck,UserRoundPlus,LogOut,KeyRound,Building2,Settings2,Pencil,Download,CloudOff,Copy,CalendarDays,Wallet,UserRoundSearch} from 'lucide-react'
import {StudentSheet} from './student-sheet'
import {Art,palettes,Avatar,initials} from './art'
import {Schedule} from './schedule'
import Tour from './tour'
import {today,shift,fmt,money,demo,bills,Data} from './model'
const id=()=>crypto.randomUUID()
const match=(q:string,...s:string[])=>s.join(' ').toLowerCase().includes(q.trim().toLowerCase())
const totals=(a:number[])=>a.reduce((s,v)=>s+v,0)
let visitId=''
const sent=new Set<string>()
function track(event:string){
 try{
  if(sent.has(event))return
  if(!visitId)visitId=crypto.randomUUID()
  const q=new URLSearchParams(location.search)
  const tag=q.get('utm_source')?.toLowerCase()
  const ref=document.referrer?new URL(document.referrer).hostname:''
  const source=tag==='instagram'||tag==='ig'||/Instagram/i.test(navigator.userAgent)||ref.endsWith('instagram.com')?'Instagram':
    tag==='facebook'||tag==='fb'||ref.endsWith('facebook.com')?'Facebook':q.has('fbclid')||tag==='meta'?'Meta':ref||tag?'Other':'Direct'
  const entry=location.pathname.startsWith('/demo')?'Guest':'Home'
  sent.add(event)
  void fetch('/api/centre',{method:'POST',headers:{'Content-Type':'application/json','x-classfold':'1'},body:JSON.stringify({action:'event',visit:visitId,event,entry,source}),keepalive:true}).catch(()=>{})
 }catch{}
}
async function api(action:string,body:object={}){
 const r=await fetch('/api/centre',{method:'POST',headers:{'Content-Type':'application/json','x-classfold':'1'},body:JSON.stringify({action,...body})})
 if(action==='signup'&&!r.ok)track(r.status===409?'taken':r.status===429?'limited':r.status>=500?'server':'invalid')
 const o:any=await r.json()
 if(r.status===401&&action!=='login')location.replace('/')
 if(!r.ok)throw new Error(o.error||'Could not save. Please try again.')
 return o
}
function Field({label,k,value='',type='text',optional=false,hint='',min,max}:{label:string,k:string,value?:string|number,type?:string,optional?:boolean,hint?:string,min?:number|string,max?:number|string}){
 return <label>{label}<input name={k} required={!optional} type={type} onBlur={e=>{if((k==='name'||k==='grade')&&e.target.form?.elements.namedItem('days'))e.target.value=e.target.value.trim().replace(/\p{L}/u,c=>c.toUpperCase())}} placeholder={hint} min={min} max={max} maxLength={type==='password'?128:100} defaultValue={value} autoComplete={type==='password'?(k==='password'?'current-password':'new-password'):'off'}/></label>
}
function Dialog({title,children,close,student,back}:{title:string,children:ReactNode,close?:()=>void,student:boolean,back?:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog aria-label={title} className={student?'studentSheet':'standardSheet'} ref={ref}
   onCancel={e=>{e.preventDefault();(back||close)?.()}} onClick={e=>{if(e.target===ref.current)close?.()}}>
   <section>
     {!student&&<div className="row dialogTitle">
       {back&&<button className="icon" aria-label="Back to student" onClick={back}><ChevronLeft/></button>}
       <h2 className="grow">{title}</h2>
       {close&&<button className="icon" aria-label="Close" onClick={close}><X/></button>}
     </div>}
     {children}
   </section>
 </dialog>
}
const titles:Record<string,string>={newCourse:'Add course',editCourse:'Edit course',choose:'Add student',new:'New student',existing:'Existing student',edit:'Edit student',student:'Student profile',pay:'Record fees paid',signup:'Create account',login:'Centre sign in',change:'Change password',profile:'Centre details',alerts:'Fee reminders',replay:'Replay tutorials'}
function QuickDemo(){
 const box=useRef<HTMLDialogElement>(null)
 const clip=useRef<HTMLVideoElement>(null)
 const [failed,fail]=useState(false)
 function play(){
  const video=clip.current!
  fail(false)
  box.current?.showModal()
  if(video.error)video.load()
  video.currentTime=0
  video.play().catch(e=>{if(e.name!=='AbortError'&&box.current?.open)track('fallback')})
 }
 return <>
 <button type="button" className="watchDemo" onClick={play}><Play size={17} fill="currentColor"/>Watch the quick demo</button>
 <dialog className="quickView" aria-label="Classfold quick demo" ref={box}
 onClose={()=>{clip.current?.pause();if(!clip.current?.ended)track('skip')}}>
 <video ref={clip} src="/overview.mp4" preload="none" muted playsInline controls
 aria-label="Classes, students, fees and WhatsApp reminders"
 onPlaying={()=>track('played')} onEnded={()=>{track('ended');box.current?.close()}}
 onError={()=>{fail(true);track('fallback')}}/>
 {failed&&<p role="status">The demo could not load. You can still add a course or student.</p>}
 <button type="button" className="primary full" onClick={()=>box.current?.close()}>Back to my classes</button>
 </dialog>
 </>
}
const blank=():Data=>({courses:[],people:[],links:[],seen:[],name:'',owner:'',phone:''})
export default function CentreApp({guestEntry=false}:{guestEntry?:boolean}){
 const [draft,hold]=useState<Data|null>(null)
 const [now,setNow]=useState(today),[d,set]=useState<Data>(()=>guestEntry?blank():demo(now)),[account,setAccount]=useState(''),[version,ver]=useState(0),[ready,readySet]=useState(false)
 const [page,go]=useState('classes'),[course,select]=useState(''),[student,open]=useState(''),[modal,show]=useState(''),[error,err]=useState(''),[msg,say]=useState(''),[busy,wait]=useState(false),[forced,force]=useState(false),[tour,tourSet]=useState(''),[manual,help]=useState(false)
 const [query,search]=useState(''),[picker,pick]=useState(''),[chosen,choose]=useState(''),[list,layout]=useState(false),[art,paint]=useState(0),[filter,filterBy]=useState('Pending'),[which,scope]=useState(''),[month,monthSet]=useState(now.slice(0,7)),[due,billing]=useState('')
 const pane=useRef<HTMLDivElement>(null)
 const profileDate=useRef('')
 const [compact,setCompact]=useState(false)
 // Only change the toolbar when a list has enough travel to avoid a resize loop.
 function trackScroll(e:React.UIEvent<HTMLDivElement>){
   const box=e.currentTarget
   if(box.scrollTop<=1 && compact)setCompact(false)
   else if(!compact && box.scrollTop>36 && box.scrollHeight-box.clientHeight>(page==='fees'?150:110))setCompact(true)
 }
 useEffect(()=>{
   pane.current?.scrollTo({top:0})
   setCompact(false)
 },[page,course,query,filter,month,which,list])

 const guest=guestEntry&&!account
 const [greeting,greet]=useState(true)
 useEffect(()=>{
  if(!ready||!guest||!greeting)return
  const timer=setTimeout(()=>greet(false),1650)
  return ()=>clearTimeout(timer)
 },[ready,guest,greeting])
 const group=d.courses.find(c=>c.id===course)
 const rows=useMemo(()=>{
 const people=new Map(d.people.map(p=>[p.id,p])),courses=new Map(d.courses.map(c=>[c.id,c]))
 return d.links.map(l=>{
 const p=people.get(l.student)!,c=courses.get(l.course)!,items=bills(l,now)
 const unpaid=items.filter(x=>x.balance&&x.due<=now)
 const next=items.find(x=>x.balance&&x.due>now)!
 return {l,p,c,items,next,balance:totals(unpaid.map(x=>x.balance)),oldest:unpaid[0]||next}
 })
 },[d,now])
 const current=rows.find(r=>r.l.id===student),person=current?.p,link=current?.l
 const selected=current?.items.find(x=>x.due===due)||current?.oldest
 const groupRows=rows.filter(r=>r.c.id===course)
 const dueCount=groupRows.filter(r=>r.balance>0).length
 const available=d.people.filter(p=>!groupRows.some(r=>r.p.id===p.id))
 const [gradeFilter,setGrade]=useState(''),[courseFilter,setCourse]=useState('')
 const options=(key:'grade'|'name')=>Array.from(new Map(d.courses.map(c=>[c[key].toLowerCase(),c[key]])).entries()).sort((a,b)=>a[1].localeCompare(b[1],undefined,{numeric:true}))
 const inScope=(c:Data['courses'][number])=>(!gradeFilter||gradeFilter===c.grade.toLowerCase())&&(!courseFilter||courseFilter===c.name.toLowerCase())
 const filtered=d.courses.filter(c=>inScope(c)&&match(query,c.name,c.grade))
 function clearClasses(){setGrade('');setCourse('');search('');pane.current?.scrollTo({top:0})}
 const found=rows.filter(r=>(page!=='classes'||inScope(r.c))&&match(query,r.p.name,r.p.phone, r.p.parent))
 const scoped=rows.filter(r=>!which||r.c.id===which)
 const soon=shift(now,7)
 const pending=scoped.filter(r=>r.balance).sort((a,b)=>a.oldest.due.localeCompare(b.oldest.due))
 const upcoming=scoped.filter(r=>r.next.due<=soon).sort((a,b)=>a.next.due.localeCompare(b.next.due))
 const collected=scoped.flatMap(r=>r.l.paid.filter(p=>p.date.startsWith(month)).map(p=>({r,...p}))).sort((a,b)=>b.date.localeCompare(a.date))
 const screen=modal==='student'?'student':modal?'':page
 const cancel=()=>{tourSet('');help(false);show('');err('')}
 function dialog(v:string){if(guest)greet(false);if(guest&&['newCourse','new','profile','alerts'].includes(v))track(v);err('');pick('');choose('');show(v)}
 function nav(v:string,c=''){if(guest&&['fees','profile'].includes(v))track(v==='fees'?'fees':'profileView');cancel();search('');go(v);select(c);pane.current?.scrollTo({top:0});setCompact(false);window.scrollTo({top:0})}
 function profile(key:string,date=''){open(key);billing(date);dialog('student')}
 function enter(o:any){
 if(guestEntry&&!o.account)track('visit')
 if(guestEntry&&o.account)window.history.replaceState(null,'','/')
 clearClasses()
 scope('');filterBy('Pending');force(!!o.temporary);setAccount(o.account||'');ver(o.version||0);set(o.data||(guestEntry?blank():demo(now)));nav('classes');if(o.temporary)dialog('change');else if(!o.account&&!guestEntry)dialog(location.search==='?signup=1'?'signup':'login')
 }
 useEffect(()=>{
 let alive=true
 api('load').then(o=>{if(alive)enter(o)}).catch(()=>{if(alive){track('loadError');if(!guestEntry)dialog('login');err('Could not check your session. Please refresh if already signed in.')}}).finally(()=>{if(alive)readySet(true)})
 const clock=setInterval(()=>setNow(today()),30000)
 return ()=>{alive=false;clearInterval(clock)}
 },[])
 useEffect(()=>{if(msg){const t=setTimeout(()=>say(''),3100);return ()=>clearTimeout(t)}},[msg])
 useEffect(()=>{
 if(!ready||!screen||forced||busy||manual||error)return
 if(account&&!d.seen.includes(screen))tourSet(screen)
 },[ready,screen,account,d.seen,busy,forced,manual])
 async function run(fn:()=>Promise<void>){
 if(busy)return
 wait(true);err('')
 try{await fn()}catch(e:any){if(guest&&!draft)track('draftError');err(e?.message||'Please try again.')}finally{wait(false)}
 }
 async function save(data:Data){

 const o=await api('save',{account,version,data});ver(o.version)
 set(data)
 }
 function done(){
 tourSet('');help(false)
 if(account&&!d.seen.includes(screen))run(()=>save({...d,seen:[...d.seen,screen]}))
 }
 function tourNow(){help(true);tourSet(screen)}
 function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault()
 if(!ready)return
 const v=Object.fromEntries(Array.from(new FormData(e.currentTarget),([k,x])=>[k,String(x).trim()])) as Record<string,string>
 run(async()=>{
 const nd=structuredClone(d)
 if(draft){
 track('typing');track('submit')
 try{
 const result=await api('signup',{...v,visit:visitId,draft})
 hold(null);enter(result)
 if(draft.courses.length)nav('class',draft.courses[0].id)
 say('Account created. Your details are saved.')
 }catch(e){if(e instanceof TypeError||e instanceof SyntaxError)track('network');throw e}
 return
 }
 if(modal==='signup'){
 track('typing');track('submit')
 try{enter(await api('signup',{...v,visit:visitId}))}catch(e){if(e instanceof TypeError||e instanceof SyntaxError)track('network');throw e}
 window.history.replaceState(null,'','/');return}
 if(modal==='login'){enter(await api('login',v));return}
 if(modal==='change'){
 if(v.new!==v.confirm)throw Error('The passwords do not match.')
 enter(await api('change',{account,password:v.new}));say('Your password has been updated.');return}
 if(modal==='newCourse'||modal==='editCourse'){
 if(!v.name||!v.grade)throw Error('Enter a course name and class.')
 const days=v.days.split(',').filter(Boolean)
 if(!days.length||!v.startTime||!v.endTime||v.endTime<=v.startTime)throw Error('Choose class days and an end time after the start time.')
 const cap=(s:string)=>s.trim().replace(/\p{L}/u,ch=>ch.toLocaleUpperCase())
 const c={id:modal==='newCourse'?id():course,name:cap(v.name),grade:cap(v.grade),time:days.join(', ')+' · '+v.startTime+'–'+v.endTime,art}
 if(modal==='newCourse')nd.courses.unshift(c);else nd.courses=nd.courses.map(x=>x.id===course?c:x)
 if(guest){hold(nd);track('saveIntent');return}
 await save(nd);clearClasses();nav('class',c.id);say('Course saved');return}
 if(modal==='profile'){
 if(!v.owner||!v.name)throw Error('Add a centre and owner name.')
 Object.assign(nd,v)
 }else if(['new','existing','edit'].includes(modal)){
 let key=chosen
 if(modal!=='existing'){
 let phone=v.phone.replace(/\D/g,'')
 if(phone.length===10)phone='91'+phone
 if(!/^\d{10,15}$/.test(phone)||!v.name)throw Error('Enter a student name and a valid WhatsApp number.')
 key=modal==='edit'?person!.id:id()
 const p={name:v.name,parent:v.parent,phone,id:key}
 if(nd.people.some(x=>x.id!==key&&x.name.toLowerCase()===p.name.toLowerCase()&&x.phone===phone))throw Error('Student already exists. Choose Existing student.')
 if(modal==='edit')nd.people=nd.people.map(x=>x.id===key?p:x)
 else nd.people.push(p)
 }else if(!available.some(p=>p.id===key))throw Error('Choose a student to enrol.')
 if(modal!=='edit'){
 if(guest){
 if(!v.subject||!v.grade)throw Error('Enter a course and class for this student.')
 nd.courses.push({id:id(),name:v.subject,grade:v.grade,time:'',art:0})
 }
 const l={id:id(),student:key,course:guest?nd.courses[0].id:course,start:v.start,amount:+v.amount,period:v.period,paid:[]}
 nd.links.unshift(l);open(l.id);billing('');search('')
 }
 if(guest){hold(nd);track('saveIntent');return}
 await save(nd);dialog('student');return
 }else if(modal==='pay'&&selected){
 if(+v.amount>selected.balance||+v.amount<1)throw Error('Check the amount paid.')
 nd.links.find(l=>l.id===student)!.paid.unshift({amount:+v.amount,date:v.date,due:selected.due})
 if(guest){hold(nd);track('saveIntent');return}
 await save(nd);billing('');dialog('student');say(money(+v.amount)+' paid');return
 }
 if(guest){hold(nd);track('saveIntent');return}
 await save(nd);cancel();say('Changes saved')
 })
 }
 function exportFees(){
 const csv=[['Student','Class','Course','Due date','Fee','Fees paid','Balance','Status'],...scoped.flatMap(r=>r.items.map(t=>[r.p.name,r.c.grade,r.c.name,t.due,r.l.amount,t.amount,t.balance,t.status]))]
 const url=URL.createObjectURL(new Blob(['\uFEFF'+csv.map(row=>row.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='Classfold-'+now+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 const find=<label className="search"><Search/><input type="search" aria-label="Search" placeholder={page==='classes'?'Search classes, students':'Search students'} value={query} onChange={e=>search(e.target.value)}/></label>
 function row(r:typeof rows[number],description?:string,value?:string,date?:string){
 return <button key={r.l.id} className="item studentRow" onClick={()=>profile(r.l.id,date)}><Avatar name={r.p.name}/><span className="grow">{r.p.name}<small>{description||r.c.grade+' · '+r.c.name}</small></span><span className={'feeMark '+(value?'':r.balance||r.next.amount?'orange':r.l.paid.length?'green':'')}>{value||(r.balance?money(r.balance)+' due':r.next.amount?'Partly paid':r.l.paid.length?'Fees paid':'Due '+fmt(r.next.due))}</span><ChevronRight/></button>
 }
 const empty=(text:string)=><div className="empty"><BookOpen/>{text}</div>
 const btn=(label:string,fn:()=>void,icon:ReactNode,desc?:string)=><button className="item" onClick={fn}>{icon}<span className="grow">{label}{desc&&<small>{desc}</small>}</span><ChevronRight/></button>
 const errorBox=error&&<div className="error" role="alert">{error}</div>
 const confirm=(label:string)=><button type="submit" className="primary full" disabled={!ready||busy||modal==='existing'&&!chosen}>{busy?'Please wait…':label}</button>
 const form=(children:ReactNode,label:string)=><form onInput={()=>{if(guest)track('editing')}} onInvalidCapture={()=>{if(guest)track('draftError')}} onSubmit={submit}>{children}{confirm(label)}</form>
 const centreFields=(edit:boolean)=><><Field k="name" label="Tuition centre" value={edit?d.name:''} hint="Centre name"/><Field k="owner" label="Owner name" value={edit?d.owner:''}/><Field k="phone" label="Contact number (optional)" type="tel" value={edit?d.phone:''} optional/></>
 const metrics=[
   {label:'Collected', amount:totals(collected.map(x=>x.amount)), detail:new Date(month+'-01').toLocaleDateString('en-IN',{month:'long',year:'numeric'}), Icon:Wallet},
   {label:'Pending', amount:totals(pending.map(r=>r.balance)), detail:'Due today or overdue', Icon:Clock3},
   {label:'Upcoming', amount:totals(upcoming.map(r=>r.next.balance)), detail:'Next 7 days', Icon:CalendarDays}
 ]
 useEffect(()=>{if(draft||(!account&&ready&&modal==='signup'))track('form')},[ready,account,modal,draft])
 const signupForm=<form onSubmit={submit} onInput={()=>track('typing')} onInvalidCapture={e=>track((e.target as HTMLInputElement).name==='password'?'badPassword':'badName')}>
 <label>Username<input name="username" required autoCapitalize="none" autoComplete="username" maxLength={40} minLength={3} placeholder="e.g. priya_teaches"/></label>
 <label>Password<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" placeholder="At least 10 characters"/></label>
 {confirm(draft?'Create free account & save':'Create account')}</form>
 function resume(){hold(null);err('');track('backToEdit')}
 return <><div inert={!ready||(!account&&!guestEntry)||forced} className={(page==='profile'?'screen-profile':'listScreen screen-'+page+(compact?' compact':''))+((!account&&!guestEntry)||forced?' lockedScreen':'')}>
 <header><div className="wrap bar"><button className="logo" onClick={()=>nav('classes')}><img alt="" src="/favicon.svg"/>Classfold</button>
 <div className="spacer"/>
 {guest&&<a className="guestLogin" href="/" onClick={()=>track('signIn')}>Sign in</a>}
 <button className="icon help" aria-label="Page tutorial" onClick={tourNow}><CircleHelp/></button>
 <button className="icon bell" aria-label="Fee reminders" onClick={()=>dialog('alerts')}><Bell/>{rows.some(r=>r.balance>0)&&<i/>}</button>
 <span className="divider"/><button aria-label="Open profile" className="user" onClick={()=>nav('profile')}><span className="avatar owner">{initials(d.owner||'Guest')}</span><span className="who">{d.owner}<small>{d.name}</small></span><ChevronDown/></button></div></header>
 <main className="wrap" key={page+course}>
 {!modal&&errorBox}
 {page==='classes'&&<>
 <div className={guest?"heading welcomeHeading":"heading"}><div><h1>My classes</h1><p>{d.courses.length} {d.courses.length===1?'course':'courses'} <b>·</b> {d.people.length} {d.people.length===1?'student':'students'}</p></div>
 {!guest&&<div className="tools">{find}<div className="toggle"><button aria-label="Grid view" aria-pressed={!list} onClick={()=>layout(false)}><LayoutGrid/></button><button aria-label="List view" aria-pressed={list} onClick={()=>layout(true)}><List/></button></div></div>}
 <button id="add" className={guest?"primary guestCourse":"primary"} onClick={()=>{paint(d.courses.length%6);dialog('newCourse')}}><Plus/>Add course</button>
 {guest&&<div className="welcomeLine" role="status" aria-live="polite">
 {ready&&(greeting?<strong>Heyy there! <span aria-hidden="true">👋</span></strong>:
 <button className="courseHint" onClick={()=>dialog('newCourse')}>Create your first course <ArrowUp aria-hidden="true" size={23}/></button>)}
 </div>}</div>
 {d.courses.length>0&&<div style={{display:'flex',gap:8,marginBottom:12}}>
 {(['grade','name'] as const).map(key=>{
 const label=key==='grade'?'All classes':'All courses',value=key==='grade'?gradeFilter:courseFilter
 return <select key={key} aria-label={key==='grade'?'Filter by class or batch':'Filter by course name'} value={value}
 style={{flex:'1 1 0',minWidth:0,height:40,padding:'0 9px',textOverflow:'ellipsis',borderRadius:14,background:value?'#ede9fe':'white',color:value?'#5638ba':'#37354a'}}
 onChange={e=>{(key==='grade'?setGrade:setCourse)(e.target.value);pane.current?.scrollTo({top:0})}}>
 <option value="">{label}</option>{options(key).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select>
 })}
 {(gradeFilter||courseFilter)&&<button className="icon" aria-label="Clear filters and search" onClick={clearClasses}><X/></button>}
 </div>}
 <div className="listPane coursesPane" role="region" aria-label="Courses and search results" ref={pane} onScroll={trackScroll} tabIndex={0}>
 <div id="grid" className={list?'panel':'cards'}>{filtered.map(c=>{
 const members=rows.filter(r=>r.c.id===c.id),count=members.length,due=members.filter(r=>r.balance>0).length,colors=palettes[c.art]
 return <button className={list?'item courseList':'card'} key={c.id}
   style={{'--tint':colors[0],'--bloom':colors[1],'--accent':colors[4]} as React.CSSProperties} onClick={()=>nav('class',c.id)}>
 <div className={'cover '+(c.name.length>15?'long':'')}>
 <Art type={c.art}/><span className="grade">{c.grade}</span><h2>{c.name}</h2><span className="time"><Clock3/>{c.time||'Flexible schedule'}</span></div>
 <div className="foot">{count>0&&<span className="faces">{members.slice(0,3).map((r,i)=><Avatar key={r.p.id} name={r.p.name} n={i+c.art}/>)}</span>}<span>{count} {count===1?'student':'students'}</span>
 {count>0&&<span className={'state '+(due?'orange':'green')}>{due?<><i/>{due} pending</>:<><CheckCheck/>All paid</>}</span>}</div>
 </button>})}{!d.courses.length&&(guest?<section className="guestStart">
 <div className="guestIcons" aria-hidden="true"><span><UserRound/></span><span><BookOpen/></span><span><IndianRupee/></span></div>
 <h2>Who do you teach?</h2>
 <p>Start with one student. Track fees and send WhatsApp reminders.</p>
 <QuickDemo/>
 <button className="secondary full" onClick={()=>dialog('new')}><UserRoundPlus/>Add student</button>
 <small>Start for free. Choose a username when you save.</small>
 </section>:empty('Add your first course to get started.'))}</div>
 {query&&found.length>0&&<><h3 className="sub">Students</h3><div className="panel">{found.map(r=>row(r))}</div></>}
 {d.courses.length>0&&!filtered.length&&(!query||!found.length)&&empty(query?'No matching classes or students.':'No courses match these filters.')}
 </div>
 </>}
 {page==='class'&&group&&<>
 <div className="mobileRoster">
   <button className="icon" aria-label="Back to classes" onClick={()=>nav('classes')}><ChevronLeft/></button>
   <div className="grow">
     <h1>{group.name}</h1>
     <p><span>{group.grade}</span> · {groupRows.length} {groupRows.length===1?'student':'students'}{groupRows.length>0&&<> · <span className={dueCount?'orange':'green'}>{dueCount?dueCount+' pending':'All paid'}</span></>}</p>
   </div>
   <button className="icon" aria-label="Edit course" onClick={()=>{paint(group.art);dialog('editCourse')}}><Pencil/></button>
   <button className="icon" aria-label="Page tutorial" onClick={tourNow}><CircleHelp/></button>
 </div>
 <button className="back" onClick={()=>nav('classes')}><ChevronLeft/>My classes</button>
 <div className="heading"><div><h1>{group.name} <button className="icon" aria-label="Edit course" onClick={()=>{paint(group.art);dialog('editCourse')}}><Pencil/></button></h1><p>{group.grade} · {groupRows.length} students {group.time&&' · '+group.time}</p></div><div className="tools">{find}</div>
 <button className="primary" id="add" onClick={()=>dialog('choose')}><Plus/>Add student</button></div>
 <div className="panel listPane" id="grid" role="region" aria-label="Students" tabIndex={0} ref={pane}>{groupRows.filter(r=>found.includes(r)).map(r=>row(r,r.l.period+' · '+money(r.l.amount)))}
 {!groupRows.some(r=>found.includes(r))&&empty(query?'No matching students.':'Add a new student or choose an existing one.')}</div>
 </>}
 {page==='fees'&&<>
 <div className="heading"><div><h1>Fees</h1><p>Fee totals and reminders</p></div><button className="secondary" onClick={exportFees}><Download/>Export CSV</button></div>
 <div className="metrics" id="summary" role="group" aria-label="Fee totals">
   {metrics.map(({label,amount,detail,Icon})=>(
     <button key={label} data-kind={label} aria-pressed={filter===label}
       aria-label={label+' · '+money(amount)+' · '+detail} aria-controls="fee-records"
       onClick={()=>{filterBy(label);search('')}}>
       <span className="metricIcon"><Icon aria-hidden="true"/></span>
       <span className="metricLabel">{label}<small>{detail}</small></span>
       <strong data-wide={amount>=1000000?"":undefined}>{money(amount)}</strong>
     </button>
   ))}
 </div>
 <div className="filters" id="filter">{find}<select aria-label="Filter by course" value={which} onChange={e=>scope(e.target.value)}><option value="">All courses</option>{d.courses.map(c=><option key={c.id} value={c.id}>{c.name} · {c.grade}</option>)}</select>{filter==='Collected'&&<input aria-label="Collection month" type="month" value={month} onChange={e=>e.target.value&&monthSet(e.target.value)}/>}</div>
 <div className="panel listPane" role="region" id="fee-records" aria-label="Fee records" tabIndex={0} ref={pane} onScroll={trackScroll}>{filter==='Collected'?collected.filter(x=>found.includes(x.r)).map(({r,date,amount,due},i)=><div className="receipt" key={i}>{row(r,r.c.name+' · Paid '+fmt(date),money(amount),due)}</div>):(filter==='Pending'?pending:upcoming).filter(r=>found.includes(r)).map(r=>row(r,r.c.name+' · Due '+fmt(filter==='Pending'?r.oldest.due:r.next.due),filter==='Upcoming'?money(r.next.balance):undefined,filter==='Upcoming'?r.next.due:undefined))}
 {!(filter==='Collected'?collected.map(x=>x.r):filter==='Pending'?pending:upcoming).some(r=>found.includes(r))&&empty('No matching fees.')}</div>
 </>}
 {page==='profile'&&<div className="narrow"><h1>Profile</h1><div id="info" className="panel"><div className="identity"><span className="avatar owner">{initials(d.owner||'Guest')}</span><div className="grow"><h2>{d.owner||'Guest'}</h2><p>{d.name} · {account||'Guest'}</p></div></div>
 {btn('Centre details',()=>dialog('profile'),<Building2/>,d.phone||'Name and contact details')}</div>
 <div className="panel" id="prefs">
 {btn('Replay tutorials',()=>dialog('replay'),<CircleHelp/>)}
 {account&&btn('Change password',()=>dialog('change'),<KeyRound/>)}
 {account&&btn('Sign out of centre',()=>run(async()=>{await api('logout');location.replace('/')}),<LogOut/>)}
 </div></div>}
 </main>
 <nav id="dock" aria-label="Main navigation" data-page={page}>{['classes','fees','profile'].map((v,i)=><button key={v} aria-pressed={page===v||page==='class'&&!i} onClick={()=>nav(v)}>{[<BookOpen key="a"/>,<IndianRupee key="b"/>,<UserRound key="c"/>][i]}<span>{['Classes','Fees','Profile'][i]}</span></button>)}</nav></div>
 {modal&&<Dialog key={modal} student={modal==='student'} back={['edit','pay'].includes(modal)&&!busy?()=>{if(modal==='pay')billing(profileDate.current);dialog('student')}:undefined} title={forced?'Set your password':titles[modal]} close={busy||forced||modal==='signup'||modal==='login'?undefined:cancel}>
 {!draft&&errorBox}
 {modal==='alerts'&&<><p>Overdue and due in the next 7 days</p><div className="scroll">{rows.filter(r=>r.balance||r.next.due<=soon).sort((a,b)=>a.oldest.due.localeCompare(b.oldest.due)).map(r=>row(r,r.c.name+' · '+fmt(r.oldest.due),money(r.balance||r.next.balance)))}{!rows.some(r=>r.balance||r.next.due<=soon)&&empty('No reminders due.')}</div></>}
 {(modal==='newCourse'||modal==='editCourse')&&form(<>
 <Field label="Course name" k="name" value={group?.name} hint="Mathematics"/>
 <Field label="Class or batch" k="grade" value={group?.grade} hint="Class 10"/>
 <Schedule value={group?.time}/>
 <label>Cover</label><div className="swatches">{palettes.map(([bg],i)=><button type="button" key={i} style={{background:bg}} aria-label={['Knot','Planet','Molecule','DNA','Book','Code'][i]+' cover'} aria-pressed={art===i} onClick={()=>paint(i)}><Art type={i}/></button>)}</div>
 </>,group?'Save course':'Add course')}
 {modal==='choose'&&<><p>{group?.name} · {group?.grade}</p>{btn('New student',()=>dialog('new'),<UserRoundPlus/>,'Create a student profile')}{btn('Existing student',()=>dialog('existing'),<UserRoundSearch/>,'Enrol someone from another class')}</>}
 {['new','existing','edit'].includes(modal)&&form(<>
 {modal==='existing'?<>
 {chosen?<div className="row"><strong>{d.people.find(p=>p.id===chosen)?.name}</strong><button type="button" onClick={()=>choose('')}>Change</button></div>:<>
 <label>Find a student<input type="search" value={picker} placeholder="Name or phone number" onChange={e=>pick(e.target.value)}/></label>
 <div className="scroll">{available.filter(p=>match(picker,p.name,p.phone)).map(p=><button type="button" key={p.id} className="item" onClick={()=>choose(p.id)}><Avatar name={p.name}/><span>{p.name}<small>+{p.phone}</small></span></button>)}{!available.length?<p>No other students available. Students already in this class are excluded.</p>:!available.some(p=>match(picker,p.name,p.phone))&&<p>No matches.</p>}</div><button type="button" onClick={()=>dialog('new')}>Create new student</button></>}
 </>:<>
 {guest&&<div className="two"><Field label="Course" k="subject" hint="Maths"/><Field label="Class or batch" k="grade" hint="Class 10"/></div>}
 <Field label="Student name" k="name" value={modal==='edit'?person?.name:''}/>
 <Field label="Parent name (optional)" k="parent" value={modal==='edit'?person?.parent:''} optional/>
 <Field label="Parent’s WhatsApp number" type="tel" k="phone" value={modal==='edit'?person?.phone:''} hint="+91 or 10-digit number"/>
 </>}
 {modal==='edit'?<small>Contact changes apply to all courses for this student.</small>:null}
 {modal!=='edit'&&<><div className="two"><label>Fee type<select name="period"><option>Monthly</option><option>Yearly</option></select></label><Field k="amount" label="Fee (₹)" type="number" min={1} max={100000000} hint="1500"/></div><Field k="start" type="date" label="First fee due" min="2000-01-01" max="2190-01-01" value={now}/></>}
 </>,modal==='edit'?'Save details':'Enrol student')}
 {modal==='student'&&current&&person&&link&&selected&&<>
 <StudentSheet preview={false} row={current} centre={d.name} requested={due} today={now} selected={selected}
   close={cancel} edit={()=>dialog('edit')} record={date=>{profileDate.current=due;billing(date);dialog('pay')}}/>
 {tour==='student'&&<Tour page={tour} done={done}/>}
 </>}
 {modal==='pay'&&current&&selected&&form(<>
 <div className="formIdentity"><Avatar name={current.p.name}/><span>{current.p.name}<small>{current.c.name} · {current.c.grade}</small></span></div>
 <label>Fee due date<select value={selected.due} onChange={e=>billing(e.target.value)}>{current.items.filter(t=>t.balance>0).map(t=><option value={t.due} key={t.due}>{fmt(t.due)} · {money(t.balance)} left</option>)}</select></label>
 <Field key={selected.due} k="amount" label="Amount paid (₹)" type="number" min={1} max={selected.balance} value={selected.balance}/>
 <Field label="Date paid" k="date" type="date" value={now} min="2000-01-01" max={now}/>
 <small>If only part of the fee was paid, enter that amount. The rest stays due.</small>
 </>,'Save fee record')}
 {modal==='profile'&&form(centreFields(true),'Save changes')}
 {modal==='login'&&<>{form(<><Field label="Username" k="username"/><Field label="Password" type="password" k="password"/></>,'Sign in')}<button className="secondary full" disabled={busy} onClick={()=>dialog('signup')}>Create account</button></>}
 {modal==='signup'&&<>{signupForm}<button className="secondary full" disabled={busy} onClick={()=>dialog('login')}>Already registered? Sign in</button></>}
 {modal==='change'&&form(<>{forced&&<p>Welcome, {account}. Replace your temporary password to open your centre.</p>}<Field label="New password" k="new" type="password" hint="At least 10 characters"/><Field label="Confirm password" k="confirm" type="password"/>{forced&&<button type="button" onClick={()=>run(async()=>{enter(await api('logout'));dialog('login')})}>Sign out</button>}</>,'Save password')}
 {modal==='replay'&&<><p>Use the help icon on any page to see its tips again.</p><button className="primary full" onClick={()=>run(async()=>{if(account)await save({...d,seen:[]});cancel();help(true);tourSet('profile')})}>{account?'Restart all page tours':'Show profile tour'}</button></>}
 </Dialog>}
 {draft&&<Dialog title="Save your work" student={false} close={busy?undefined:resume}>
 <div className="reserve"><strong><Check size={17}/>One step · Completely free</strong>
 <p>Choose a username and password to save {draft.people.length?'your student and course':draft.courses.length?'your course':'your profile'} and access it on any device. No credit card needed.</p></div>
 {errorBox}{signupForm}
 <button disabled={busy} className="secondary full" onClick={resume}>Back to editing</button>
 </Dialog>}
 {tour&&tour!=='student'&&!modal&&<Tour key={tour} page={tour} done={done}/>}
 {msg&&!modal&&<aside role="status"><Check/>{msg}</aside>}
 </>
}
