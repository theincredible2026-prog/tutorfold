import {useState} from 'react'
const week=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export function Schedule({value=''}:{value?:string}){
 const [days,set]=useState(week.filter(d=>value.includes(d)))
 const times=Array.from(value.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)?/gi),m=>{
  const hour=m[3]?Number(m[1])%12+(m[3].toUpperCase()==='PM'?12:0):Number(m[1])
  return String(hour).padStart(2,'0')+':'+m[2]
 })
 return <><div role="group" aria-label="Class days"><strong>Class days</strong>
 <div className="days">{week.map(d=><button key={d} type="button" aria-pressed={days.includes(d)} onClick={()=>set(old=>old.includes(d)?old.filter(x=>x!==d):[...old,d])}>{d}</button>)}</div>
 <input type="hidden" name="days" value={week.filter(d=>days.includes(d)).join(',')}/>
 {value&&!times[1]&&<small>Previous schedule · {value}</small>}</div>
 <div className="two"><label>Start time<input required type="time" name="startTime" defaultValue={times[0]||''}/></label><label>End time<input required type="time" name="endTime" defaultValue={times[1]||''}/></label></div></>
}
