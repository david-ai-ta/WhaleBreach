import {windBand} from './spectrum.js'
import * as T from 'three'
import {shader,atmosphere,PI,cos,sin,exp,clamp,smooth,U} from './world.js'
// Keep the CPU waterline test and GPU dispersion relation in sync.
const waves=Array.from({length:13},(_,i)=>{
 const angle=[.24,1.63,-.58,2.1,.84,-.95,.45,1.77,-.4,1.3,2.2,.2,-.68][i]
 const k=.34*1.445**i
 return [cos(angle),sin(angle),k,.38*.667**i,Math.sqrt(9.81*k),i*41.81]
})
const swell=windBand(51,21,.438,139),chop=windBand(7.4,2.55,.059,435)
U.swell={value:swell.tex};U.chop={value:chop.tex}
export function evolve(t){
 if(U.storm.value>.0001){swell.update(t);chop.update(t)}
}
export function waterline(x,z,t){
 const wind=U.storm.value,amp=U.amp.value
 let px=x,pz=z,h=0
 // Recover material coordinates for the horizontally displaced field.
 for(let i=0;i<3;i++){
  let dx=0,dz=0
  h=0
  for(let [a,b,k,A,w,s] of waves){
   const phase=(px*a+pz*b)*k-w*t+s
   const size=A*(1-.39*wind)*amp
   h+=size*sin(phase)
   dx+=a*size*cos(phase)*.59;dz+=b*size*cos(phase)*.59
  }
  if(wind>0){
   h+=wind*amp*(swell.height(px,pz)+chop.height(px,pz))
   dx+=wind*amp*.206*(swell.height(px+.4,pz)-swell.height(px-.4,pz))
   dz+=wind*amp*.206*(swell.height(px,pz+.4)-swell.height(px,pz-.4))
  }
  px=x-dx;pz=z-dz
 }
 for(let [start,cx,cz,power,speed] of events){
  const age=Math.max(0,U.phase.value-start)
  const offset=Math.hypot(px-cx,pz-cz)-speed*age
  h+=U.splashScale.value*power*exp(-age*.51)*smooth(0,.27,age)*(.65*exp(-((offset*.72)**2))+.26*sin(offset*3)*exp(-Math.abs(offset)*.42))
 }
 return h
}
const events=[
 [3.22,1.55,0,.86,2.65],[3.94,.35,0,.48,2.1],[6,-3,.6,1.24,3.5],[6.36,-.7,0,1.05,2.9],[6.65,1,0,.6,2.6]
]
const f=n=>n.toFixed(6)
export function ocean(mobile){
 const g=new T.BufferGeometry(),pos=[],idx=[]
 let N=mobile?300:488,M=mobile?172:286
 for(let j=0;j<=M;j++){
  let q=j/M, r=.06+q*q*40+q**11*745
  for(let i=0;i<=N;i++){
   let a=(i/N-.5)*2*PI
   a-=.66*sin(a)
   pos.push(r*sin(a),0,-r*cos(a))
   let n=j*(N+1)+i
   if(i*j)idx.push(n-N-2,n-N-1,n,n-N-2,n,n-1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx)
 const vessel=`
 uniform vec3 shipPosition;
 uniform vec2 shipForward;
 uniform vec2 trail[10];
 float rhythm(vec2 pt){
   float energy=0.;
   for(int i=0;i<4;i++){
    float t=beatAges[i];
    if(t>=0.&&t<2.48){
     float offset=length(pt)-t*7.8;
     energy+=exp(-sq(offset*1.27)-t*.83)*smoothstep(.0,.09,t);
    }
   }
   return energy;
 }
 vec2 boatSpace(vec2 point){
   vec2 d=point-shipPosition.xz;
   return vec2(dot(d,shipForward),dot(d,vec2(-shipForward.y,shipForward.x)));
 }
 vec2 washAt(vec2 point){
   // Cross-track distance and age along the curved trail of the transom.
   float nearest=9999.,age=0.;
   for(int i=0;i<9;i++){
    vec2 a=point-trail[i],b=trail[i+1]-trail[i];
    float t=clamp(dot(a,b)/max(.0001,dot(b,b)),0.,1.);
    vec2 diff=a-b*t;
    if(dot(diff,diff)<nearest){nearest=dot(diff,diff);age=float(i)+t;}
   }
   float dist=sqrt(nearest);
   float wash=exp(-sq(dist/(.85+.24*age)));
   float fronts=exp(-sq((dist-1.27-.58*age)/(.32+.074*age)));
   return vec2(wash,fronts)*(1.-smoothstep(1.,9.,age));
 }
 `
 const vert=vessel+`
 uniform sampler2D swell,chop;
 varying vec3 wp,wn;
 varying vec4 white;
 vec2 grad,disp,pt;
 float height,pile,froth,range;
 void wave(vec2 axis,float k,float a,float w,float seed){
   float t=dot(pt,axis)*k-clock*w+seed;
   a*=amp*(1.-storm*.39)*(1.-smoothstep(125.,405.,k*range));
   float y=sin(t)*a;
   height+=y;
   disp+=axis*cos(t)*a*.59;
   grad+=axis*cos(t)*a*k;
   pile+=y*k;
 }
 void impact(float start,vec2 origin,float power,float speed){
   float age=max(0.,phase-start);
   vec2 p=pt-origin;
   float r=length(p)+.001;
   float off=r-speed*age;
   float span=splashScale*power*exp(-age*.51)*smoothstep(0.,.27,age);
   float head=exp(-sq(off*.72));
   float g=span*(.65*head+.26*sin(off*3.)*exp(-abs(off)*.42));
   height+=g;
   grad+=p/r*span*(-.68*off*head+.78*cos(off*3.)*exp(-abs(off)*.42));
   froth+=span*(head*1.55+1.28*(1.-smoothstep(-.4,1.6,off)));
 }
 void main(){
   vec2 right=normalize(vec2(viewMatrix[0].x,viewMatrix[2].x));
   pt=cameraPosition.xz+mat2(right,vec2(-right.y,right.x))*position.xz;
   range=length(position.xz);height=0.;pile=0.;froth=0.;grad=vec2(0.);disp=grad;
   `+waves.map(([a,b,...rest])=>'wave(vec2('+f(a)+','+f(b)+'),'+rest.map(f).join(',')+');').join('\n')+
   events.map(([s,a,b,h,w])=>'impact('+f(s)+',vec2('+f(a)+','+f(b)+'),'+f(h)+','+f(w)+');').join('\n')+`
   if(storm>.0001){
    vec4 big=textureLod(swell,pt/51.+.00390625,0.);
    vec4 sl=textureLod(chop,pt/7.4+.00390625,0.);
    float close=1.-smoothstep(17.,57.,range);
    float strength=storm*amp;
    height+=strength*((big.r-.5)*3.504+(sl.r-.5)*.472*close);
    grad+=strength*((big.gb-.5)*.85+close*(sl.gb-.5)*.39)/.78;
    disp+=strength*((big.gb-.5)*.42+(sl.gb-.5)*.043*close);
    pile+=strength*((big.r-.5)*.38+.13*sl.a);
   }
   float ring=rhythm(pt);
   height+=ring*(.08+.12*signalData.x);
   froth+=ring*.36;
   wp=vec3(pt.x+disp.x,height,pt.y+disp.y);
   vec2 ship=boatSpace(wp.xz);
   if(dot(ship,ship)<784.){
    vec2 wake=washAt(wp.xz);
    float bow=exp(-sq((ship.x-2.24)*.99)-sq((abs(ship.y)-.97)*2.64));
    wp.y+=.32*bow+.21*wake.y+wake.x*(.084+.076*sin(ship.x*5.-clock*13.));
    froth+=1.34*bow;
   }
   wn=normalize(vec3(-grad.x,1.-.46*pile,-grad.y));
   white=vec4(pile,froth,pt);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`
 const frag=atmosphere+vessel+`
 uniform sampler2D animal;
 uniform sampler2D swell,chop;
 varying vec3 wp,wn;
 varying vec4 white;
 vec2 slope(vec2 p,float bias){
  vec2 dd=vec2(.0027,0.);
  float h=texture2D(tex,p,bias).g;
  return vec2(texture2D(tex,p+dd.xy,bias).g-h,texture2D(tex,p+dd.yx,bias).g-h);
 }
 void main(){
  vec3 eye=normalize(cameraPosition-wp);
  float dist=length(wp-cameraPosition);
  vec2 p=white.zw;
  vec2 uv=gl_FragCoord.xy/screen;
  vec2 wind=vec2(-.032,.016)*clock;
  vec2 fine=slope(p*vec2(.066,.125)+wind,-.55)+.62*slope(p.yx*.26-wind*1.12,-.5);
  float f=white.y;
  fine+=.37*slope(p*vec2(.76,1.51)-wind*2.53,-.62);
  vec4 windChop=vec4(.5,.5,.5,0.);
  if(storm>.001){
    windChop=texture2D(chop,p/7.4+.00390625,-.4);
    vec4 detail=texture2D(chop,p.yx/2.74+wind*.71,-.25);
    fine-=storm*((windChop.gb-.5)*.63+(detail.bg-.5)*.44);
  }
  vec2 craft=boatSpace(wp.xz);
  vec2 wake=vec2(0.);
  if(dot(craft,craft)<784.){
   wake=washAt(wp.xz+fine*.74);
   float sides=exp(-sq((abs(craft.y)-1.25)*3.))*(1.-smoothstep(1.5,3.3,abs(craft.x)));
   f+=sides*.71+wake.x*1.1+wake.y*.72;
  }
  vec3 n=normalize(wn+vec3(fine.x,0.,fine.y)*(1.03*amp+min(1.,f)*1.4));
  if(sub>.5)n=-n;
  n=normalize(n+eye*max(0.,.045-dot(n,eye)));
  float nv=max(.0,dot(n,eye));
  vec3 r=reflect(-eye,n);
  float fr=.026+.93*pow(1.-nv,5.);
  vec2 coord=uv+.024*(mat3(viewMatrix)*vec3(n.x,0.,n.z)).xy;
  vec4 body=texture2D(animal,coord);
  vec3 c;
  if(sub>.5){
   float window=smoothstep(.62,.72,nv);
   c=mix(abyss(r)*.68,air(-eye)*.55+solar(-eye)*.55,window);
   c=mix(c,body.rgb,.84*body.a);
   c=mix(c,abyss(-eye),1.-exp(-dist*.058));
  }else{
   float high=smoothstep(-.62,.93,wp.y);
   vec3 deep=vec3(.001,.037,.072);
   vec3 delta=wp-center;
   float along=clamp(dot(delta,axis),-5.8,6.2);
   vec3 nearPoint=center+along*axis;
   float ao=exp(-.3*dot(wp-nearPoint,wp-nearPoint));
   vec3 radial=delta-sun*dot(sun,delta);
   vec3 span=axis-sun*dot(axis,sun);
   float x=clamp(dot(radial,span)/max(.01,dot(span,span)),-5.8,6.65);
   float cover=exp(-.32*dot(radial-x*span,radial-x*span))*smoothstep(-.26,1.,dot(sun,x*axis-delta));
   float shade=1.-.56*ao-.38*cover;
   float back=pow(max(0.,dot(-eye,sun)),6.);
   float edge=smoothstep(.12,.61,white.x);
   vec3 sea=deep+vec3(.002,.173,.194)*high*(.38+edge*(.85+back));
   vec3 stormSea=vec3(.002,.009,.017)+vec3(.002,.074,.079)*high*(.18+.92*edge);
   stormSea*=.75+flash+max(.0,n.y)*.22;
   sea=mix(sea,stormSea,storm)*shade;
   sea=mix(sea,body.rgb*vec3(.15,.61,.68)+vec3(.005,.056,.065),body.a*.86);
   vec3 sky=air(r)*(.27+.38*fb(r.xz/(abs(r.y)+.12)*.11))+.32*solar(r);
   sky=mix(vec3(.005,.052,.076),sky,smoothstep(-.18,.16,r.y));
   c=mix(sea,sky,fr*.94);
   float a=max(dot(r,sun),0.);
   c+=warm()*(ggx(n,eye,.188,.022)*.95+pow(a,380.)*.64+pow(a,85.)*.11)*(.42+fr);
   vec3 gap=normalize(vec3(.151,.158,-1.));
   float reflection=max(0.,dot(r,gap));
   float gleam=max(dot(r,bolt),0.);
   vec3 silver=vec3(.66,.844,1.);
   c+=silver*storm*(pow(reflection,68.)*.26+pow(reflection,640.)*2.1)*(.35+fr);
   c+=silver*flash*(pow(gleam,98.)*.58+pow(gleam,470.)*6.8);
   c+=silver*flash*1.6*exp(-length(r.xz-bolt.xz)*31.)*smoothstep(.85,1.,gleam);
   c*=shade;
   c+=flash*vec3(.008,.013,.022);
   vec2 st=p*vec2(.068,.105)+wind*.66+n.xz*.027;
   vec4 lace=noise4(st);
   float bubbles=noise4(p*.31+n.xz*.056-wind).b;
   float foam=smoothstep(.48,.79,white.x+lace.g*.33-.17)+f*(.68+.73*lace.r);
   float mask=smoothstep(.42,.81,foam*.64+lace.b*.4+bubbles*.36);
   float crest=smoothstep(.415,.81,white.x+.19*windChop.a);
   float streak=texture2D(tex,st*vec2(.89,2.35)).g;
   float wash=crest*.56+windChop.a*.29+f*.84;
   float stormFoam=smoothstep(.58,.93,wash+.33*streak+.34*bubbles+.19*lace.b);
   mask=mix(mask,stormFoam,storm);
   c=mix(c,(ambient()*.59+warm()*.41)*(.35+.66*lace.g+.4*bubbles)*(.84+.27*n.y),mask);
   if(dot(craft,craft)<256.){
    vec3 light=shipPosition+vec3(-shipForward.x*1.58,2.25,-shipForward.y*1.58);
    vec3 deltaLamp=light-wp;
    float glint=pow(max(0.,dot(r,normalize(deltaLamp))),32.);
    float spill=exp(-.56*length(craft));
    float shadow=exp(-sq(craft.x*.31)-sq(craft.y*.59));
    c*=1.-.74*shadow;
    c+=vec3(1.,.36,.065)*(spill*.28+glint*14./(dot(deltaLamp,deltaLamp)+1.))*(1.-.61*mask);
   }
   if(luminescence>.001||beatAges.x>=0.){
     float rings=rhythm(wp.xz+.24*n.xz);
     float flecks=smoothstep(.41,.83,noise4(st*3.+n.xz*.27).g);
     float fire=.84*mask+.93*wake.x+.52*wake.y+.7*crest+.45*min(1.,f);
     float light=luminescence*(.27+signalData.x*.48+signalData.w*.41);
     vec3 cyan=vec3(.005,.73,1.32);
     c+=cyan*(light*fire*(.14+1.69*flecks)+rings*(light+.071)*(.25+.92*flecks));
   }
   c=mix(c,mix(air(-eye)*.81,vec3(.063,.103,.161)*(1.+flash*.44),storm),1.-exp(-dist*(.0025+.0021*storm)));
  }
  gl_FragColor=vec4(c,1.);
 }`
 const mesh=new T.Mesh(g,shader(vert,frag,{side:T.DoubleSide}))
 mesh.frustumCulled=false;mesh.renderOrder=2;return mesh
}
