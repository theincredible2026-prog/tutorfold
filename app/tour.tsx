import {useLayoutEffect,useState} from 'react'
const steps:Record<string,string[][]>={
 classes:[['add','Create a course','Give each class a subject, grade and schedule.'],['grid','Your classes','Open a course to see students and their fee balances.'],['dock','Move between pages','Use the book for classes, the rupee for fees and the person for your profile.']],
 class:[['add','Enrol a student','Add someone new or use an existing student profile from another course.'],['grid','Student profiles','Select a student to record fees paid or prepare a WhatsApp reminder.']],
 student:[['status','Fee status','Check the balance and due date for this course.'],['student-tabs','Student details','Find the parent’s number in Overview. Open Fee history for past dates and amounts.'],['record','Record fees','Enter the full or partial amount received. You can review reminders in WhatsApp before sending.']],
 fees:[['summary','Fee totals','Select Collected, Pending or Upcoming to see the matching fee records.'],['filter','Find a fee record','Choose a status or course to narrow the list. Open a row for details.']],
 profile:[['info','Your centre','Update the name and contact details used by your centre.'],['prefs','Account controls','Manage your password or replay the introduction.']]
}
export default function Tour({page,done}:{page:string,done:()=>void}){
 const [i,step]=useState(0),[rect,set]=useState<DOMRect>()
 const list=steps[page], [id,title,desc]=list[i]
 useLayoutEffect(()=>{
 const box=document.getElementById(id)
 const el=id==='grid' && box?.firstElementChild?box.firstElementChild:box
 const move=()=>set(el?.getBoundingClientRect())
 el?.scrollIntoView({block:'nearest',behavior:'instant'})
 move()
 const timer=setTimeout(move,480)
 window.addEventListener('resize',move);window.addEventListener('scroll',move,true)
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape')done();if(e.key==='Tab')e.preventDefault()}
 window.addEventListener('keydown',key)
 return ()=>{clearTimeout(timer);window.removeEventListener('resize',move);window.removeEventListener('scroll',move,true);window.removeEventListener('keydown',key)}
 },[id])
 if(!rect)return null
 const w=Math.min(312,innerWidth-32),top=rect.bottom+215<innerHeight?rect.bottom+16:Math.max(12,rect.top-202)
 return <div className="tour"><div className="spot" style={{left:rect.left-5,top:rect.top-5,width:rect.width+10,height:Math.min(rect.height+10,innerHeight*.45)}}/><section role="dialog" aria-label={title} style={{top,left:Math.max(16,Math.min(innerWidth-w-16,rect.left+rect.width/2-w/2)),width:w}}>
 <small>Step {i+1} of {list.length}</small><h3>{title}</h3><p>{desc}</p><div className="row"><button onClick={done}>Skip tour</button><button autoFocus className="primary" onClick={()=>i===list.length-1?done():step(i+1)}>{i===list.length-1?'Got it':'Next'}</button></div></section></div>
}
