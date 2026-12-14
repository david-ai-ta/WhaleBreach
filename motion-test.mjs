import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {spine,styles,pose} from './src/whale.js'
import {track,routes,routePlan} from './src/navigation.js'
import {schedule,movement} from './src/score.js'
import {U,v} from './src/world.js'
const rate=50,n=120*rate,series=()=>new Float32Array(n)
const signals={fps:rate,duration:120,bpm:112,peaks:[],level:series(),envelope:series(),bass:series(),mid:series(),high:series()}
for(let t=1;t<118;t++){
 const i=t*rate
 signals.peaks.push({time:t,i,value:.82,score:t%20===6?1.2:.46})
 const band=['bass','mid','high'][Math.floor(t/20)%3]
 signals[band][i]=.94
}
const score=schedule(signals,17)
assert(new Set(score.actions.map(a=>a.style)).size>=3)
assert(new Set(score.gestures.map(a=>a.style)).size>=3)
console.log('Action plan',score.actions,'gestures',score.gestures.length)
let previous,largestStep=0,fastest=0
for(let i=0;i<120*60;i++){
 const time=i/60,m=movement(score,time)
 if(!m.blend)assert(v(0,1,0).applyQuaternion(m.q).y>.45)
 const tail=spine(time)
 U.signalData.value.set(1,1,1,1)
 assert.deepEqual(spine(time),tail)
 U.signalData.value.set(0,0,0,0)
 for(let i=1;i<tail.length;i++)assert(Math.abs(Math.hypot(tail[i].x-tail[i-1].x,tail[i].y-tail[i-1].y)-.5)<1e-6)
 if(previous){
  largestStep=Math.max(largestStep,previous.p.distanceTo(m.p))
  fastest=Math.max(fastest,previous.q.angleTo(m.q))
 }
 previous=m
}
console.log({largestStep,fastest})
assert(largestStep<.23&&fastest<.09)
for(let name of ['auto',...routes]){
 const route=routePlan(name)
 let min=20,max=0,last,step=0
 for(let i=0;i<3600;i++){
  const t=i/60,p=track(t,true,null,route)
  const dist=p.distanceTo(pose(5.05).p.setY(0))
  min=Math.min(min,dist);max=Math.max(max,dist)
  if(last)step=Math.max(step,last.distanceTo(p))
  last=p
 }
 if(name!=='circle')assert(max-min>1.3)
 assert(min>9.5&&max<19)
 assert(step<.21)
}
const switches=routePlan('oval')
const a=track(8,true,null,switches)
switches.select('spiral',8)
assert(a.distanceTo(track(8,true,null,switches))<1e-7)
if(!process.argv.includes('unit')){
 await mkdir('checks',{recursive:true})
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1056,height:660}})
  let errors=[]
  page.on('pageerror',e=>errors.push(e))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.locator('#progress').evaluate(el=>{el.value=5.05;el.dispatchEvent(new Event('input'))})
  for(let i=0;i<styles.length;i++){
   await page.click('#settings')
   await page.selectOption('#route',routes[i])
   await page.selectOption('#action',styles[i])
   await page.click('#close')
   await page.waitForTimeout(550)
   await page.screenshot({path:'checks/'+styles[i]+'.jpg',quality:92})
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
