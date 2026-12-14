import * as T from 'three'
import {rng,PI,sin,cos,clamp} from './world.js'

// Periodic wind-driven height fields. Take the real component of the complex
// spatial signal, equivalent to adding the conjugate counter-propagating modes.
const N=128, count=N*N, reverse=new Uint16Array(N)
const cs=new Float32Array(N),sn=new Float32Array(N)
for(let i=0;i<N;i++){
 for(let j=i,k=N;k>1;k>>=1,j>>=1)reverse[i]=(reverse[i]<<1)|(j&1)
 cs[i]=cos(2*PI*i/N); sn[i]=sin(2*PI*i/N)
}
function transform(re,im,stride,step){
 for(let line=0;line<N;line++){
  for(let half=1;half<N;half*=2){
   for(let j=0;j<half;j++){
    const k=j*N/(half*2),x=cs[k],y=sn[k]
    for(let a=line*step+j*stride,end=line*step+N*stride;a<end;a+=2*half*stride){
     let b=a+stride*half,u=re[b]*x-im[b]*y,w=re[b]*y+im[b]*x
     re[b]=re[a]-u;im[b]=im[a]-w;re[a]+=u;im[a]+=w
    }
   }
  }
 }
}
export function windBand(length,peak,rms,seed){
 const random=rng(seed),re=new Float32Array(count),im=new Float32Array(count)
 const modes=[],pixels=new Uint8Array(4*count)
 let energy=0
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=i>N/2?i-N:i,z=j>N/2?j-N:j
  const radius=Math.hypot(x,z),k=2*PI*radius/length
  if(radius<1||radius>52)continue
  const direction=(x*.77+z*.638)/radius
  const spread=.04+Math.max(0,direction)**4+.04*Math.min(0,direction)**2
  const power=spread*Math.exp(-1.21*(2*PI/(peak*k))**2)/k**4
  const a=Math.sqrt(-2*Math.log(1-random())*power)
  if(a<1e-7)continue
  energy+=a*a*.5
  modes.push({slot:reverse[i]+reverse[j]*N,omega:Math.sqrt(9.81*k),phase:random()*2*PI,a})
 }
 const gain=rms/Math.sqrt(energy)
 const tex=new T.DataTexture(pixels,N,N)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true
 let last=-Infinity
 function update(t){
  if(Math.abs(t-last)<1/45)return
  const retain=Math.exp(-Math.abs(t-last)*1.77)
  last=t;re.fill(0);im.fill(0)
  for(let m of modes){
   let a=m.phase-t*m.omega
   re[m.slot]=m.a*gain*cos(a);im[m.slot]=m.a*gain*sin(a)
  }
  transform(re,im,1,N);transform(re,im,N,1)
  const inv=N/length
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const i=x+y*N,idx=i*4
   const l=re[y*N+(x+127)%N],r=re[y*N+(x+1)%N],u=re[(i+count-N)%count],d=re[(i+N)%count]
   const squeeze=(4*re[i]-l-r-u-d)*inv
   pixels[idx]=Math.round(255*clamp(.5+re[i]/(8*rms)))
   pixels[idx+1]=Math.round(255*clamp(.5+.39*(r-l)*inv))
   pixels[idx+2]=Math.round(255*clamp(.5+.39*(d-u)*inv))
   pixels[idx+3]=Math.round(Math.max(retain*pixels[idx+3],255*clamp((squeeze-.235)*3.1)))
  }
  tex.needsUpdate=true
 }
 function height(x,z){
  const ix=(Math.round(x*N/length)%N+N)%N,iz=(Math.round(z*N/length)%N+N)%N
  return re[ix+iz*N]
 }
 return {tex,update,height}
}
