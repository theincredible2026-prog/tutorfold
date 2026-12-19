// The six stored cover indices remain compatible with existing courses.
export const palettes=[
 ['#efedff','#ccc5ff','#9083fb','#5446d9','#4337a2'],
 ['#fff0e6','#ffd0ac','#ff935a','#c0632c','#9a3f15'],
 ['#e2f7ff','#acdff7','#4db1d3','#057ba2','#065575'],
 ['#edfae7','#bceac0','#6ace84','#208451','#096043'],
 ['#fff0f6','#ffcee0','#fe8fb6','#ca5382','#8d3158'],
 ['#e8eeff','#bfd1ff','#7489fc','#4666e8','#2b4597']
]
export function Art({type}:{type:number}){
 return <img src={'/subjects/'+type+'.webp'} alt="" className="art" draggable="false" width="520" height="520"/>
}
export const initials=(s:string)=>s.trim().split(/\s+/).slice(0,2).map(a=>a[0]).join('').toUpperCase()
export function Avatar({name,n=0}:{name:string,n?:number}){
 const c=palettes[(n+name.charCodeAt(0))%palettes.length]
 return <span className="avatar" aria-hidden="true" style={{background:'linear-gradient(140deg,'+c[0]+','+c[1]+')',color:c[4]}}>{initials(name)}</span>
}
