import * as T from 'three'
import {shader,PI,rng} from './world.js'

// Instanced bells and strands share one deformation, so tendrils remain
// attached as the jellyfish pulse. Coordinates are in the whale's world.
export function medusae(){
 const r=rng(361),p=[],uv=[],ind=[]
 function strip(n,m,point){
  const base=p.length/3
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   p.push(...point(i/n,j/m))
   uv.push(i/n,j/m)
   const k=base+i*(m+1)+j
   if(i*j)ind.push(k-m-2,k-1,k,k-m-2,k,k-m-1)
  }
 }
 strip(15,48,(a,b)=>{
  let az=b*PI*2,radius=Math.sin(a*1.89)*(.97+.032*Math.cos(az*16))
  return [Math.cos(az)*radius,.8*Math.cos(a*1.89)+.046*Math.sin(az*16)*a**5,Math.sin(az)*radius]
 })
 for(let i=0;i<17;i++){
  const angle=i*2.4,rad=.22+r()*.62,len=1.2+r()*2.4
  strip(20,1,(a,b)=>[Math.cos(angle)*rad+(b-.5)*.042*(1-a*.84),-.13-len*a,Math.sin(angle)*rad])
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind)
 const data=[]
 for(let i=0;i<32;i++)data.push((r()-.5)*44,-4-r()*13,r()*27-12,.23+r()*.63)
 g.setAttribute('home',new T.InstancedBufferAttribute(new Float32Array(data),4));g.instanceCount=data.length/4
 const mesh=new T.Mesh(g,shader(`
 attribute vec4 home;
 varying vec3 n;
 varying float strength,limb;
 void main(){
  vec3 p=position;
  float phaseJ=clock*1.67+home.x;
  float size=.91+.11*cos(phaseJ)+.18*signalData.y;
  float fall=max(0.,-p.y-.22);
  p.xz*=size;
  p.xz+=fall*vec2(.21*sin(3.*p.y+phaseJ),.16*cos(2.*p.y+phaseJ));
  vec3 w=home.xyz+p*home.w+vec3(1.93*sin(clock*.12+home.y),.58*sin(.71*phaseJ),.52*cos(clock*.21+home.z));
  float dist=distance(w,cameraPosition);
  n=vec3(uv,dist);limb=step(-.28,position.y);
  strength=luminescence*smoothstep(1.,5.,dist)*exp(-.045*dist)*(.42+.21*cos(phaseJ)+.81*signalData.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,`
 varying vec3 n;
 varying float strength,limb;
 void main(){
  float spoke=pow(abs(cos(n.y*50.265)),12.);
  float rim=exp(-sq((n.x-.94)*17.));
  float a=mix(.41*(1.-n.x),.082+rim*.8+.23*spoke+.31*exp(-6.*n.x),limb);
  gl_FragColor=vec4(mix(vec3(.057,1.28,1.73),vec3(.42,.28,1.62),n.x),a*strength);
 }`,{transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 mesh.frustumCulled=false;mesh.material.forceSinglePass=true
 return mesh
}
