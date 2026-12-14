import * as T from 'three'
import {U,shader,v,sin,cos,PI,smooth,rng} from './world.js'
import {waterline} from './ocean.js'
import {pose} from './whale.js'
import {buildLaunch} from './launch.js'

const radius=12.4, omega=PI/7, initial=.43
export const routes=['circle','oval','weave','spiral']
// All courses preserve a clear inner lane. Interpolate polar offsets rather
// than Cartesian points so switching course cannot cut across the whale.
function offsets(name,time,a){
 switch(name){
  case 'oval':return [3.55*cos(2*a-.76)+1.92,-.12*sin(2*a-.76)]
  case 'weave':return [1.63*sin(3*a+.25)+.64*sin(a),.13*sin(2*a)]
  case 'spiral':return [1.75+4.3*sin(.265*time-.8),.21*sin(.265*time+.77)]
  default:return [0,0]
 }
}
function courseOffset(name,time,a){
 if(name!=='auto')return offsets(name,time,a)
 const step=(time+4.25)/12.6
 const i=Math.floor(step),fraction=step-i
 const from=offsets(routes[(i%4+4)%4],time,a)
 const to=offsets(routes[((i+1)%4+4)%4],time,a)
 const w=smooth(.46,1,fraction)
 return [from[0]+w*(to[0]-from[0]),from[1]+w*(to[1]-from[1])]
}
export function routePlan(name='auto'){
 const changes=[{name,start:-Infinity}]
 return {
  select(next,time){
   while(changes.length>1&&changes.at(-1).start>=time)changes.pop()
   if(next!==changes.at(-1).name)changes.push({name:next,start:time})
  },
  reset(next){changes.splice(0,changes.length,{name:next,start:-Infinity})},
  at(time,a){
   let i=changes.length-1
   while(i>0&&time<changes[i].start)i--
   let j=i
   while(j>0&&time-changes[j].start<3.8)j--
   const mix=courseOffset(changes[j].name,time,a)
   for(;j<i;j++){
    const {name,start}=changes[j+1]
    const w=smooth(0,3.8,time-start),next=courseOffset(name,time,a)
    mix[0]+=w*(next[0]-mix[0]);mix[1]+=w*(next[1]-mix[1])
   }
   return mix
  }
 }
}
// A path in the whale's horizontal frame. Navigation time is allowed to
// advance independently while the breach is held in the opening shot.
export function track(time,preview,path,route){
 let a=initial+omega*(time-5.05)
 const [dr,da]=route?route.at(time,a):[0,0]
 a+=da
 const p=path?path(time):pose(preview?5.05:Math.max(0,Math.min(14,time))).p
 return p.set(p.x-(radius+dr)*cos(a),0,p.z-(radius+dr)*sin(a))
}
function course(time,preview,path,route){
 const dir=track(time+.24,preview,path,route).sub(track(time-.24,preview,path,route)).normalize()
 const pos=track(time,preview,path,route)
 return {pos,dir}
}
function spray(){
 const random=rng(7121)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:1950*3},random),3))
 const mesh=new T.Points(g,shader(`
 uniform float sailing;
 varying float strength;
 void main(){
  float t=fract(sailing*(1.06+position.x*.56)+position.z);
  float side=position.y>.5?1.:-1.;
  float reach=fract(position.y*2.);
  vec3 p=vec3(2.66-5.6*t+.45*reach,.06+t*(1.9+2.92*position.x)-5.7*t*t,side*(.71+reach*.4+t*(.8+1.03*reach)));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(screen.y*(.012+position.z*.043)/max(.1,-mv.z),1.,8.);
  strength=smoothstep(.0,.14,t)*(1.-smoothstep(.46,.91,t));
 }`,`varying float strength;
 void main(){
  float a=1.-smoothstep(.06,.5,distance(gl_PointCoord,vec2(.5)));
  gl_FragColor=vec4(ambient()*.94+warm()*.5+.075,a*strength*.65);
 }`,{transparent:true,depthWrite:false}))
 mesh.frustumCulled=false;mesh.renderOrder=5
 return mesh
}
export function launch(scene,route){
 const model=buildLaunch(),group=new T.Group()
 group.add(model,spray());scene.add(group)
 const trail=Array.from({length:10},()=>new T.Vector2())
 Object.assign(U,{sailing:{value:0},shipPosition:{value:group.position},shipForward:{value:new T.Vector2()},trail:{value:trail}})
 function update(time,preview,clock,path){
  const {pos,dir}=course(time,preview,path,route),port=v(-dir.z,0,dir.x)
  // Fit the local water plane under the hull at eighteen probes. Average
  // over the waterplane to suppress short ripples in pitch and roll.
  let mean=0,long=0,beam=0,xx=0,zz=0
  for(const x of [-2.65,-1.6,-.55,.55,1.6,2.65]){
   for(const z of [-.87,0,.87]){
    const h=waterline(pos.x+x*dir.x+z*port.x,pos.z+x*dir.z+z*port.z,clock)
    mean+=h;long+=x*h;beam+=z*h;xx+=x*x;zz+=z*z
   }
  }
  const pitch=Math.atan(.75*long/xx)+.036
  const bank=.056-Math.atan(.56*beam/zz)
  group.rotation.set(bank,Math.atan2(-dir.z,dir.x),pitch,'YZX')
  group.position.copy(pos);group.position.y=mean/18+.021
  U.shipForward.value.set(dir.x,dir.z);U.sailing.value=time
  for(let i=0;i<trail.length;i++){
   const prev=course(time-.355*i,preview,path,route)
   trail[i].set(prev.pos.x-2.97*prev.dir.x,prev.pos.z-2.97*prev.dir.z)
  }
  return {pos:group.position,dir,port}
 }
 return {update,group}
}
