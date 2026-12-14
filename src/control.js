import {extract,schedule,waveform} from './score.js'
export function musicControls($,hooks){
 let pending,toastTimer
 function notice(message,linger=2400){
  clearTimeout(toastTimer)
  $('notice').textContent=message
  $('notice').hidden=!message
  if(linger)toastTimer=setTimeout(()=>$('notice').hidden=true,linger)
 }
 function display(score,name){
  const on=Boolean(score)
  document.body.classList.toggle('music',on)
  for(let id of ['reactControls','track','waveform'])$(id).hidden=!on
  $('import').querySelector('span').textContent=on?'更换音乐':'导入音乐'
  $('filename').textContent=name||''
  $('progress').max=on?score.data.duration:14
  $('duration').textContent=timestamp(+$('progress').max)
  if(on){
   $('tempo').textContent=(score.data.bpm?'≈ '+score.data.bpm+' BPM  ·  ':'')+score.markers.length+' 次跃海'
   $('waveform').title='青色标记为预计跃出最高点'
  }
 }
 async function load(file){
  if(!file)return
  pending?.abort()
  const job=pending=new AbortController()
  notice('正在本地分析节拍与能量…',0)
  try{
   const {data,decoded}=await extract(file,job.signal,hooks.prepare())
   if(job.signal.aborted)return
   const score=schedule(data,+$('gap').value)
   display(score,file.name.replace(/\.[^/.]+$/,''))
   hooks.attach(score,decoded)
   notice(score.markers.length?'青色标记为跃海最高点':'可点「触发跃海」手动跃出',2800)
  }catch(error){
   if(!job.signal.aborted){console.warn(error);notice('无法读取该文件，请尝试 MP3 或 WAV 音频',4200)}
  }
 }
 $('import').onclick=()=>{hooks.prepare();$('file').click()}
 $('file').onchange=()=>{load($('file').files[0]);$('file').value=''}
 $('eject').onclick=$('unload').onclick=()=>{
  pending?.abort();display(null);hooks.detach();notice('')
 }
 window.addEventListener('dragover',e=>e.preventDefault())
 window.addEventListener('drop',e=>{e.preventDefault();load(e.dataTransfer.files[0])})
 function hide(clean){
  document.body.classList.toggle('clean',clean)
  $('restore').hidden=!clean
 }
 $('hidePanel').onclick=()=>{hooks.close();hide(true)}
 $('restore').onclick=()=>hide(false)
 window.addEventListener('keydown',e=>{
  if(e.code==='KeyH'&&!e.ctrlKey&&!e.metaKey)hide(!document.body.classList.contains('clean'))
  if(e.key==='Escape')hide(false)
 })
 return {
  display,notice,
  draw(score,time){
   $('elapsed').textContent=timestamp(time)
   if(score)waveform($('waveform'),score,time)
  }
 }
}
function timestamp(t){
 return [Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')
}
