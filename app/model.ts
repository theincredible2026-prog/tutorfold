import mock from './mock.json'
export type Course={id:string,name:string,grade:string,time:string,art:number}
export type Person={id:string,name:string,phone:string,parent:string}
export type Link={id:string,student:string,course:string,start:string,period:string,amount:number,paid:{date:string,due:string,amount:number}[]}
export type Data={courses:Course[],people:Person[],links:Link[],name:string,phone:string,owner:string,seen:string[]}
export const iso=(d:Date)=>d.toISOString().slice(0,10)
export const today=()=>iso(new Date(Date.now()+19800000))
export const shift=(s:string,n:number)=>iso(new Date(Date.parse(s)+86400000*n))
export function advance(s:string,n:number){
 const [y,m,d]=s.split('-').map(Number)
 return iso(new Date(Date.UTC(y,m-1+n,Math.min(d,new Date(Date.UTC(y,m+n,0)).getUTCDate()))))
}
export const fmt=(s:string)=>new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export const money=(n:number)=>'₹'+n.toLocaleString('en-IN')
export function bills(l:Link,now:string){
 const paid=new Map<string,number>()
 for(const p of l.paid)paid.set(p.due,(paid.get(p.due)||0)+p.amount)
 const items=[]
 for(let i=0;i<3000;i++){
 const due=advance(l.start,i*(l.period==='Monthly'?1:12))
 const amount=paid.get(due)||0
 const balance=l.amount-amount
 items.push({due,balance,amount,status:!balance?'Fees paid':amount>0?'Fees partly paid':due<now?'Overdue':due===now?'Due today':'Upcoming'})
 if(due>now&&balance>0)break
 }
 return items
}
export function demo(now:string):Data{
 const data:Data={name:'Bright Minds Academy',owner:'Priya Sharma',phone:'',people:[],courses:[],links:[],seen:[]}
 mock.courses.forEach(([name,grade,time,count,unpaid],i)=>{
 const course='course'+i
 data.courses.push({id:course,name:String(name),grade:String(grade),time:String(time),art:i})
 for(let j=0;j<Number(count);j++){
 const id='p'+i+'-'+j
 data.people.push({id,name:mock.first[(j+i*3)%20]+' '+mock.last[(j+i)%20],phone:'91000000'+String(1000+20*i+j),parent:mock.first[(j+12)%20]+' '+mock.last[(j+i)%20]})
 const yearly=j===5,amount=yearly?15000:1000+((i+1)%4)*500
 const due=shift(now,j<Number(unpaid)?-j*3-i%3:j===6||j===7?-26+i%3:-(j%9+8))
 const start=yearly?due:advance(due,-2)
 const l:Link={id,course,student:id,amount,start,period:yearly?'Yearly':'Monthly',paid:[]}
 const list=bills(l,now).filter(x=>x.due<=now)
 list.forEach(({due},index)=>{if(j>=Number(unpaid)||index<list.length-1||j===1)l.paid.push({date:due,due,amount:index===list.length-1&&j===1&&j<Number(unpaid)?500:amount})})
 data.links.push(l)
 }
 })
 return data
}
