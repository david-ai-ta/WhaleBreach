// Runs in a local worker. No media data leaves this page.
export function analyse(pcm,rate){
 const fps=50,N=2048,hop=rate/fps,count=Math.ceil(pcm.length/hop)
 const rev=new Uint16Array(N),cos=new Float32Array(N),sin=new Float32Array(N)
 const re=new Float32Array(N),im=new Float32Array(N),prev=new Float32Array(N/2)
 for(let i=0;i<N;i++){
  for(let j=i,k=N;k>1;k>>=1,j>>=1)rev[i]=rev[i]*2+(j&1)
  cos[i]=Math.cos(i*2*Math.PI/N);sin[i]=Math.sin(i*2*Math.PI/N)
 }
 const series=()=>new Float32Array(count)
 const bass=series(),mid=series(),high=series(),flux=series(),level=series(),envelope=series(),wave=series()
 for(let i=0;i<count;i++){
  const start=Math.round(i*hop)
  let sum=0,peak=0
  for(let j=0;j<N;j++){
   const x=pcm[start+j-N/2]||0
   re[rev[j]]=x*(.5-.5*cos[j]);im[j]=0
   if(j>=N/2&&j<N/2+hop){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
  }
  wave[i]=peak;level[i]=Math.sqrt(sum/hop)
  for(let span=1;span<N;span*=2){
   const step=N/(span*2)
   for(let k=0;k<N;k+=span*2){
    for(let a=k,b=k+span,j=0;a<k+span;a++,b++,j+=step){
     const u=cos[j]*re[b]+sin[j]*im[b],v=cos[j]*im[b]-sin[j]*re[b]
     re[b]=re[a]-u;im[b]=im[a]-v;re[a]+=u;im[a]+=v
    }
   }
  }
  let lo=0,mi=0,hi=0,novel=0
  for(let j=1;j<N/2;j++){
   const hz=j*rate/N
   if(hz>16000)break
   const x=re[j]**2+im[j]**2
   if(hz<160)lo+=x
   else if(hz<2000)mi+=x
   else hi+=x
   const mag=Math.log1p(Math.sqrt(x))
   novel+=Math.max(0,mag-prev[j])*(hz<160?5:hz<2000?1:.45)
   prev[j]=mag
  }
  bass[i]=Math.sqrt(lo);mid[i]=Math.sqrt(mi);high[i]=Math.sqrt(hi);flux[i]=novel
 }
 function normalize(a,min){
  const sorted=a.slice().sort(),scale=Math.max(min,sorted[Math.floor(count*.975)],.16*sorted[count-1])
  for(let i=0;i<count;i++)a[i]=Math.min(1.2,a[i]/scale)
 }
 normalize(bass,.04);normalize(mid,.04);normalize(high,.04);normalize(level,.0005);normalize(flux,.02)
 function average(a){
  const totals=new Float64Array(count+1)
  for(let i=0;i<count;i++)totals[i+1]=totals[i]+a[i]
  return (l,h)=>{l=Math.max(0,l);h=Math.max(l,Math.min(count,h));return (totals[h]-totals[l])/Math.max(1,h-l)}
 }
 const avg=average(level),base=average(flux)
 const peaks=[],onsets=series()
 for(let i=0;i<count;i++){
  envelope[i]=avg(i-75,i+45)
  if(i<1||i+1>=count||flux[i]<flux[i-1]||flux[i]<=flux[i+1])continue
  const strength=flux[i]-.96*base(i-15,i+16)
  if(strength<.115||avg(i-1,i+5)<.025)continue
  const hit={i,time:i/fps,value:Math.min(1,.86*strength+.27*bass[i]+.17*level[i])}
  if(peaks.length&&i-peaks.at(-1).i<9){
   if(peaks.at(-1).value>=hit.value)continue
   peaks.pop()
  }
  peaks.push(hit)
 }
 for(const hit of peaks)onsets[hit.i]=hit.value
 // Periodicity estimate uses onset autocorrelation, not the loudness of sustained notes.
 let best=0,lag=0
 for(let d=17;d<=47;d++){
  let corr=0
  for(const p of peaks){
   const i=p.i+d
   corr+=p.value*((onsets[i]||0)+.6*((onsets[i-1]||0)+(onsets[i+1]||0))+.33*(onsets[i+d]||0))
  }
  corr*=1-.14*Math.abs(d-25)/22
  if(corr>best){lag=d;best=corr}
 }
 const span=peaks.length>0?peaks.at(-1).time-peaks[0].time:0
 let matches=0
 if(lag)for(const peak of peaks){
  const i=peak.i+lag
  if(onsets[i-1]||onsets[i]||onsets[i+1])matches++
 }
 const bpm=matches>=Math.max(6,.25*peaks.length)&&span>=5&&best>peaks.length*.093?Math.round(60*fps/lag):0
 for(let p of peaks){
  const i=p.i,before=avg(i-151,i-12),after=avg(i,i+86)
  p.score=.26*p.value+.27*after+.16*bass[i]+.16*avg(i-7,i+7)+.75*Math.max(0,after-before)
 }
 return {fps,bass,mid,high,level,envelope,wave,peaks,bpm,duration:pcm.length/rate}
}
export function plan(data,gap){
 const {fps,duration,peaks,level}=data
 const events=[]
 let ranked=peaks.filter(p=>p.time>=Math.min(4,duration*.42)&&p.time<=duration-Math.min(2,duration*.23)).sort((a,b)=>b.score-a.score)
 // An ambient recording can have a swell with no abrupt transient.
 if(!ranked.length&&duration>2){
  let index=-1
  for(let i=Math.floor(duration*.38*fps);i<duration*.8*fps;i++)
   if(level[i]>.18&&(index<0||level[i]>level[index]))index=i
  if(index>=0)events.push(index/fps)
 }
 for(const p of ranked){
  if(p.score<ranked[0].score*.53)break
  if(events.every(time=>Math.abs(time-p.time)>=gap))events.push(p.time)
 }
 return events.sort((a,b)=>a-b)
}
export function prior(items,time){
 let a=0,b=items.length
 while(a<b){const m=(a+b)>>1;if(items[m].time<=time)a=m+1;else b=m}
 return a-1
}
