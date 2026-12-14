import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {cruise} from './src/whale.js'
import {v} from './src/world.js'
import {track,routePlan} from './src/navigation.js'

const route=routePlan()
for(let i=0;i<1800;i++){
 const t=i/30,a=cruise(t),b=cruise(t+.01)
 const step=b.p.clone().sub(a.p)
 assert(step.length()>.017&&step.length()<.023)
 assert(step.normalize().dot(v(1,0,0).applyQuaternion(a.q))>.999)
 const ship=track(5.05+t*.65,true,u=>cruise((u-5.05)/.65).p,route)
 assert(ship.distanceTo(a.p.setY(0))>9)
}
await mkdir('checks',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1100,height:670}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto(pathToFileURL(resolve('index.html')).href)
 async function snap(name){
  await page.screenshot({path:'checks/'+name+'.jpg',quality:94})
 }
 await page.waitForTimeout(700)
 await snap('cruise')
 assert.equal(await page.inputValue('#progress'),'0')
 await page.click('#settings')
 await page.locator('#speed').evaluate(el=>{el.value=2;el.dispatchEvent(new Event('input'))})
 await page.click('#close')
 await page.evaluate(()=>new Promise(done=>{
  let seconds=0,previous
  function frame(time){
   if(previous)seconds+=Math.min(.08,(time-previous)/1000)*2
   previous=time
   if(seconds<4.8)requestAnimationFrame(frame)
   else done()
  }
  requestAnimationFrame(frame)
 }))
 await snap('swimming')
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(400)
 await snap('swimming-mobile')
 await page.click('#breach')
 await page.waitForTimeout(400)
 assert(+await page.inputValue('#progress')>0)
 assert.deepEqual(errors,[])
 console.log('Cruise, depth, boat separation, startup and breach OK')
}finally{await browser.close()}
