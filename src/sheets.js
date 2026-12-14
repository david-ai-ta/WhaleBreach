import * as T from 'three'
import {shader} from './world.js'
// Local ejecta curtains. Each radial strip loses density as it stretches,
// then breaks up into the spray field.
export function curtains(){
 const g=new T.PlaneGeometry(1,1,340,44)
 const mesh=new T.InstancedMesh(g,shader(`
 varying vec2 st;
 varying vec3 wp;
 varying float alive;
 void main(){
   float index=float(gl_InstanceID);
   float landing=step(2.,index);
   float seed=index*13.518;
   float a=uv.x*6.2831853;
   vec2 radial=vec2(cos(a),sin(a));
   float y=uv.y;
   vec4 h=noise4(radial*.235+seed);
   float age=phase-mix(3.57+index*.42,5.86+(index-2.)*.19,landing)-.16*h.r;
   float t=max(0.,age);
   float p=smoothstep(0.,.21,age)*(1.-smoothstep(.49,1.64,age));
   float reach=mix(3.18,5.31,landing)*(.36+h.g);
   float velocity=mix(8.74,11.36,landing)*(.33+.54*h.r+.54*h.g)*sqrt(splashScale);
   float tip=max(0.,t*(velocity-4.905*t));
   float lift=(tip*mix(.63,.62,landing)+.41*p)*y;
   vec4 rip=noise4(vec2(uv.x*3.,y*.7-t*.26)+seed);
   lift+=y*(rip.g-.5)*1.38;
   float r=1.04+.5*h.r+t*(.75+reach*(.32+.68*y*y));
   vec2 origin=mix(vec2(1.05,.05),vec2(-4.7+(index-2.)*2.26,.72),landing);
   vec2 xy=origin+radial*(r+.64*(rip.r-.5))+.43*y*(rip.gb-.5);
   wp=vec3(xy.x,lift-.25+(.26+.14*y)*sin(11.*a+3.*t),xy.y);
   st=vec2(uv.x*3.3,y*.41-t*.25)+seed;
   alive=p*splashScale*smoothstep(.0,.94,tip)*(.88-y*.71);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,`
 varying vec2 st;
 varying vec3 wp;
 varying float alive;
 void main(){
  vec4 textureA=noise4(st);
  vec4 textureB=noise4(st*2.7+textureA.g*.09);
  float q=textureA.g*.55+textureB.g*.27+.29*textureA.b;
  float a=smoothstep(.51,.72,q+.21*alive)*alive*smoothstep(.084,.38,alive);
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
  float back=pow(max(0.,dot(normalize(wp-cameraPosition),sun)),5.);
  vec3 c=ambient()*(.35+q*.73)+warm()*(.21+.7*back+.28*abs(dot(n,sun)));
  gl_FragColor=vec4(c,a*.63);
 }`,{side:T.DoubleSide,depthWrite:false,transparent:true}),5)
 mesh.material.forceSinglePass=true
 mesh.frustumCulled=false;mesh.renderOrder=4;return mesh
}
