import {squall} from './clouds.js'
import * as T from 'three'
export const {sin,cos,pow,PI,sqrt,exp,min,max,abs}=Math
export const clamp=x=>min(1,max(0,x))
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
export const v=(...xyz)=>new T.Vector3(...xyz)
export function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
// Periodic value noise and two prefiltered fractals. All maps are made locally.
function field(){
 const dim=512, r=rng(1813), data=new Uint8Array(dim*dim*4)
 let i=0
 const lattice=Float32Array.from({length:dim*dim},()=>r()-.5)
 function value(x,y,size){
  let u=x|0,w=y|0,dx=x-u,dy=y-w
  dx*=dx*(3-2*dx);dy*=dy*(3-2*dy)
  let u1=(u+1)%size,w1=(w+1)%size
  return (lattice[u+w*dim]*(1-dx)+lattice[u1+w*dim]*dx)*(1-dy)+(lattice[u+w1*dim]*(1-dx)+lattice[u1+w1*dim]*dx)*dy
 }
 for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
  let a=0,b=0,c=0
  for(let j=0;j<7;j++){
   let s=8<<j,n=value(x*s/dim,y*s/dim,s)
   a+=n*.57**j;b+=n*.79**j;c+=abs(n)*.72**j
  }
  data[i++]=255*clamp(.5+a*.618);data[i++]=255*clamp(.5+b*.46)
  data[i++]=255*clamp(c*.87);data[i++]=255*r()
 }
 let tex=new T.DataTexture(data,dim,dim)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
