import * as T from 'three'
import {shader,v,PI} from './world.js'

// Local +X is toward the stem, Y is height above the design waterline.
// Collect the fixed fittings into one mesh, with separate channels for lit glass and lamps.
export function buildLaunch(){
 const P=[],N=[],C=[],K=[]
 const steel=0x849394,iron=0x24323a,paint=0xba401c,trim=0xe35b20,deck=0x495960,
       navy=0x152736,rubber=0x0c151c,white=0xe4dfca
 function add(g,c,k=0){
  const pos=g.attributes.position,nor=g.attributes.normal,rgb=new T.Color(c)
  for(let i=0;i<(g.index?.count??pos.count);i++){
   const j=g.index?g.index.getX(i):i
   P.push(pos.getX(j),pos.getY(j),pos.getZ(j))
   N.push(nor.getX(j),nor.getY(j),nor.getZ(j))
   C.push(rgb.r,rgb.g,rgb.b);K.push(k)
  }
  g.dispose()
 }
 function box(x,y,z,l,h,w,c,k=0,rz=0){
  add(new T.BoxGeometry(l,h,w).rotateZ(rz).translate(x,y,z),c,k)
 }
 function rod(a,b,r,c,k=0,top=r){
  const p=v(...a),q=v(...b),delta=q.clone().sub(p)
  const g=new T.CylinderGeometry(top,r,delta.length(),10)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),delta.normalize()))
  add(g.translate(...p.lerp(q,.5)),c,k)
 }
 function bulb(x,y,z,r,c){add(new T.SphereGeometry(r,12,8).translate(x,y,z),c,2)}
 function strip(rows,c){
  const values=[]
  for(let i=1;i<rows.length;i++){
   let [a,b]=rows[i-1],[d,e]=rows[i]
   values.push(...a,...b,...d,...d,...b,...e)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(values,3));g.computeVertexNormals()
  add(g,c)
 }
 // Variable deadrise, flared bow, swept sheer, and a broad working transom.
 const stations=[[-3.45,.94,.76],[-3.18,1.12,.78],[-2.6,1.21,.79],[-1.5,1.26,.81],[0,1.27,.84],[1,1.23,.91],[1.8,1.09,1.01],[2.55,.81,1.15],[3.15,.46,1.3],[3.69,.025,1.45]]
 const rings=[[-.81,.03,0],[-.36,.76,0],[.02,.91,0],[.125,.939,0],[.66,.996,1],[.73,1.02,1],[.81,1.02,1],[.855,1,1]]
 function edge([x,w,h],i,s){
  const [y,b,f]=rings[i]
  return [x-Math.max(0,x-1.8)*(1-f)*(.27-y*.17),y+(h-.81)*f,s*w*b]
 }
 strip(stations.map(a=>[edge(a,7,-1),edge(a,7,1)]),deck)
 for(let i=1;i<rings.length;i++){
  const c=[0,0x65291c,0x933420,trim,navy,white,rubber,iron][i]
  for(let s of [-1,1])strip(stations.map(a=>[edge(a,i-1,s),edge(a,i,s)]),c)
  for(let a of [stations[0],stations.at(-1)])strip([i-1,i].map(j=>[edge(a,j,-1),edge(a,j,1)]),c)
 }
 // Wheelhouse and slanted windscreen
 box(.17,1.34,0,3.38,1.13,1.91,paint)
 box(.14,2.21,0,3.18,.88,1.86,trim)
 box(.18,2.7,0,3.67,.14,2.22,iron)
 box(.18,2.805,0,3.72,.102,2.25,paint)
 box(.24,2.87,0,3.45,.045,2.02,trim)
 box(1.27,2.915,0,.84,.075,.97,iron)
 box(1.27,2.963,0,.74,.024,.88,deck)
 for(let i=0;i<6;i++)box(1.01+i*.106,2.982,0,.031,.018,.79,steel)
 box(-.88,2.924,0,.79,.09,.81,steel)
 box(-.88,2.994,0,.68,.07,.73,iron)
 box(.56,1.03,0,3.89,.23,2,trim)
 for(const s of [-1,1]){
  for(const x of [-1.03,-.27,.49,1.25]){
   box(x,2.2,.944*s,.705,.794,.062,rubber)
   box(x,2.2,.979*s,.616,.678,.023,0xffab51,1)
   box(x,2.49,.994*s,.616,.051,.025,steel)
   box(x-.14,2.213,.997*s,.018,.673,.019,iron)
  }
  for(const x of [-1.32,-.72,-.12,.48,1.08,1.68]){
   box(x,1.37,.965*s,.022,.66,.023,trim)
  }
  for(let x of [-1.38,1.94])rod([x,.98,s*1.04],[x,2.66,s*1.04],.032,steel)
  rod([-1.47,1.73,s*.999],[1.83,1.73,s*.999],.03,iron)
  // Segmented guardrails hug the outline of the hull.
  const rail=stations.map(([x,w,h])=>[x,h+.52,w*s*.952])
  for(let i=0;i<rail.length;i++){
   const [x,y,z]=rail[i]
   rod([x,y-.51,z],[x,y,z],.022,steel)
   if(i)rod(rail[i-1],rail[i],.026,steel)
  }
  for(let x of [-2.69,-1.67,.72,1.79]){
   const z=(x===1.79?1.17:1.335)*s
   rod([x,.94,z],[x,.62,z],.014,white)
   add(new T.TorusGeometry(.184,.069,8,24).translate(x,.49,z),rubber)
  }
  // Life ring with four reflective bands.
  add(new T.TorusGeometry(.254,.065,9,36).translate(-1.03,1.36,1.074*s),0xff581d)
  for(let j=0;j<4;j++){
   add(new T.TorusGeometry(.254,.069,8,6,.28).rotateZ(j*PI*.5).translate(-1.03,1.36,1.074*s),white)
  }
  for(let end of [-1,1]){
   const x=end>0?1.805:-1.476,z=s*.44
   box(x,2.21,z,.11,.795,.826,iron,0,end>0?-.125:0)
   box(x+.066*end,2.21,z,.038,.665,.732,0xffc56d,1,end>0?-.125:0)
  }
  box(-1.58,2.63,s*.86,.16,.116,.19,rubber)
  bulb(-1.68,2.61,s*.86,.073,0xffd87d)
  box(.93,2.94,1.02*s,.3,.15,.2,iron)
  bulb(.95,3.04,1.03*s,.085,s>0?0x16ffd2:0xff2315)
  rod([-3.4,.84,s*.85],[-3.4,1.37,s*.85],.035,steel)
  rod([-1.31,2.933,.91*s],[1.76,2.933,.91*s],.019,steel)
  for(let x of [-1.25,.34,1.71])rod([x,2.82,.91*s],[x,2.933,.91*s],.019,steel)
  rod([-.15,4.4,0],[-1.44,2.87,s*.93],.012,iron)
  rod([-.15,4.56,0],[1.64,2.87,s*.87],.01,steel)
  rod([-.86,2.91,s*.7],[-1.17,4.35,s*.7],.019,iron,0,.008)
  rod([-.57,2.86,s*.5],[-.19,3.95,0],.036,steel)
 }
 // Working deck, bollards, aft ladder and antenna cluster.
 box(-1.576,1.59,0,.09,1.46,.76,iron)
 box(-1.632,1.59,0,.042,1.37,.68,paint)
 box(-1.665,1.973,0,.036,.49,.48,0xffb554,1)
 for(let z of [-.87,-.53])rod([-1.78,.91,z],[-1.78,2.88,z],.027,steel)
 for(let i=0;i<8;i++)rod([-1.78,1.04+.246*i,-.87],[-1.78,1.04+.246*i,-.53],.022,steel)
 for(let z of [-.63,.63]){
  box(-2.76,.998,z,.64,.38,.51,iron)
  box(-2.76,1.2,z,.67,.06,.55,steel)
  rod([-3.31,.84,z],[-3.31,1.1,z],.065,iron)
 }
 for(let y of [1.09,1.36])rod([-3.41,y,-.9],[-3.41,y,.9],.028,steel)
 box(2.69,1.18,0,.75,.17,.54,iron)
 rod([2.61,1.24,0],[2.61,1.44,0],.116,steel)
 rod([-.15,2.85,0],[-.15,5.03,0],.073,iron,0,.038)
 for(let y of [3.53,4.24])rod([-.15,y,-.7],[-.15,y,.7],.037,steel)
 box(-.15,4.34,0,.17,.105,1.29,white)
 bulb(-.15,5.025,0,.073,0xffebb6)
 bulb(-.15,4.35,-.69,.058,0xff1b12)
 rod([.12,2.85,0],[.12,3.3,0],.063,iron)
 rod([-.08,3.34,0],[.36,3.34,0],.161,iron)
 rod([.36,3.34,0],[.38,3.34,0],.144,0xffebc4,2)
 bulb(-.241,3.53,0,.099,0xffe1a4)

 const g=new T.BufferGeometry()
 for(let [name,data,n] of [['position',P,3],['normal',N,3],['paint',C,3],['kind',K,1]])
  g.setAttribute(name,new T.Float32BufferAttribute(data,n))
 return new T.Mesh(g,shader(`
 attribute vec3 paint;
 attribute float kind;
 varying vec3 surface,local,world,norm;
 varying float materialKind;
 void main(){
  surface=paint;local=position;materialKind=kind;
  norm=mat3(modelMatrix)*normal;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,`
 varying vec3 surface,local,world,norm;
 varying float materialKind;
 void main(){
  vec3 eye=normalize(cameraPosition-world),n=normalize(norm);
  if(dot(eye,n)<0.)n=-n;
  vec3 ray=reflect(-eye,n);
  float edge=pow(1.-max(0.,dot(n,eye)),4.);
  vec4 grain=noise4(local.xy*.75+local.zy*.61);
  float coat=.5+.4*grain.r-.09*grain.b;
  float eave=1.-.47*exp(-sq((local.y-2.58)*4.));
  float wash=exp(-distance(local,vec3(-1.8,2.5,0.))*.97);
  vec3 key=ambient()*(.61+.37*n.y)+warm()*(.29+1.4*max(0.,dot(n,sun)));
  key+=vec3(1.,.48,.146)*(.18+wash*1.38);
  float grime=.49+.51*smoothstep(.82,1.5,local.y+.3*grain.g);
  vec3 c=surface*coat*key*eave*grime;
  c+=ambient()*.063*grain.g*max(.0,n.y);
  c+=ambient()*(.035+.19*edge)*smoothstep(-.17,.45,ray.y);
  c+=warm()*ggx(n,eye,.33,.055)*.52;
  if(materialKind>.5){
   float stripe=.32+.68*smoothstep(.04,.48,fract(1.2+local.x*.82+local.z*.32));
   vec2 interior=local.xy+vec2(local.z,.0)-vec2(eye.z+eye.x,eye.y)*.37;
   float mullion=smoothstep(.021,.062,abs(fract(interior.x*1.82)-.5));
   float shade=smoothstep(1.71,2.39,interior.y-.17*grain.r+.12);
   float lamp=.17+.61*stripe*(.18+.82*shade)*(.54+.46*mullion);
   c=surface*lamp*(.79+.29*grain.g);
   float gloss=pow(max(0.,dot(ray,sun)),34.);
   c=mix(c,ambient()*(.27+.21*ray.y)+gloss*warm(),.11+.66*edge);
  }
  if(materialKind>1.5)c=surface*7.;
  if(sub<.5){
   vec3 haze=mix(vec3(.38,.36,.32),vec3(.058,.104,.17),storm);
   c=mix(c,haze,(1.-exp(-distance(world,cameraPosition)*.0027))*.69);
  }
  if(sub>.5)c=mix(c*vec3(.21,.66,.72),abyss(-eye),1.-exp(-.072*distance(cameraPosition,world)));
  gl_FragColor=vec4(c,1.);
 }`,{side:T.DoubleSide}))
}
