import * as T from 'three'
import {sin,cos,PI,sqrt,rng,shader,v,U,smooth} from './world.js'
import {pose,bend,torso,fin,styles} from './whale.js'
export function spray(){
 const r=rng(628),P=[],V=[],A=[],emissions=styles.map(()=>[])
 // Each record contains an emission point, initial velocity, birth, lifetime and radius.
 // Stratified ordering keeps all emitters alive when the draw range changes.
 for(let i=0;i<58000;i++){
  const type=r(),a=r()*PI*2,s=sin(a),c=cos(a)
  let pos,vel,birth,life=.6+r()*1.35,size=.013+.057*r()**3,kind=0,skin
  if(type<.29){
   let hand=r()<.33,t=3.68+1.94*r()
   const side=r()<.5?-1:1
   let b=hand?fin(r(),r()*PI*2,side):torso(-3.4+r()*10.84,a)
   skin=styles.map(style=>{
    const {p,q}=pose(t,style)
    return bend(b.clone(),hand?1:0,t,style).applyQuaternion(q).add(p)
   })
   pos=skin[0]
   birth=t
   vel=v(r()*1.35-1.3,Math.max(-4,(5.05-t)*5)-.4-r()*2,s*1.25+r()-.5)
   if(pos.y<.02){skin=null;birth=3.77+r()*.9;pos=v(1.12+c*1.3,.1,.1+s*1.48);vel=v(c*2,2+r()*6,s*2)}
   size*=.74
  }else if(type<.93){
   const landing=r()<.55, mist=r()<.077,jet=Math.floor(a*4)
   const rad=.73+r()*.94,weight=.29+.71*(.5+.5*sin(9*a+.35*sin(17*a)))
   birth=landing?5.84+.61*r():3.53+r()*1.01
   let x=landing?-4.7+(birth-5.84)*7+r()*2:1.1+r()-.5
   pos=v(x+rad*c,-.22,.12+rad*s+(landing?.8:0))
   let speed=(landing?6.65:4.37)*(.31+.69*r())*(.56+.52*weight)
   let vy=(landing?13.8:9.32)*(.28+.76*r())*(.48+.62*weight)
   vel=v(c*speed-.41,vy,s*speed)
   size*=1.65;life=1.23+r()*1.45
   if(mist){kind=1;size=.42+r()*1.32;life=1.5+r()*1.87;vel.multiplyScalar(.59)}
  }else{
   kind=2;birth=r()*9;life=2+r()*2.8;size=.022+.085*r()**2
   let {p,q}=pose(birth)
   pos=v(r()*9-5,0,s*1.75).applyQuaternion(q).add(p)
   pos.y=Math.min(-.3,pos.y)
   vel=v(c*.39,.6+r()*1.48,s*.39)
  }
  P.push(...pos);V.push(...vel);A.push(birth,life,size,kind)
  for(let j=1;j<styles.length;j++)emissions[j].push(...(skin?skin[j]:pos))
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3))
 for(let j=1;j<styles.length;j++)g.setAttribute('origin'+j,new T.Float32BufferAttribute(emissions[j],3))
 g.setAttribute('velocity',new T.Float32BufferAttribute(V,3))
 g.setAttribute('info',new T.Float32BufferAttribute(A,4))
 let mat=shader(`
 attribute vec3 velocity;
 attribute vec3 origin1,origin2,origin3;
 attribute vec4 info;
 varying vec4 tint;
 varying float category;
 varying vec2 streak;
 void main(){
  float age=phase-info.x,t=age/info.y;
  category=info.w;
  gl_PointSize=1.;
  gl_Position=vec4(3.,3.,3.,1.);
  if(t<0.||t>1.)return;
  bool mist=category==1.;
  vec3 origin=actionKind<.5?position:actionKind<1.5?origin1:actionKind<2.5?origin2:origin3;
  vec3 p=origin+velocity*(mist?age/(1.+age*.53):age)*(category<1.5?sqrt(splashScale):1.);
  if(category<1.5)p.y-=(mist?.83:4.905)*age*age;
  if(mist)p.x-=.62*age*age;
  if((category<1.5&&p.y<-.26)||(category>1.5&&p.y>0.))return;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float size=info.z*screen.y*projectionMatrix[1][1]*.5/max(.1,-mv.z);
  vec2 motion=(mat3(viewMatrix)*(velocity-vec3(0.,age*9.81,0.))).xy;
  streak=motion*vec2(1.,-1.);
  gl_PointSize=clamp(size*(mist?(.8+t):category<.5?1.1+.08*length(streak):1.),1.,175.);
  float back=pow(max(0.,dot(sun,normalize(p-cameraPosition))),6.);
  vec3 color=(ambient()*.83+warm()*(.38+back*1.03))*(.67+hash(info.xy)*.69);
  if(category>1.5)color=vec3(.23,.78,.86);
  float alpha=(1.-smoothstep(.43,1.,t))*smoothstep(0.,.07,t);
  color+=vec3(.022,.93,1.54)*luminescence*(.61+signalData.z*.48);
  color*=1.+signalData.z*.63;
  gl_PointSize*=1.+.31*signalData.z;
  tint=vec4(color,alpha*(mist?.019:.72)*min(1.,size)*(category<1.5?splashScale:1.));
 }`,`
 varying vec4 tint;
 varying float category;
 varying vec2 streak;
 void main(){
  vec2 p=gl_PointCoord-.5;
  if(category<.5){
    vec2 dir=normalize(streak+.00001);
    p=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x))*(1.54+.3*length(streak)));
  }
  float d=length(p);
  float strength=1.-smoothstep(.12,.5,d);
  if(category==1.)strength*=noise4(p*.35).g;
  if(category==2.)strength*=smoothstep(.16,.38,d);
  gl_FragColor=vec4(tint.rgb,tint.a*strength);
 }`,{transparent:true,depthWrite:false})
 let m=new T.Points(g,mat);m.frustumCulled=false;m.renderOrder=5;return m
}

