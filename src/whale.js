import * as T from 'three'
import {PI,sin,cos,sqrt,abs,smooth,clamp,rng,v,shader,U} from './world.js'
// Profiles: axial coordinate, centreline, depth radius and half beam (metres).
const sections=[
 [-7.25,.08,.035,.04],[-6.82,.04,.22,.26],[-6.31,0,.31,.27],[-5.5,.01,.42,.3],[-4.6,.04,.55,.42],
 [-3.6,.09,.72,.57],[-2.6,.13,.94,.77],[-1.3,.12,1.27,1.1],[0,.08,1.46,1.32],
 [1.25,.04,1.52,1.43],[2.55,.0,1.45,1.46],[3.55,-.01,1.34,1.422],
 [4.28,-.035,1.22,1.36],[4.99,-.115,1.015,1.28],[5.94,-.13,.89,1.19],
 [6.6,-.1,.73,1.02],[7.02,-.064,.59,.81],[7.29,-.02,.39,.54],[7.425,.018,.168,.19],[7.46,.05,.006,.01]]
function interpolate(rows,x){
 let i=1;while(i<rows.length-1&&rows[i][0]<x)i++
 let a=rows[i-1],b=rows[i],p=rows[Math.max(0,i-2)],q=rows[Math.min(rows.length-1,i+1)]
 const t=clamp((x-a[0])/(b[0]-a[0])),s=t*t
 return a.map((w,j)=>w+(b[j]-w)*s*(3-2*t)+t*(1-t)*(b[0]-a[0])*((1-t)*(b[j]-p[j])/(b[0]-p[0])-t*(q[j]-a[j])/(q[0]-a[0])))
}
export function torso(x,a){
 const [,h,d,w]=interpolate(sections,x)
 let y=cos(a),z=sin(a),face=smooth(3.3,6,x)
 const groove=Math.exp(-(((y+.14-.17*face)*17)**2))*smooth(2.97,3.5,x)
 let fold=.012*cos(a*76)*smooth(0,2,x)*smooth(7.5,6.8,x)*smooth(-.03,-.7,y)
 return v(x,h+d*y+y*fold,w*z*(1-groove*.04+.039*face*(1-y))+z*fold)
}
export function fin(u,a,side){
 const chord=(.45+.106*sin(PI*u)+.042*sin(u*16))*(1-u**4)**.66+.011
 const scallop=.045*sin(u*51)*smooth(.1,.22,u)*smooth(1,.8,u)*Math.max(0,cos(a))**4
 return v(2.35-2.64*u-.27*sin(u*4.8)+chord*cos(a)+scallop,-.43+(side>0?1.55:-1.6)*u-.16*sin(u*PI)+(.235-.17*u)*sin(a)*sqrt(1-u),side*(1.08+3.97*u+.18*sin(PI*u)))
}
export function fluke(u,a,s){
 let w=1.12*(1-u)**.58*(.75+.35*sin(PI*u))+.006
 return v(-6.77-.95*u**1.68+.33*sin(PI*u)+.29*Math.exp(-u*21)+w*cos(a)+.042*sin(u*74)*(1-u),.09+.54*u**3-.21*sin(PI*u)+.195*sqrt(1-u)*sin(a),s*(.002+2.19*u))
}
export const styles=['breach','roll','lunge','rise']
// Surface, descend and return along a continuous turning path. Heading and
// pitch follow the velocity, independently of the one-shot breach clock.
export function cruise(time){
 const heading=.195*time+.18,breath=.42*time
 const depth=-.42-4.8*(.5-.5*cos(breath))
 const p=v(-9.4*sin(heading),depth,9.4*(1-cos(heading)))
 const pitch=Math.atan2(-1.008*sin(breath),9.4*.195)
 const roll=-PI+.13*sin(.69*time)+.085
 const q=new T.Quaternion().setFromEuler(new T.Euler(roll,heading,PI-pitch,'YZX'))
 return {p,q,heading,surface:smooth(.17,.82,cos(breath)),style:'breach',blend:0,lift:.34*sin(.92*time)}
}
export function pose(t,style='breach'){
 const up=smooth(0,4.2,t)
 const offset=t-5.05
 // Ballistic arc at the apex, gradually increasing drag on re-entry.
 let y=2.56-4.905*offset*offset
 if(t<3.99)y=-2.95-10.4*(1-Math.exp((t-3.99)*1.02))/1.02
 if(t>6.07)y=-2.54-10.01*(1-Math.exp(-(t-6.07)*1.48))/1.48+3.4*smooth(8,12,t)
 let angle=2.87-1.35*smooth(0,3.3,t)+.55*smooth(3.2,5.14,t)+1.35*smooth(5.1,6.93,t)-.51*smooth(7,10,t)
 let roll=-.13-.795*smooth(3.33,5.26,t)-1.275*smooth(5.15,6.83,t)+2.03*smooth(6.9,10.8,t)
 let x=1.4-.74*(t-3.31)+6*(1-up)-1.05*Math.max(0,t-5.42)+.9*(1-smooth(0,3,t))
 let z=.5+.53*(t-5)-.67*Math.max(0,t-7)
 const yaw=.08+.11*sin(.8*t)
 const active=smooth(1.7,4.45,t)*(1-smooth(6.1,8.95,t))
 let turn=yaw
 if(style==='roll'){
  // Roll the opposite shoulder into the landing, showing the back in flight.
  roll+=active*(1.48+2.53*smooth(4.46,6.41,t))
  angle+=.24*active
  turn-=.29*active
 }else if(style==='lunge'){
  // Lower and longer forward leap.
  angle+=active*(.58-.45*smooth(5.05,6.7,t))
  x-=active*(t-5.05)*2.28
  y-=active*.96
  turn+=active*.42
  roll+=active*.72
 }else if(style==='rise'){
  // Slow, vertical spyhop and backward slide below the surface.
  angle+=(1.65+.13*sin(offset*1.8)-angle)*active
  y+=(-2.34-2.42*offset*offset-y)*active
  roll+=active*(.44-roll)
  x+=active*(.2-.23*offset-x)
 }
 // With the head facing -X the local dorsal axis needs a half-turn to
 // point upward. Complete the bank underwater, away from the apex.
 const upright=style==='roll'?PI:-PI
 const airborne=smooth(1.95,4.46,t)*(1-smooth(5.77,7.48,t))
 roll=upright+(roll-upright)*airborne
 const e=new T.Euler(roll,turn,angle,'YZX')
 return {p:v(x,y,z),q:new T.Quaternion().setFromEuler(e),angles:e,style,blend:active}
}
// Integrate a travelling pitch wave instead of adding vertical offsets.
// Segment lengths remain fixed and the flukes lag the stock. No spectrum or
// local breach phase enters this clock, including when an action ends.
export function spine(time,frames=Array.from({length:19},()=>new T.Vector4())){
 let x=0,y=0,angle=0
 const beat=2*PI*time/3.32+.16*sin(.58*time)
 for(let i=0;i<frames.length;i++){
  const d=i*.5
  const next=smooth(.5,6.8,d)*(.36*sin(beat-.365*d)+.035*sin(2*beat-.68*d))
            -.37*smooth(5.75,7.6,d)*cos(beat-2.48)
  if(i){
   x-=.5*cos((angle+next)*.5)
   y-=.5*sin((angle+next)*.5)
  }
  angle=next
  frames[i].set(x,y,cos(angle),sin(angle))
 }
 return frames
}
U.spineFrames={value:spine(0)}
U.finPose={value:new T.Vector3()}
export function fins(time,phase,style,blend=1,lift=0){
 const spread=style==='roll'?.74:style==='lunge'?-.52:style==='rise'?-.88:0
 const s=smooth(2,4.8,phase)*(1-smooth(5.5,7.6,phase))*blend
 const sweep=.46*cos(1.64*time)-.64*s
 return v(.44*sin(1.64*time-.69)+.24+s*spread-lift,
          .44*sin(1.64*time+.69)+.24+s*spread+lift,sweep)
}
export function bend(p,k,t,style){
 if(k===1){
   let w=smooth(1,4.8,abs(p.z))
   const f=fins(t,t,style)
   p.y+=w*(p.z<0?f.x:f.y);p.x+=w*f.z
 }else if(p.x<0){
   const frame=spine(t),u=-2*p.x,i=Math.floor(u)
   const a=frame[i].lerp(frame[i+1],u-i)
   p.set(a.x-a.w*p.y,a.y+a.z*p.y,p.z)
 }
 return p
}
export function whale(){
 const P=[],N=[],types=[],index=[],r=rng(191)
 function surface(n,m,fn,kind,closed=true){
  let start=P.length/3
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const a=j/m*2*PI,u=i/n,p=fn(u,a)
    const dy=fn(u,a+.0001).sub(fn(u,a-.0001))
    const dx=fn(Math.min(1,u+.0001),a).sub(fn(Math.max(0,u-.0001),a))
    let norm=dy.cross(dx).normalize()
    if(norm.dot(p.clone().sub(fn(u,a+PI)))<0)norm.negate()
    P.push(...p);N.push(...norm);types.push(kind)
    const b=start+i*(m+1)+j
    if(i*j)index.push(b-m-2,b-1,b,b,b-m-1,b-m-2)
  }
 }
 function bump(c,x,y,z,k){
  surface(k===4?16:7,k===4?24:10,(u,a)=>v(x*cos(u*PI),y*sin(u*PI)*cos(a),z*sin(u*PI)*sin(a)).add(c),k)
 }
 surface(216,160,(u,a)=>torso(7.46-14.71*(1-u)**1.34,a),0)
 for(let s of [-1,1]){
  surface(98,32,(u,a)=>fin(u,a,s),1)
  surface(96,28,(u,a)=>fluke(u,a,s),2)
  let eye=torso(3.34,s*1.78)
  bump(eye,.23,.122,.082,3);bump(eye.clone().add(v(.02,0,s*.071)),.088,.066,.042,4)
  bump(eye.clone().add(v(.032,.03,s*.11)),.018,.013,.012,6)
  bump(torso(3.52,s*.109),.31,.036,.073,3)
  // Tubercles around the upper and lower jaw, with sparse barnacle clusters.
  for(let a of [.74,1.35,1.95])for(let j=0;j<11;j++){
    let x=4.32+j*.298+r()*.13,b=torso(x,s*(a+.14*r())),size=.037+.049*r()
    bump(b,size*1.36,size,size,5)
    if(r()<.42)for(let l=0;l<4;l++){
      let o=torso(x+r()*.18,s*(a+.19*r()))
      let w=.019+r()*.041
      bump(o,w,w*.81,w,6)
    }
  }
 }
 for(let x=4.22;x<7.43;x+=.273)bump(torso(x,.064*r()),.128,.083,.11,5)
 surface(32,24,(u,a)=>v(-2.74-.68*u+.73*(1-u)**1.82*cos(a),.9+.81*u,.126*(1-u)*sin(a)),3)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(N,3))
 geo.setAttribute('kind',new T.Float32BufferAttribute(types,1));geo.setIndex(index)
 const mat=shader(`
 attribute float kind;
 uniform vec4 spineFrames[19];
 uniform vec3 finPose;
 varying float part;
 varying vec3 wp,np,skin;
 void main(){
  part=kind;skin=position;
  vec3 p=position;
  vec3 n=normal;
  if(kind==1.){
   float w=smoothstep(1.,4.8,abs(p.z));
   p.y+=w*(p.z<0.?finPose.x:finPose.y);
   p.x+=w*finPose.z;
  }else if(p.x<0.){
   float d=clamp(-2.*p.x,0.,17.999);
   int i=int(d);
   vec4 frame=mix(spineFrames[i],spineFrames[i+1],fract(d));
   p.xy=frame.xy+vec2(-frame.w,frame.z)*p.y;
   n.xy=mat2(frame.z,frame.w,-frame.w,frame.z)*n.xy;
  }
  wp=(modelMatrix*vec4(p,1.)).xyz;
  np=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,`
 varying float part;
 varying vec3 wp,np,skin;
 void main(){
  vec3 n=normalize(np),e=normalize(cameraPosition-wp);
  vec2 st=vec2(skin.x,skin.z*.68+skin.y*.86);
  vec4 pat=noise4(st*.148);
  vec4 grain=noise4(st*vec2(.64,1.8)+pat.r*.053);
  float pits=smoothstep(.67,.83,grain.b+.16*pat.b);
  vec3 black=vec3(.019,.032,.047)*(.31+pat.g*1.18+grain.r*.41);
  vec3 c=black;
  float white=0.;
  vec3 local=vec3(skin.x,skin.y,abs(skin.z));
  if(part<.5){
    float a=atan(local.z,-skin.y-.055*smoothstep(4.2,6.,skin.x));
    float x=skin.x;
    float j=smoothstep(3.4,5.2,x);
    float jaw=abs(a-1.43-.096*j+.037*sin(x*2.));
    float folds=(1.-smoothstep(1.18,1.47,a))*smoothstep(-1.7,1.3,x);
    float ridge=a*73.+pat.r*.63+.42*sin(x*1.6);
    float m=smoothstep(.74,1.06,cos(ridge));
    white=(1.-smoothstep(.47,1.34,a-.49*(pat.g-.5)-.16*grain.r))*smoothstep(-3.9,-1.3,x);
    white=max(white,.28*folds);
    c=mix(black,vec3(.31,.345,.36)*(.49+.4*pat.r+.15*grain.r),white);
    c*=1.-.71*m*folds;
    n=normalize(n+normalize(dFdx(wp)+.00001)*sin(ridge)*folds*.13);
    c*=1.-.92*(1.-smoothstep(.008,.037,jaw))*smoothstep(3.18,3.55,x);
  }else if(part<2.5){
    white=smoothstep(.16,.67,pat.g+.22*grain.r+ .24*(local.z-3.47)-local.y*.14);
    if(part>1.5)white*=.33;
    c=mix(c,vec3(.34,.36,.35)*(.52+.69*grain.r),white);
  }else if(part<4.5)c*=.17;
  else if(part>5.5)c=vec3(.6,.51,.35);
  c+=vec3(.056,.069,.078)*pits*(.46+pat.r);
  c*=.83+.34*grain.g;
  n=normalize(n+(grain.rgb-.5)*.128+(pat.rgb-.5)*.087);
  float nv=max(0.,dot(n,e));
  float nl=max(0.,dot(n,sun));
  float edge=pow(1.-nv,3.);
  vec3 R=reflect(-e,n);
  float shine=ggx(n,e,.32,.041);
  float occlusion=.76+.24*smoothstep(-.85,.18,n.y);
  vec3 light=ambient()*(.22+.43*max(0.,n.y)+.15*max(0.,n.z))+warm()*(nl*1.68+.1);
  c*=light*occlusion;
  c+=vec3(.25,.41,.54)*(.13+.87*edge)*(.14+.86*smoothstep(-.2,.76,R.y))*(.2+pat.r);
  c+=storm*(vec3(.07,.11,.16)+flash*vec3(.25,.34,.46))*edge*(.22+.78*max(0.,dot(n,bolt)));
  c+=warm()*(shine*.76+edge*max(0.,dot(n,sun)+.24)*1.38);
  c+=vec3(.042,.073,.11)*smoothstep(.47,.69,grain.b)*max(0.,n.y+.28);
  if(wp.y<.12){
   float caustic=pow(sat(1.-abs(noise4(wp.xz*.073+wp.y*.03+clock*.022).b-.44)*5.),3.);
   c=c*vec3(.34,.9,1.)*(.82+.52*caustic)+vec3(.002,.025,.034);
  }
  if(sub>.5)c=mix(c,abyss(-e),1.-exp(-.037*distance(cameraPosition,wp)));
  c+=vec3(.008,.35,.64)*luminescence*(.23+signalData.y*.39)*edge;
  gl_FragColor=vec4(c,1.);
 }`,{side:T.DoubleSide})
 const m=new T.Mesh(geo,mat)
 m.frustumCulled=false
 return m
}
