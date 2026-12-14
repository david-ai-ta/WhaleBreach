import * as T from 'three'
import {U,sky,v,sin,cos,PI,smooth,clamp,exp} from './world.js'
import {ocean,waterline,evolve} from './ocean.js'
import {pose,whale,spine,fins,styles,cruise} from './whale.js'
import {curtains} from './sheets.js'
import {weather} from './weather.js'
import {spray} from './spray.js'
import {launch,routePlan} from './navigation.js'
import {musicControls} from './control.js'
import {createPlayer} from './player.js'
import {sample,movement,schedule} from './score.js'
import {medusae} from './biolight.js'
import {pipeline} from './post.js'
const $=id=>document.getElementById(id)
const paths={
 music:'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 2.6 0 1 1-7 0 3.5 2.6 0 1 1 7 0m12-2a3.5 2.6 0 1 1-7 0 3.5 2.6 0 1 1 7 0',
 cloud:'M7 16H6a4.5 4.5 0 0 1-.6-9 6.6 6.6 0 0 1 12.7 1 4 4 0 1 1 0 8H17M13 11l-3 5h4l-3 5',
 mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
 sound:'M11 4 5 9H2v6h3l6 5z M15 9q3 3 0 6m3-9q6 6 0 12',
 sliders:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m5 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 close:'M6 6l12 12M6 18 18 6',restart:'M4 4v6h6M4 10a8.5 8.5 0 1 1 .8 6',
 play:'M7 4 20 12 7 20Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 clock:'M21 12a9 9 0 1 1-9-9m4 1 .1.05M20 7l.05.1M12 7v5l3 2',
 wave:'M2 8c6 1 6-6 12-4 3 1 3 3 3 3s-4-2-5 1c-1 3 4 6 10 3M2 14q2 2 5 0t5 0 5 0 5 0M2 18q2 2 5 0t5 0 5 0 5 0',
 cam:'M3 6h12v12H3z M15 10l6-3v10l-6-3z',orbit:'M6 7c-7 3-5 9 5 10h7m-3-3 3 3-3 3M18 17c7-3 5-9-5-10H6m3-3L6 7l3 3',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',under:'M2 6q2 2 5 0t5 0 5 0 5 0M12 10v10m-5-5 5 5 5-5'
}
function icon(el,k,title){
 let svg='<svg viewBox="0 0 24 24" aria-hidden="true"><path '+(['play','pause'].includes(k)?'fill="currentColor"':'')+' d="'+paths[k]+'"/></svg>'
 if(el.firstElementChild?.tagName==='svg')el.firstElementChild.remove()
 el.insertAdjacentHTML('afterbegin',svg)
 if(title){el.title=title;el.setAttribute('aria-label',title)}
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon,el.title))
const view=$('view'),mobile=matchMedia('(pointer:coarse)').matches
let renderer
try{renderer=new T.WebGLRenderer({canvas:view,antialias:false,powerPreference:'high-performance'})}
catch(e){$('loading').innerText='WebGL 2 required · Enable hardware acceleration';throw e}
const pipeline3=pipeline(renderer),scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.08,1250)
const hump=whale(),foam=spray(),sea=ocean(mobile),updateWeather=weather(scene,mobile)
const route=routePlan(),launchBoat=launch(scene,route)
let choice='auto',demoStyle='breach',nextStyle=0
function cycle(){
 return choice==='auto'?styles[nextStyle++%styles.length]:choice
}
const previewStart=5.05,boatRate=.65
let navigationTime=previewStart
const jelly=medusae()
scene.add(sky(),sea,hump,foam,curtains(),jelly)
let score=null,theme='auto',position=0,autoStorm=0,lastStrike=-100,beatIndex=-1
let gain=1,low=1,glow=1,boltLevel=.75,energy=0
function resetSignals(){
 U.beatAges.value.set(-1,-1,-1,-1);U.signalData.value.set(0,0,0,0)
 autoStorm=energy=0;lastStrike=-100;beatIndex=-1
}
const player=createPlayer(blocked=>{
 if(!score)return
 play(false)
 if(blocked)music.notice('浏览器暂停了声音，请点左下角播放键继续',5000)
})
const music=musicControls($,{
 prepare:player.prepare,
 attach(s,decoded){
  player.replace(decoded)
  route.reset($('route').value)
  resetSignals();score=s;orbitMix=0;preview=false;zoom=1;position=clock=0
  $('speed').value=1;$('speed').oninput()
  weatherUI();play(true)
 },
 detach(){
  player.replace(null)
  route.reset($('route').value)
  resetSignals();score=null;position=t=clock=0;preview=true;navigationTime=previewStart
  weatherUI();play(false);menus()
 },
 close(){menus()}
})
let preview=true,t=0,playing=false,clock=0,mode=0,storm=false,quality=1,last=0,dirty=true
let power=1,rainfall=.85,period=6,flashes=!matchMedia('(prefers-reduced-motion: reduce)').matches
let requestBolt=false,weatherDelta=0
let initialOrbit=null,orbitMix=0,zoom=1,yaw=0,pitch=-.077,light=5,waves=1,speed=1,normalSpeed=1
function resize(){
 cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?48:40;cam.updateProjectionMatrix()
 const d=Math.min(devicePixelRatio*1.22,Math.sqrt((mobile?1.48e6:3.45e6)/(innerWidth*innerHeight)))*quality
 pipeline3.resize(Math.round(innerWidth*d),Math.round(innerHeight*d))
 foam.geometry.setDrawRange(0,Math.floor(58000*(mobile?.65:1)*Math.max(.43,quality)))
 dirty=true
}
window.addEventListener('resize',resize);resize()
function render(){
 const motion=preview?cruise(clock):score?movement(score,position,choice):pose(t,demoStyle)
 if(score)t=motion.phase
 let {p,q}=motion
 spine(clock,U.spineFrames.value)
 U.finPose.value.copy(fins(clock,t,motion.style,motion.blend,motion.lift))
 U.actionKind.value=styles.indexOf(motion.style)
 U.splashScale.value=motion.style==='rise'?.21:motion.style==='lunge'?.84:1
 const deep=theme==='deep'
 U.night.value=(theme==='glow'||deep)?1:0
 U.luminescence.value=glow*(U.night.value?1.23:score?.26+.35*energy:0)
 hump.position.copy(p);hump.quaternion.copy(q)
 U.axis.value.set(1,0,0).applyQuaternion(q);U.center.value.copy(p);U.phase.value=t;U.clock.value=clock;U.amp.value=waves*(1+.08*U.storm.value)*(score?.8+.27*energy+.16*U.signalData.value.x:1)
 evolve(clock)
 const path=preview?time=>cruise((time-previewStart)/boatRate).p:
  score?time=>movement(score,time,choice).p:time=>pose(Math.max(0,Math.min(14,time)),demoStyle).p
 const boat=launchBoat.update(score?position:preview?navigationTime:t,preview,clock,path)
 U.sun.value.set(Math.min(.35,cam.aspect*.335),Math.tan(light*PI/180)*1.08,-1).normalize()
 let follow=smooth(2.63,4.96,t)-smooth(5.14,7.33,t)
 const narrow=clamp((1.37-cam.aspect)/.86)
 const target=v(p.x*(.64+.36*narrow)+.32, .23+follow*(2.89-.64*narrow),p.z*.65)
 if(mode===0){
  yaw=score?.32*sin(position*.226)*(1-follow):.045*(t-5)
  pitch=.084-follow*.163
  if(preview){
   yaw=motion.heading+.21*sin(clock*.43)
   target.copy(p)
   target.x-=1.4*cos(motion.heading)*sin(.46*clock)
   target.y-=.52
  }
 }
 if(mode===2||deep&&mode===0){target.copy(p);target.y=Math.min(-2.8,p.y);pitch=-.15}
 if(mode===1)target.y=Math.max(-6,p.y*.84+.72)
 let distance=(mode===2?22.7:23.5+(1-follow)*2.4+2*U.storm.value)*(1+.26*narrow)
 if(preview&&mode===0)distance=19.6+Math.max(0,8.85/(cam.aspect*Math.tan(cam.fov*PI/360))-19.6)
 if(mode===0){
  const lateral=Math.abs(boat.pos.x-target.x)
  const near=smooth(4.,11.,boat.pos.z-target.z)
  const width=Math.tan(cam.fov*PI/360)*cam.aspect
  const fit=(lateral+4.1)/width+(boat.pos.z-target.z)
  const wide=smooth(2.2,3.85,t)-smooth(8.,10.6,t)
  const shift=narrow*.32*wide
  target.x+=(boat.pos.x-target.x)*shift
  distance+=wide*(3.1*near+Math.max(0.,fit-distance)*(1.-shift))
 }
 distance*=zoom*(score?1-.022*energy:1)
 if(mode===1&&orbitMix>0){
   target.lerp(initialOrbit.target,orbitMix)
   distance=T.MathUtils.lerp(distance,initialOrbit.distance,orbitMix)
  }
  cam.position.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(distance).add(target)
 if(mode===0){
  let dive=(1-smooth(1.25,3.48,t))+smooth(8.2,11.8,t)
  if(score){
   const cruising=1-smooth(.18,.92,sin(position*.37))
   dive=cruising+(dive-cruising)*motion.blend
  }
  if(deep)dive=1
  cam.position.y=Math.max(1.42+U.storm.value*.57,cam.position.y)*(1-dive)+(p.y-1.5)*dive
  if(deep)cam.position.y=Math.min(-4.5,p.y-1.5)
  target.y+=((deep?Math.min(-1.2,p.y):p.y)-target.y)*dive
  cam.position.y+=(1-dive)*smooth(6.,12.,boat.pos.z-p.z)*5.8
  if(preview&&!deep){
   const height=motion.surface
   cam.position.y=p.y-1.85+height*(6.35-p.y)
  }
 }
 if(mode===3){
  const outside=boat.pos.clone().sub(p).setY(0).normalize()
  const reach=zoom*(1+narrow*.57)
  cam.position.copy(boat.pos).addScaledVector(outside,16.2*reach).addScaledVector(boat.dir,-13.4*reach)
  cam.position.y=2.75+2.13*reach+.17*boat.pos.y
  target.copy(boat.pos).lerp(p,.54);target.y=.75+follow*1.35
  U.focus.value=cam.position.distanceTo(boat.pos)
 }
 cam.lookAt(target)
 if(mode!==1||orbitMix===0)initialOrbit={target:target.clone(),distance:cam.position.distanceTo(target)}
 if(mode!==3)U.focus.value=cam.position.distanceTo(p)
 let sub=cam.position.y<waterline(cam.position.x,cam.position.z,clock)
 U.sub.value=+sub
 jelly.visible=sub&&U.luminescence.value>.005
 const thunderLevel=updateWeather(weatherDelta,cam,storm||U.storm.value>.01||autoStorm>.01,power,rainfall,flashes?period:0,requestBolt,sub,!!score,score?boltLevel:1)
 requestBolt=false;weatherDelta=0
 soundFrame(thunderLevel,sub)
 pipeline3.draw(scene,cam,hump)
 $('progress').value=score?position:t;fill($('progress'));music.draw(score,score?position:t)
}
function play(go){
 if(score){
  if(go)player.play()
  else player.pause()
  clock=position=player.time()
 }
 playing=go;icon($('play'),go?'pause':'play',go?'Pause':'Play');dirty=true
}
function seek(time){
 preview=false;dirty=true
 if(score){
  player.seek(time)
  position=clock=player.time();resetSignals();score.manual=-100
  if(position>=score.data.duration)play(false)
  U.storm.value=storm?power:0
 }else t=clock=time
}
function run(){orbitMix=0;route.reset($('route').value);seek(0);play(true)}
function jump(){
 if(!score){demoStyle=cycle();run();return}
 if(score.data.duration-position<3)seek(0)
 if(Math.abs(position-score.manual)<5.05||score.actions.some(a=>Math.abs(position-a.time)<5.05)){
  play(true)
  return
 }
 score.manualStyle=cycle()
 score.manual=position+Math.min(5.05,(score.data.duration-position)*.67)
 play(true)
}
$('reset').onclick=run
$('breach').onclick=()=>{zoom=1;jump()}
$('play').onclick=()=>{
 if(preview||(!score&&t>=14)){demoStyle=cycle();run()}
 else if(score&&position>=score.data.duration)run()
 else play(!playing)
}
function fill(el){el.style.setProperty('--pct',(el.value-el.min)/(el.max-el.min)*100+'%')}
$('progress').oninput=e=>seek(+e.target.value)
$('route').onchange=e=>{
 if(playing||preview)route.select(e.target.value,score?position:preview?navigationTime:t)
 else route.reset(e.target.value)
 dirty=true
}
$('action').onchange=e=>{
 choice=e.target.value
 demoStyle=choice==='auto'?'breach':choice
 dirty=true
}
function setting(name,cb){
 let el=$(name)
 el.oninput=()=>{fill(el);$(name+'Out').value=cb(+el.value);dirty=true}
 el.oninput()
}
const percent=x=>Math.round(x*100)+'%'
setting('gain',x=>{gain=x;return percent(x)})
setting('low',x=>{low=x;return percent(x)})
setting('glow',x=>{glow=x;return percent(x)})
setting('bolt',x=>{boltLevel=x;return percent(x)})
setting('gap',x=>{
 if(score){score=schedule(score.data,x);music.display(score,$('filename').textContent)}
 return x+' s'
})
setting('wave',x=>{waves=x;return Math.round(x*100)+'%'})
setting('sun',x=>{light=x;return x+'°'})
setting('speed',x=>{speed=x;player.speed(x);$('slow').querySelector('span').textContent=x+'×';return x+'×'})
let audibleVolume=80
setting('volume',x=>{
 if(x>0)audibleVolume=x
 player.volume(x/100)
 icon($('musicMute'),x?'sound':'mute',x?'音乐静音':'恢复音乐')
 $('musicMute').setAttribute('aria-pressed',x===0)
 return x+'%'
})
$('musicMute').onclick=()=>{
 $('volume').value=+$('volume').value?0:audibleVolume
 $('volume').oninput()
}
$('slow').onclick=()=>{if(speed!==.25)normalSpeed=speed;$('speed').value=speed===.25?normalSpeed:.25;$('speed').oninput()}
setting('power',x=>{power=x;return Math.round(100*x)+'%'})
setting('rain',x=>{rainfall=x;return Math.round(100*x)+'%'})
setting('interval',x=>{period=x;return x+' s'})
function weatherUI(){
 for(let id of ['storm','weather'])$(id).setAttribute('aria-checked',storm)
 $('weatherControls').hidden=!storm&&!(score&&theme==='auto')
 $('theme').value=theme
 $('sunLabel').hidden=storm
 $('lightning').setAttribute('aria-checked',flashes)
 $('lightControls').hidden=!flashes
 $('warning').hidden=!flashes
 dirty=true
}
function pickTheme(value){
 theme=value;storm=value==='storm';autoStorm=0
 if(value==='deep')change(0)
 if(value==='glow'&&mode===2)change(0)
 weatherUI()
}
$('theme').onchange=e=>pickTheme(e.target.value)
$('storm').onclick=$('weather').onclick=()=>pickTheme(storm?'sun':'storm')
$('lightning').onclick=()=>{flashes=!flashes;weatherUI()}
$('strike').onclick=()=>{
 requestBolt=true;dirty=true;menus()
}
weatherUI()
const options=Array.from($('options').children)
function change(n){
 if(n===1&&mode!==1&&initialOrbit){
  const offset=cam.position.clone().sub(initialOrbit.target)
  pitch=Math.asin(offset.y/initialOrbit.distance)
  yaw=Math.atan2(offset.x,offset.z)
  orbitMix=1
 }else if(n!==1)orbitMix=0
 mode=n
 options.forEach((el,i)=>el.classList.toggle('selected',n===i))
 $('camera').querySelector('span').textContent=options[n].textContent
 icon($('camera'),options[n].dataset.icon)
 dirty=true
}
options.forEach((el,i)=>el.onclick=()=>{zoom=1;change(i)});change(0)
function menus(which){
 for(let [id,trigger] of [['panel','settings'],['options','camera']]){
  $(id).hidden=id!==which||!$(id).hidden;$(trigger).setAttribute('aria-expanded',!$(id).hidden)
 }
}
document.addEventListener('click',e=>{
 if($('settings').contains(e.target))menus('panel')
 else if($('camera').contains(e.target))menus('options')
 else if(!$('panel').contains(e.target)||$('close').contains(e.target))menus()
})
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
document.addEventListener('fullscreenchange',()=>icon($('full'),'expand',document.fullscreenElement?'Exit fullscreen':'Fullscreen'))
window.addEventListener('keydown',e=>{
 if(e.key==='Escape')menus()
 if(e.target.closest('input,button,select'))return
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='r')run()
 if(e.key==='f')$('full').click()
})
const pointers=new Map()
let origin,moved=false
const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
const doZoom=k=>{zoom=Math.min(2.35,Math.max(.36,zoom*k));dirty=true}
view.onwheel=e=>{e.preventDefault();doZoom(Math.exp(e.deltaY*.001))}
view.onpointerdown=e=>{
 view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
 origin=e;moved=pointers.size>1||!$('panel').hidden||!$('options').hidden;menus()
}
view.onpointermove=e=>{
 const a=pointers.get(e.pointerId)
 if(!a)return
 if(pointers.size>1){let g=gap();pointers.set(e.pointerId,e);doZoom(g/Math.max(1,gap()));return}
 if(Math.hypot(e.x-origin.x,e.y-origin.y)>4)moved=true
 if(moved){
  change(1)
  yaw-=(e.x-a.x)*.006;pitch=Math.max(-1.47,Math.min(1.47,pitch+(e.y-a.y)*.006));dirty=true
 }
 pointers.set(e.pointerId,e)
}
view.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true}
view.onpointerup=e=>{pointers.delete(e.pointerId);if(!moved)jump()}
// Procedural non-musical surf and distant thunder.
let audio,water,filter,thunder,enabled=false
$('sound').onclick=()=>{
 if(!audio){
  audio=new AudioContext()
  let buf=audio.createBuffer(1,audio.sampleRate*7,audio.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  let source=audio.createBufferSource();source.buffer=buf;source.loop=true;source.start()
  water=audio.createGain();filter=audio.createBiquadFilter();thunder=audio.createGain()
  let bass=audio.createBiquadFilter();bass.frequency.value=98;bass.Q.value=1.8
  water.gain.value=thunder.gain.value=0
  source.connect(filter).connect(water).connect(audio.destination);source.connect(bass).connect(thunder).connect(audio.destination)
 }
 enabled=!enabled;audio.resume();icon($('sound'),enabled?'sound':'mute',enabled?'关闭海浪与雷声':'开启海浪与雷声');dirty=true
}
function soundFrame(f,under){
 if(!audio)return
 let now=audio.currentTime
 const hit=exp(-((t-6.5)**2)/.63)+.51*exp(-((t-4.14)**2)/.55)
 water.gain.setTargetAtTime(enabled?.134+.043*sin(clock*1.5)+hit*.32:0,now,.12)
 filter.frequency.setTargetAtTime(under?295:850+hit*1500+U.rainStrength.value*1800,now,.16)
 thunder.gain.setTargetAtTime(enabled?f*2.1:0,now,f>.3?.052:.62)
}
let count=0,total=0
function loop(now){
 const delta=(now-last)/1000;last=now
 let dt=Math.min(.08,delta)
 if(score){
  if(playing){
   position=player.time()
   if(position>=score.data.duration)play(false)
   clock=position;dirty=true
  }
  const signal=sample(score,position,gain,low)
  energy=signal.energy
  autoStorm=theme==='auto'?power*smooth(.32,.83,energy*.86+signal.bass*.14):0
  const fresh=signal.index>=0&&position-score.beats[signal.index].time<.2
  if(playing&&fresh&&flashes&&boltLevel>0&&signal.index!==beatIndex&&signal.strength>.56&&position-lastStrike>=period&&U.storm.value>.12&&!U.sub.value){
   requestBolt=true;lastStrike=position
  }
  beatIndex=signal.index
 }
 const targetStorm=storm?power:autoStorm
 if(requestBolt&&score)U.storm.value=Math.max(.48,U.storm.value)
 if(storm||targetStorm>0||U.storm.value>0){
  weatherDelta=Math.min(.25,delta);dirty=true
  if(requestBolt&&!score)U.storm.value=power
 }
 if(preview){clock+=dt*speed;navigationTime=previewStart+clock*boatRate;dirty=true}
 if(mode===1&&orbitMix>0){orbitMix=Math.max(0,orbitMix-dt*2);dirty=true}
 if(playing&&!score){
   t+=dt*speed;clock=t;dirty=true
   if(t>=14){t=14;play(false)}
 }
 if(Math.abs(U.storm.value-targetStorm)>.0001){
  U.storm.value+=Math.sign(targetStorm-U.storm.value)*Math.min(dt*(score?.37:.8),Math.abs(targetStorm-U.storm.value))
  dirty=true
 }
 if(dirty){
  render();dirty=false
  if((playing||preview||storm)&&delta>0&&delta<1){
    total+=delta;count++
    if(count>28){
     let fps=count/total
     let next=Math.max(preview?.8:.48,Math.min(1,quality*(fps<29?.81:fps>54?1.07:1)))
     if(next!==quality){quality=next;resize()}
     total=count=0
    }
  }
 }
 requestAnimationFrame(loop)
}
render();dirty=false
requestAnimationFrame(()=>{$('loading').style.opacity=0;requestAnimationFrame(loop)})
