// The audio output clock drives the scene. Only one source may own the clock.
export function createPlayer(onStop){
 let context,output,buffer,source
 let offset=0,started=0,rate=1,volume=.8
 function prepare(){
  if(!context){
   context=new AudioContext()
   output=context.createGain()
   output.gain.value=volume
   output.connect(context.destination)
   context.onstatechange=()=>{
    if(source&&context.state!=='running'){
     pause()
     onStop(true)
    }
   }
  }
  // Request output during the file-picker gesture, before asynchronous analysis.
  if(context.state!=='running')context.resume().catch(()=>{})
  return context
 }
 function time(){
  if(!source)return offset
  return Math.min(buffer.duration,offset+Math.max(0,context.currentTime-started)*rate)
 }
 function pause(){
  if(!source)return
  offset=time()
  source.onended=null
  source.stop()
  source.disconnect()
  source=null
 }
 function play(){
  if(!buffer||source)return
  prepare()
  const node=context.createBufferSource()
  node.buffer=buffer
  node.playbackRate.value=rate
  node.connect(output)
  node.onended=()=>{
   if(source!==node)return
   node.disconnect()
   source=null
   offset=buffer.duration
   onStop(false)
  }
  started=context.currentTime
  source=node
  node.start(started,offset)
  if(context.state!=='running'){
   setTimeout(()=>{
    if(source===node&&context.state!=='running'){
     pause()
     onStop(true)
    }
   },450)
  }
 }
 return {
  prepare,time,play,pause,
  replace(next){
   pause()
   buffer=next
   offset=0
  },
  seek(seconds){
   const resume=!!source
   pause()
   offset=Math.min(buffer.duration,Math.max(0,seconds))
   if(resume&&offset<buffer.duration)play()
  },
  speed(value){
   if(source){
    offset=time()
    started=context.currentTime
    source.playbackRate.setValueAtTime(value,started)
   }
   rate=value
  },
  volume(value){
   volume=value
   if(output)output.gain.setTargetAtTime(volume,context.currentTime,.012)
  }
 }
}
