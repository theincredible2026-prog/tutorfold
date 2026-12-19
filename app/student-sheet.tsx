import {useRef,useState, type PointerEvent} from 'react'
import {BadgeCheck,CalendarDays,Clock3,MessageCircle,IndianRupee,UsersRound,Pencil,X,Check,Copy,ReceiptText} from 'lucide-react'
import {Avatar} from './art'
import {fmt,money,shift,type Link,type Course,type Person,bills} from './model'

type Bill=ReturnType<typeof bills>[number]
type StudentProps={
  preview:boolean
  row:{l:Link,c:Course,p:Person,items:Bill[],next:Bill,balance:number,oldest:Bill}
  selected:Bill
  requested:string
  centre:string
  today:string
  edit:()=>void
  record:(date:string)=>void
  close:()=>void
}

function phoneLabel(number:string){
  return /^91\d{10}$/.test(number)?'+91 '+number.slice(2,7)+' '+number.slice(7):'+'+number
}
export function StudentSheet({preview,row,selected,requested,centre,today,edit,record,close}:StudentProps){
  const [showMessage,setShowMessage]=useState(false)
  const [history,setHistory]=useState(false)
  const [copyState,setCopy]=useState('')
  const dragStart=useRef<number|null>(null)
  const {l:plan,c:course,p:person,balance,oldest,next,items}=row
  const payments=[...plan.paid].sort((a,b)=>b.date.localeCompare(a.date))
  const partial=items.some(t=>t.balance>0 && t.amount>0 && (t.due<=today || (!balance && t.due===next.due)))
  const upcoming=!!requested && selected.balance>0 && selected.due>today && balance===0
  const paid=payments.length>0 && !partial && !balance && !upcoming
  const status=partial?'Fees partly paid':balance?'Fees pending':upcoming?'Upcoming fees':paid?'Fees paid':'No fees due'
  const remind=balance>0 || next.due<=shift(today,7) || upcoming
  const when=oldest.due===today?'Due today':(oldest.due<today?'Overdue since ':'Due ')+fmt(oldest.due)
  const message='Dear '+(person.parent||'Parent')+',\n\nA gentle reminder that '+person.name+'’s '+course.name+' tuition fee of '+money(balance||next.balance)+(oldest.due<today?' has been due since ':' is due on ')+fmt(oldest.due)+'. Kindly pay the fee at your convenience.\n\nThank you,\n'+centre
  const copyPhone=async()=>{
    try{
      await navigator.clipboard.writeText('+'+person.phone)
      setCopy('Copied')
    }catch{setCopy('Select the number to copy')}
    setTimeout(()=>setCopy(''),2100)
  }
  const drag=(e:PointerEvent<HTMLDivElement>)=>{
    if(dragStart.current===null)return
    const dy=Math.max(0,e.clientY-dragStart.current)
    e.currentTarget.closest('dialog')?.style.setProperty('--drag',Math.min(130,dy)+'px')
  }
  const finish=(e:PointerEvent<HTMLDivElement>)=>{
    const start=dragStart.current
    dragStart.current=null
    e.currentTarget.closest('dialog')?.style.removeProperty('--drag')
    if(e.type==='pointerup' && start!==null && e.clientY-start>65)close()
  }

  if(preview&&showMessage)return <div style={{padding:22,overflowY:'auto',maxHeight:'75dvh'}}>
    <h2>WhatsApp preview</h2>
    <p>Demo only · No message will be sent.</p>
    <p style={{whiteSpace:'pre-wrap',background:'#e0f8ec',borderRadius:18,padding:16,lineHeight:1.5,overflowWrap:'anywhere',color:'#174739',margin:'16px 0'}}>{message}</p>
    <button className="primary full" onClick={()=>setShowMessage(false)}>Back to student</button>
  </div>
  return <>
    <div className="grip" aria-hidden="true" onPointerDown={e=>{
      dragStart.current=e.clientY
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish}/>
    <div className="studentHead">
      <Avatar name={person.name}/>
      <div className="grow"><h2>{person.name}</h2><p>{course.name} · {course.grade}</p></div>
      <button className="icon" onClick={close} aria-label="Close"><X/></button>
    </div>
    <div className="sheetBody">
      <div id="status" className={'balanceCard '+(paid?'paid':balance?'pending':'future')}>
        <svg aria-hidden="true" viewBox="0 0 240 152" preserveAspectRatio="none">
          {Array.from({length:29},(_,i)=><path key={i} d={'M'+(i*5-40)+' 169 C 125 '+(167-i*2)+' '+(102+i*3)+' '+(31-i*3)+' 262 '+(15+i*3)}/>)}
        </svg>
        <div className="balanceLabel">{paid?<BadgeCheck/>:balance?<Clock3/>:<CalendarDays/>}<span className="shine">{status}</span></div>
        <div className="amount">{money(balance||(paid?0:next.balance))} <span>{paid?'due':balance?'left to pay':'next fee'}</span></div>
        <div className="when">{paid?'Next fee '+money(next.balance)+' · '+fmt(next.due):when}</div>
      </div>
      <div id="student-tabs" className="switch" role="group" aria-label="Student information">
        <button aria-controls="student-content" aria-pressed={!history} onClick={()=>setHistory(false)}>Overview</button>
        <button aria-controls="student-content" aria-pressed={history} onClick={()=>setHistory(true)}>Fee history</button>
      </div>
      <div id="student-content" key={history?'history':'info'} tabIndex={0} role="region" aria-label={history?'Fee history':'Overview'} className="studentContent">
        {history?<>
          {!payments.length&&<div className="noFees"><ReceiptText/>No fees paid yet</div>}
          {payments.map((x,i)=><div className="detailLine receiptLine" key={i}>
            <span className="detailIcon"><Check/></span>
            <div className="grow"><strong>{fmt(x.date)}</strong><small>Fee due {fmt(x.due)}</small></div>
            <strong className="green">{money(x.amount)}</strong>
          </div>)}
        </>:<>
          <div className="detailLine">
            <span className="detailIcon"><UsersRound/></span>
            <div className="grow"><small>Parent{person.parent?' · '+person.parent:''}</small><strong className="phone">{phoneLabel(person.phone)}</strong></div>
            <button className="icon" aria-label="Copy parent number" onClick={copyPhone} title="Copy phone number">{copyState==='Copied'?<Check/>:<Copy/>}</button>
            {copyState&&<span className="copyNotice" role="status">{copyState}</span>}
          </div>
          <div className="detailLine">
            <span className="detailIcon"><CalendarDays/></span>
            <div className="grow"><small>{plan.period} fee</small><strong>{money(plan.amount)}</strong></div>
            <button className="editToggle" onClick={edit} aria-label="Edit student"><Pencil/>Edit student</button>
          </div>
        </>}
      </div>
    </div>
    <div className="studentFoot">
      {remind&&preview&&<button className="remind" onClick={()=>setShowMessage(true)}><MessageCircle/>Remind parent</button>}
      {remind&&!preview&&<a className="remind" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+person.phone+'?text='+encodeURIComponent(message)}><MessageCircle/>Remind parent</a>}
      <button className="primary" id="record" onClick={()=>record(selected.balance?selected.due:oldest.due)}><IndianRupee/>{balance||remind?'Record fees':'Record fees in advance'}</button>
    </div>
  </>
}
