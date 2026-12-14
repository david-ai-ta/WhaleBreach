import {analyse,plan,prior} from './analysis.js'
import {U,smooth,clamp,v,sin,cos} from './world.js'
import {pose} from './whale.js'

export async function extract(file,signal,ctx){
 const buffer=await file.arrayBuffer()
 signal.throwIfAborted()
 const decoded=await ctx.decodeAudioData(buffer)
 signal.throwIfAborted()
 const mono=decoded.getChannelData(0).slice()
 if(decoded.numberOfChannels>1){
  const b=decoded.getChannelData(1)
  for(let i=0;i<mono.length;i++)mono[i]=mono[i]*.6+b[i]*.4
 }
 const code='onmessage=e=>postMessage(('+analyse.toString()+')(e.data.pcm,e.data.rate))'
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 const worker=new Worker(url)
 try{
  const data=await new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
   worker.onmessage=e=>resolve(e.data)
   worker.onerror=e=>reject(new Error(e.message))
   worker.postMessage({pcm:mono,rate:decoded.sampleRate},[mono.buffer])
  })
  return {data,decoded}
 }finally{worker.terminate();URL.revokeObjectURL(url)}
}
export function schedule(data,gap){
 const markers=plan(data,gap)
 const beats=data.peaks.filter(p=>p.value>.33)
 // Commit gestures to onsets once. Replaying or seeking gives the same pose.
 const actions=[],gestures=[]
 const period=data.bpm?60/data.bpm:.55
 for(const time of markers){
  const i=Math.min(data.bass.length-1,Math.round(time*data.fps))
  const burst=beats.filter(p=>Math.abs(p.time-time)<1.25).length
  const choices=[
   ['breach',data.bass[i]*.65+data.envelope[i]*.35],
   ['roll',data.high[i]*.52+Math.min(1,burst/7)*.48],
   ['lunge',data.mid[i]*.52+.39*smooth(90,155,data.bpm)],
   ['rise',.68*(1-data.envelope[i])+.22*(1-smooth(78,121,data.bpm))]
  ]
  for(const c of choices){
   if(actions.at(-1)?.style===c[0])c[1]-=2
   if(actions.at(-2)?.style===c[0])c[1]-=.52
  }
  const style=choices.sort((a,b)=>b[1]-a[1])[0][0]
  const previous=actions.at(-1)
  const laps=previous?previous.laps+Math.max(1,Math.round((time-previous.time)/23)):0
  actions.push({time,style,laps})
 }
 let next=1.15
 for(let i=0;i<beats.length;i++){
  const b=beats[i]
  if(b.time<next||markers.some(t=>Math.abs(t-b.time)<4.48))continue
  const span=Math.max(1.18,Math.min(2.32,period*3.15))
  const type=data.bass[b.i]>.71?'dive':data.high[b.i]>.62?'lift':'bank'
  const style=gestures.at(-1)?.style===type?({lift:'bank',bank:'dive',dive:'lift'})[type]:type
  gestures.push({time:b.time,style,span,side:gestures.length%2?-1:1,strength:.61+.39*b.value})
  next=b.time+span+2.32
 }
 return {data,markers,actions,gestures,manual:-100,beats}
}
export function sample(score,time,gain,low){
 const {data,beats}=score
 const pos=Math.min(data.level.length-1,time*data.fps),i=Math.floor(pos)
 function read(arr){
  let n=0,w=0
  for(let j=Math.max(0,i-5);j<=i;j++){let k=1/(1+i-j);n+=arr[j]*k;w+=k}
  return clamp(gain*n/w)
 }
 const b=prior(beats,time)
 const strength=b>=0?beats[b].value*gain:0
 const hit=b>=0?strength*Math.exp(-8*(time-beats[b].time)):0
 const bass=clamp(read(data.bass)*low)
 U.signalData.value.set(bass,read(data.mid),read(data.high),clamp(hit))
 for(let j=0;j<4;j++){
  const p=beats[b-j]
  U.beatAges.value.setComponent(j,p&&p.value*gain>.32&&time-p.time<2.45?time-p.time:-1)
 }
 const energy=clamp(data.envelope[i]*gain)
 return {energy,bass,hit,index:b,strength}
}
// Turn through complete arcs between cues. Hermite end derivatives keep
// the heading and forward velocity continuous through tempo changes.
function heading(actions,time){
 const i=prior(actions,time),a=actions[i],b=actions[i+1]
 const tau=2*Math.PI
 if(!a)return (time-(b?.time??0))*.265
 if(!b)return a.laps*tau+(time-a.time)*.265
 const d=b.time-a.time,u=(time-a.time)/d
 return tau*(a.laps+(b.laps-a.laps)*u*u*(3-2*u))+.265*d*u*(1-u)*(1-2*u)
}
// The apex is 5.05s into the original physical arc. Before and after a cue,
// blend back to a continuous swimming path without resetting the ocean clock.
export function movement(score,time,override='auto'){
 let cue=score.actions[prior(score.actions,time+5.05)]
 if(cue&&Math.abs(cue.time-score.manual)<10.1)cue=null
 const manual=Math.abs(time-score.manual)<5.05
 const apex=manual?score.manual:cue?.time??-100
 const offset=time-apex
 const phase=offset>=-5.05&&offset<5.05?offset+5.05:0
 const blend=smooth(-5.05,-2.35,offset)*(1-smooth(2.07,5.05,offset))
 const style=override!=='auto'?override:manual?score.manualStyle:cue?.style??'breach'
 const {p,q,angles}=pose(phase,style)
 const course=heading(score.actions,time)
 const swim=v(-4.6*sin(course),-5.4+.78*sin(time*.93),2.9-4.6*cos(course))
 let roll=(style==='roll'?Math.PI:-Math.PI)+.13*sin(time*.77),turn=course,tilt=Math.PI+.11*cos(time*.93),lift=0
 const g=score.gestures[prior(score.gestures,time+2.32)]
 if(g){
  const u=(time-g.time)/g.span
  const weight=(1-smooth(0,1,Math.abs(u)))*g.strength
  if(g.style==='dive'){
   swim.y-=weight*3.45
   tilt-=weight*u*1.61
  }else if(g.style==='lift'){
   swim.y+=weight*2.95
   lift=g.side*weight*1.21
   roll+=g.side*weight*.42
  }else{
   turn+=g.side*weight*.84
   roll+=g.side*weight*.85
   swim.z+=g.side*weight*1.93
  }
 }
 // Interpolate unwrapped angles instead of switching quaternion hemispheres
 // as the swimming yaw passes the opposite side of a roll.
 angles.x=roll+(angles.x-roll)*blend
 const laps=manual?Math.round(heading(score.actions,apex)/(2*Math.PI)):cue?.laps??0
 angles.y=turn+(angles.y+2*Math.PI*laps-turn)*blend
 angles.z=tilt+(angles.z-tilt)*blend
 q.setFromEuler(angles)
 return {phase,p:swim.lerp(p,blend),q,blend,style,lift:lift*(1-blend)}
}
export function waveform(canvas,score,time){
 const ratio=Math.min(2,devicePixelRatio),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d'),{wave,duration}=score.data
 ctx.clearRect(0,0,w,h)
 const bars=Math.ceil(w/(ratio*3)),step=w/bars
 if(score.bars?.length!==bars){
  const values=new Float32Array(bars)
  for(let i=0;i<wave.length;i++){
   const b=Math.floor(i*bars/wave.length)
   values[b]=Math.max(values[b],wave[i])
  }
  score.bars=values
 }
 for(let b=0;b<bars;b++){
  const length=Math.max(2*ratio,Math.min(1,Math.pow(score.bars[b],.49))*h*.71)
  ctx.fillStyle=b/bars<time/duration?'#ffdb9d':'#d1e6f574'
  ctx.fillRect(b*step,(h-length)/2,Math.max(1,step*.56),length)
 }
 ctx.fillStyle='#68f3ff'
 for(let t of score.markers){
  const x=t/duration*w
  ctx.beginPath();ctx.moveTo(x,h*.19);ctx.lineTo(x-3*ratio,0);ctx.lineTo(x+3*ratio,0);ctx.fill()
 }
}
