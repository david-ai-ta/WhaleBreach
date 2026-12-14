import * as T from 'three'
import {quad,U} from './world.js'
export function pipeline(renderer){
 let hdr=renderer.extensions.has('EXT_color_buffer_float')
 const surface=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const whale=new T.WebGLRenderTarget(1,1)
 const blur=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:surface.texture.type})
 U.animal.value=whale.texture;U.sceneMap.value=surface.texture;U.depthMap.value=surface.depthTexture
 U.glow={value:blur.texture};U.solarUV={value:new T.Vector3()}
 const bright=quad(`
 varying vec2 uv0;uniform sampler2D sceneMap;
 void main(){
  vec3 sum=vec3(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec3 c=texture2D(sceneMap,uv0+vec2(float(i),float(j))*1.54/screen).rgb;
   sum+=min(c,vec3(6.))*smoothstep(.55,1.38,max(c.r,max(c.g,c.b)));
  }
  gl_FragColor=vec4(sum/9.,1.);
 }`)
 const finish=quad(`
 varying vec2 uv0;
 uniform sampler2D sceneMap,depthMap,glow;
 uniform float focus;
 uniform vec3 solarUV;
 vec3 film(vec3 c){
  vec3 f=(c*(2.51*c+.038))/(c*(2.43*c+.59)+.143);
  return pow(clamp(f,0.,1.),vec3(.4545));
 }
 vec3 bead(vec2 uv,float size){
  vec2 p=uv*size;
  vec2 cell=floor(p);
  float seed=hash(cell);
  float cycle=weatherTime*(.16+.11*seed)+seed*21.;
  float age=fract(cycle);
  float choice=hash(cell+floor(cycle)*.13);
  vec2 center=vec2(.21+.58*seed,.71-.33*smoothstep(.26,.95,age));
  vec2 offset=(fract(p)-center)/vec2(1.,1.+age*.64);
  float r=length(offset)/(.034+.069*hash(cell.yx+1.54));
  float fill=smoothstep(.0,.075,age)*(1.-smoothstep(.5,1.,age))*smoothstep(.93-.22*rainStrength,1.,choice);
  return vec3(offset*(1.-smoothstep(.49,1.,r))*fill,exp(-sq((r-.76)*5.))*fill*(.12+.68*smoothstep(-.033,.051,offset.y)));
 }
 void main(){
  vec2 uv=uv0;
  vec3 wet=vec3(0.);
  if(rainStrength>.001&&sub<.5){
   vec2 p=uv*vec2(screen.x/screen.y,1.);
   wet=(bead(p,7.1)+bead(p+3.8,16.8)*.47)*rainStrength;
   wet*=smoothstep(.08,.52,length(uv-.5));
   uv-=wet.xy*.28;
  }
  vec2 dx=1./screen;
  float z=texture2D(depthMap,uv).r;
  float dist=.08/(1.-z*(1.-.08/1250.));
  // Edge-aware contact occlusion in the depth buffer.
  float occlusion=0.;
  for(int k=0;k<6;k++){
   float angle=float(k)*2.4;
   vec2 tap=uv+dx*vec2(cos(angle),sin(angle))*(4.+float(k)*1.6);
   float zz=texture2D(depthMap,tap).r;
   float diff=dist-.08/(1.-zz*(1.-.08/1250.));
   occlusion+=smoothstep(.05,.46,diff)*(1.-smoothstep(.6,2.1,diff));
  }
  float radius=clamp(.36+abs(1.-focus/max(dist,.01))*.36,.38,2.9);
  vec2 b=dx*radius;
  vec3 c=texture2D(sceneMap,uv).rgb*.44;
  c+=.14*(texture2D(sceneMap,uv+b).rgb+texture2D(sceneMap,uv-b).rgb+texture2D(sceneMap,uv+b*vec2(1,-1)).rgb+texture2D(sceneMap,uv-b*vec2(1,-1)).rgb);
  vec3 bloom=vec3(0.);
  vec2 delta=(solarUV.xy-uv);
  vec3 rays=vec3(0.);
  float seed=hash(gl_FragCoord.xy);
  for(int i=0;i<12;i++){
    float f=float(i)+seed;
    vec2 dir=vec2(cos(f*2.4),sin(f*2.4));
    bloom+=texture2D(glow,uv+dir*dx*(4.+f*f*.46)).rgb;
    if(solarUV.z<1.)rays+=texture2D(glow,uv+delta*f*.061).rgb;
  }
  c*=1.-occlusion*.048;
  c+=bloom*.009+rays*.0042;
  if(sub>.5){
   float u=(uv.x-.73)/(1.64-uv.y);
   float shafts=texture2D(tex,vec2(u*.39-clock*.004,.31)).g;
   c+=vec3(.038,.204,.212)*pow(shafts,2.)*uv.y;
   vec2 p=uv*vec2(screen.x/screen.y,1.)+vec2(.003,-.017)*clock;
   c+=vec3(.46,.89,1.)*smoothstep(.919,.99,texture2D(tex,p*.66).a)*.24;
  }
  c+=vec3(.043,.068,.084)*wet.z*(1.+flash);
  c*=1.-.23*dot(uv-.5,uv-.5);
  c*=mix(vec3(1.06,.991,.942),vec3(1.),max(sub,storm));
  gl_FragColor=vec4(film(c*.92)+(seed-.5)*.013,1.);
 }`)
 bright.frustumCulled=finish.frustumCulled=false
 const flat=new T.Camera()
 return {
 resize(w,h){
  renderer.setSize(w,h,false);surface.setSize(w,h)
  whale.setSize(w,h);blur.setSize(Math.ceil(w/4),Math.ceil(h/4));U.screen.value.set(w,h)
 },
 draw(scene,camera,animal){
  camera.updateMatrixWorld()
  U.solarUV.value.copy(U.sun.value).multiplyScalar(500).add(camera.position).project(camera)
  U.solarUV.value.x=U.solarUV.value.x*.5+.5;U.solarUV.value.y=U.solarUV.value.y*.5+.5
  renderer.setRenderTarget(whale);renderer.setClearColor(0,0);renderer.render(animal,camera)
  renderer.setRenderTarget(surface);renderer.render(scene,camera)
  renderer.setRenderTarget(blur);renderer.render(bright,flat)
  renderer.setRenderTarget(null);renderer.render(finish,flat)
 }}
}
