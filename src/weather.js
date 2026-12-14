import * as T from 'three'
import {U,rng,shader} from './world.js'

// Generate a new connected electrical tree on each discharge. The third
// component of each ribbon vertex measures distance across its luminous core.
function channel(seed){
 const rnd=rng(seed),positions=[],attrs=[],idx=[]
 function path(ax,ay,bx,by,width,order){
  const line=[[ax,ay]]
  function split(x,y,u,v,depth){
   if(depth===0){line.push([u,v]);return}
   let k=(rnd()-.5)*.46, t=.4+rnd()*.2
   let px=x+(u-x)*t-(v-y)*k,py=y+(v-y)*t+(u-x)*k
   split(x,y,px,py,depth-1);split(px,py,u,v,depth-1)
  }
  split(ax,ay,bx,by,order===0?8:order===1?6:4)
  for(let i=0;i<line.length;i++){
   let [x,y]=line[i],p=positions.length/3
   let w=width*(1-.85*(order?i/line.length:0))*(.88+.24*rnd())
   let prev=line[Math.max(0,i-1)],next=line[Math.min(i+1,line.length-1)]
   let angle=Math.atan2(next[1]-prev[1],next[0]-prev[0])
   for(let side of [-1,1]){
    positions.push(x-Math.sin(angle)*side*w*9,y+Math.cos(angle)*side*w*9,-155)
    attrs.push(side,w)
   }
   if(i)idx.push(p-2,p-1,p,p,p-1,p+1)
  }
  if(order>=2)return
  const forks=order?3:12
  for(let j=0;j<forks;j++){
   let fraction=(.03+.91*(j+.76*rnd())/forks)
   let [x,y]=line[Math.floor(fraction*line.length)]
   let size=(order?3.6:15)*(.3+.94*rnd())
   let sign=rnd()>.5?1:-1
   path(x,y,x+sign*size,y+size*(fraction<.22?rnd()-.32:-rnd()*1.25),width*(.36+rnd()*.24),order+1)
  }
 }
 path(2+rnd()*7,46+rnd()*5,0,-.12,.141,0)
 let geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geom.setAttribute('arc',new T.Float32BufferAttribute(attrs,2));geom.setIndex(idx)
 return geom
}
export function weather(scene,mobile){
 const lightning=new T.Mesh(new T.BufferGeometry(),shader(`
 attribute vec2 arc;
 varying vec2 light;
 void main(){
  light=arc;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,`
 varying vec2 light;
 void main(){
  float r=abs(light.x),weight=smoothstep(.0,.124,light.y);
  float power=exp(-r*5.2)*.74+exp(-r*r*82.)*6.;
  gl_FragColor=vec4(vec3(.75,.87,1.)*power*(.12+.88*weight)*flash,1.);
 }`,{side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
 lightning.material.forceSinglePass=true;lightning.frustumCulled=false;lightning.renderOrder=3
 const count=mobile?18500:36500,rngRain=rng(374)
 const drops=new T.InstancedBufferGeometry()
 drops.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));drops.setIndex([0,1,2,2,1,3])
 drops.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rngRain),4))
 const rain=new T.Mesh(drops,shader(`
 attribute vec4 seed;
 varying vec2 fade;
 void main(){
  vec3 wind=vec3(-8.6,-18.,1.3)*(seed.w*.45+.74);
  vec3 p=mod(seed.xyz*46.+wind*weatherTime-cameraPosition,46.)-23.;
  float range=length(p);
  float a=smoothstep(1.8,5.,range)*(1.-smoothstep(12.,23.,range))*smoothstep(-.28,.4,p.y+cameraPosition.y);
  vec3 vert=mat3(viewMatrix)*(p-wind*position.y*.017);
  vert.x+=position.x*max(.005,range*.00054);
  fade=vec2(position.y,a*(.033+.13*seed.w));
  gl_Position=projectionMatrix*vec4(vert,1.);
 }`,`
 varying vec2 fade;
 void main(){
  gl_FragColor=vec4(vec3(.31,.41,.53)*(1.+flash),fade.y*sin(fade.x*3.14159));
 }`,{transparent:true,depthWrite:false,side:T.DoubleSide}))
 rain.material.forceSinglePass=true;rain.frustumCulled=false;rain.renderOrder=7
 scene.add(lightning,rain)
 let time=0,until=1.22,age=100,serial=0
 const random=rng(9705)
 function strike(camera){
  const aspect=camera.aspect
  age=0
  let dir=(serial%3===2?-.32:.34)*(1+(random()-.5)*.49)
  dir*=Math.min(1,aspect*.81)
  lightning.geometry.dispose()
  lightning.geometry=channel(7873+serial++*307)
  const forward=camera.getWorldDirection(new T.Vector3())
  const yaw=Math.atan2(-forward.x,-forward.z)
  const vertical=new T.Vector3(0,1,0)
  const offset=new T.Vector3(dir*155,0,0).applyAxisAngle(vertical,yaw)
  lightning.rotation.y=yaw
  lightning.position.set(camera.position.x+offset.x,0,camera.position.z+offset.z)
  U.bolt.value.set(dir,.21,-1).applyAxisAngle(vertical,yaw).normalize()
 }
 let previousPeriod=0
 return (dt,camera,active,intensity,rainfall,period,request,under,sync=false,level=1)=>{
  time+=dt;U.weatherTime.value=time
  const amount=U.storm.value
  const wet=amount*rainfall
  U.rainStrength.value=wet
  age+=dt
  if(!active||period===0){until=1.18;age=100}
  else if(under&&!request){until=.51}
  else {
   if(previousPeriod&&period!==previousPeriod)until*=period/previousPeriod
   previousPeriod=period;until-=dt
   if((!sync&&until<=0&&amount>.38*intensity)||request){
    strike(camera)
    until=period
   }
  }
  const f=level*amount*(Math.exp(-age*4.6)+.51*Math.exp(-Math.abs(age-.235)*13))
  U.flash.value=f
  lightning.visible=!under&&f>.024
  
  drops.instanceCount=Math.floor(count*wet)
  rain.visible=!under&&drops.instanceCount>0
  return (active&&period>0&&!under&&age>.46)?Math.exp(-1.47*(age-.46))*amount:0
 }
}