export const U=Object.fromEntries(Object.entries({
 signalData:new T.Vector4(),night:0,luminescence:0,beatAges:new T.Vector4(-1,-1,-1,-1),tex:field(),clock:0,phase:5,amp:1,sun:v(),weatherTime:0,rainStrength:0,storm:0,flash:0,bolt:v(),center:v(),axis:v(),screen:new T.Vector2(),sub:0,
 actionKind:0,splashScale:1,animal:null,sceneMap:null,depthMap:null,focus:20,hasHDR:1
}).map(([key,value])=>[key,{value}]))
export const base=`
uniform sampler2D tex;
uniform float clock, phase,amp,storm,weatherTime,rainStrength,flash,sub,hasHDR;
uniform vec3 sun,bolt,center,axis;
uniform vec2 screen;
uniform float night,luminescence;
uniform float actionKind,splashScale;
uniform vec4 signalData,beatAges;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec4 noise4(vec2 uv){return texture2D(tex,uv);}
float fb(vec2 p){return noise4(p).r;}
vec3 warm(){return mix(vec3(1.,.388,.092),vec3(1.,.86,.64),smoothstep(.04,.5,sun.y))*(1.-storm)*(1.-.94*night);}
vec3 ambient(){return vec3(.49,.655,.835)*(1.-.69*night)*(1.-storm*.78)+flash*vec3(.26,.37,.56);}
// Cook-Torrance microfacet lobe with a Smith masking term.
float ggx(vec3 n,vec3 viewDir,float roughness,float f0){
 vec3 h=normalize(viewDir+sun);
 float nv=max(.001,dot(n,viewDir)),nl=max(0.,dot(n,sun));
 float nh=sat(dot(n,h)),vh=sat(dot(viewDir,h));
 float a2=sq(sq(roughness));
 float distribution=a2/(3.14159*sq(nh*nh*(a2-1.)+1.));
 float k=sq(roughness+1.)*.125;
 float vis=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
 return min(7.,distribution*vis*nl*(f0+(1.-f0)*pow(1.-vh,5.)));
}
vec3 abyss(vec3 d){float h=sat(d.y*.76+.36);return mix(vec3(.001,.009,.026),vec3(.011,.27,.34),h*h)*(1.+.63*flash);}
`
export function shader(vertexShader,fragmentShader,options={}){
 return new T.ShaderMaterial({uniforms:U,vertexShader:base+vertexShader,fragmentShader:base+fragmentShader,...options})
}
export function quad(fragmentShader){
 return new T.Mesh(new T.PlaneGeometry(2,2),shader(`
 varying vec2 uv0;
 void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader,{depthTest:false,depthWrite:false}))
}
export const atmosphere=`
vec3 air(vec3 d){
 float height=max(.001,d.y);
 float a=max(dot(d,sun),0.);
 float dist=length(d-sun);
 vec3 blue=mix(vec3(.206,.336,.53),vec3(.021,.105,.224),smoothstep(.06,.54,height));
 vec3 peach=mix(vec3(1.,.316,.106),vec3(.49,.52,.63),smoothstep(.05,.42,sun.y));
 vec3 c=mix(blue,peach,exp(-height*6.)*(.36+.64*a));
 c+=warm()*(.21*pow(a,5.)+.69*exp(-dist*6.)+1.23*exp(-dist*16.));
 vec3 cold=vec3(.009,.016,.029)+vec3(.074,.121,.196)*exp(-height*10.);
 float gap=max(0.,dot(d,normalize(vec3(.151,.158,-1.))));
 cold+=vec3(.48,.756,1.)*(.43*pow(gap,71.)+1.71*pow(gap,339.));
 c=mix(c,cold,storm);
 c+=flash*vec3(.53,.71,1.)*(.015+.3*pow(max(0.,dot(d,bolt)),16.));
 return mix(c,vec3(.004,.013,.047)+vec3(.038,.084,.173)*exp(-height*7.)+vec3(.12,.23,.44)*exp(-dist*9.),night);
}
vec3 solar(vec3 d){
 float r=distance(d,sun);
 return (vec3(1.,.75,.43)*12.*(1.-smoothstep(.020,.022,r))+warm()*(2.1*exp(-r*33.)+.24*exp(-r*9.)))*(1.-storm)*(1.-.94*night);
}
`
export function sky(){
 const m=new T.Mesh(new T.SphereGeometry(960,48,24),shader(`
 varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
 atmosphere+squall+`
 varying vec3 ray;
 float cloud(vec2 uv){
  vec4 n=noise4(uv*.72);
  return .59*n.r+.25*noise4(uv*1.77+n.r*.065).g+.16*noise4(uv*4.4+n.g*.04).g;
 }
 void main(){
  vec3 d=normalize(ray);
  if(sub>.5){gl_FragColor=vec4(abyss(d),1.);return;}
  if(storm>.998){gl_FragColor=vec4(stormSky(d),1.);return;}
  float h=max(0.,d.y),a=max(dot(sun,d),0.),sd=distance(d,sun);
  vec3 c=air(d);
  vec2 uv=d.xz/(h+.081)*.134+vec2(.21+.0014*clock,.731);
  float n=cloud(uv);
  float coverage=.482-.138*storm+.039*exp(-sd*3.5)+.046*exp(-h*14.);
  float thick=smoothstep(coverage-.075,coverage+.079,n);
  float lit=cloud(uv+sun.xz*.014-vec2(0.,.002));
  float rim=sat((n-lit)*5.+.23);
  float glow=exp(-sd*2.6);
  vec3 shadow=mix(vec3(.094,.139,.205),vec3(.056,.093,.176),smoothstep(.12,.5,h));
  shadow+=vec3(.24,.057,.022)*glow;
  vec3 cl=shadow*(1.35-.77*n)*(1.-.5*storm);
  cl+=warm()*(.1+1.39*glow)*(.24+1.1*rim)*exp(-max(0.,n-coverage+.016)*7.);
  cl+=flash*vec3(.68,.79,1.)*pow(max(dot(d,bolt),0.),9.)*(1.4-n)*1.04;
  c=mix(c,cl,thick*smoothstep(.0,.046,h));
  // Thin, backlit broken cloud banks near the horizon.
  vec2 bank=d.xz/(h+.034)*.052+clock*.00049;
  float low=cloud(bank);
  float m=smoothstep(.48,.6,low+.075*storm)*exp(-h*8.)*smoothstep(.006,.038,h);
  c=mix(c,shadow*.88+warm()*(.15+.68*glow)*(.44+.65*fb(bank*3.)),m);
  float shaft=fb(normalize(d.xz-sun.xz*(h+.064)/(sun.y+.064)+.00001)*.33+clock*.0008);
  c+=warm()*max(0.,shaft-.29)*glow*.22;
  c+=solar(d)*(1.-.67*thick)*(1.-m*.7);
  c=mix(c,air(vec3(d.x,.01,d.z))*.91,.43*exp(-h*32.));
  if(night>.001){
   vec2 tile=d.xz/(.2+h)*85.;
   float star=smoothstep(.985,.999,hash(floor(tile)))*exp(-dot(fract(tile)-.5,fract(tile)-.5)*32.);
   vec3 deep=air(d)*(.55+.51*n)+vec3(.015,.038,.076)*thick;
   deep+=vec3(.52,.77,1.)*(star*smoothstep(.02,.19,h)*1.29+(1.-smoothstep(.016,.018,sd))*1.8);
   c=mix(c,deep,night);
  }
  if(storm>.001)c=mix(c,stormSky(d),storm);
  gl_FragColor=vec4(c,1.);
 }`,{side:T.BackSide,depthWrite:false,depthTest:false}))
 m.frustumCulled=false;m.renderOrder=-100;return m
}
