import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {analyse,plan} from './src/analysis.js'
import {movement,schedule} from './src/score.js'
import {rng} from './src/world.js'
import {pose} from './src/whale.js'
await mkdir('checks',{recursive:true})
const rate=32000
const pcm=new Float32Array(rate*23),rand=rng(17)
const quiet=analyse(pcm,rate)
assert.deepEqual(plan(quiet,12),[])
assert.equal(quiet.bpm,0)
// Non-musical noise bursts for onset, silence and transport tests, in memory only.
for(let i=0;i<pcm.length;i++){
 const t=i/rate
 pcm[i]=(rand()-.5)*(t>6&&t<8?1:t>2.2&&t<2.45?.34:t>11.75&&t<12?.46:0)
}
const data=analyse(pcm,rate),score=schedule(data,12)
assert.equal(score.markers.length,1)
assert.equal(data.bpm,0)
const peak=score.markers[0]
assert(Math.abs(peak-6)<.08)
assert(movement(score,peak).p.distanceTo(pose(5.05).p)<.001)
const bytes=Buffer.alloc(44+pcm.length*2)
bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16)
bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28)
bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40)
pcm.forEach((x,i)=>bytes.writeInt16LE(Math.round(x*32767),44+i*2))
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
 const page=await b.newPage({viewport:{width:1344,height:800}})
 // Observe samples on the real audio graph before the muted test browser's output.
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(target,...args){
   if(this instanceof GainNode&&target===this.context.destination){
    const probe=this.context.createAnalyser()
    probe.fftSize=4096
    connect.call(this,probe)
    window.measure=()=>{
     const samples=new Float32Array(probe.fftSize)
     probe.getFloatTimeDomainData(samples)
     return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)
    }
   }
   return connect.call(this,target,...args)
  }
 })
 let errors=[]
 page.on('pageerror',e=>{errors.push(e);console.log(e.message)})
 page.on('console',e=>{if(e.type()==='error'||e.type()==='warning'){console.log(e.text().slice(0,1300));if(e.type()==='error')errors.push(e.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const set=(id,x)=>page.locator('#'+id).evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input'))},x)
 const snap=async name=>{await page.waitForTimeout(720);await page.screenshot({path:'checks/'+name+'.jpg',quality:93})}
 await page.goto(pathToFileURL(resolve('index.html')).href)
 await page.setInputFiles('#file',{name:'Transient test.wav',mimeType:'audio/wav',buffer:bytes})
 await page.waitForSelector('body.music',{state:'attached',timeout:13000})
 await page.waitForTimeout(400)
 if(await page.getAttribute('#play','title')==='Play')await page.click('#play')
 await set('progress',6.05)
 await page.waitForFunction(()=>window.measure?.()>.05,null,{timeout:4000})
 await page.click('#play')
 const paused=await page.inputValue('#progress')
 await page.waitForTimeout(250)
 assert.equal(await page.inputValue('#progress'),paused)
 assert(await page.evaluate(()=>window.measure()<.001))
 await set('progress',6.1)
 await page.click('#slow')
 await page.click('#play')
 await page.waitForFunction(()=>window.measure()>.05)
 await page.click('#musicMute')
 await page.waitForFunction(()=>window.measure()<.001)
 assert.equal(await page.inputValue('#volume'),'0')
 await page.click('#musicMute')
 await page.waitForFunction(()=>window.measure()>.05)
 assert.equal(await page.inputValue('#volume'),'80')
 assert(+await page.inputValue('#progress')<7.9)
 await page.click('#slow')
 await page.click('#play')
 assert(+await page.inputValue('#progress')>0)
 assert.equal(await page.getAttribute('#progress','max'),'23')
 await set('progress',peak)
 await page.click('#settings');await page.selectOption('#theme','glow');await page.click('#close')
 await page.waitForTimeout(2800)
 await snap('glow')
 await page.click('#settings');await page.selectOption('#theme','deep');await page.click('#close')
 await set('progress',1.57);await snap('jellies')
 await page.setViewportSize({width:390,height:844})
 await page.click('#settings');await page.selectOption('#theme','auto');await page.click('#close')
 await set('progress',peak);await snap('audio-mobile')
 await page.keyboard.press('h');assert(await page.isHidden('footer'))
 await page.keyboard.press('Escape')
 await page.setInputFiles('#file',{name:'Replacement.wav',mimeType:'audio/wav',buffer:bytes})
 await page.waitForFunction(()=>document.querySelector('#filename').textContent==='Replacement')
 await set('progress',22.88)
 await page.waitForFunction(()=>document.querySelector('#play').title==='Play')
 assert.equal(await page.inputValue('#progress'),'23')
 await page.click('#play')
 await set('progress',6.05)
 await page.waitForFunction(()=>window.measure()>.05)
 await page.click('#eject');assert.equal(await page.getAttribute('#progress','max'),'14')
 await page.waitForFunction(()=>window.measure()<.001)
 assert.equal(await page.inputValue('#progress'),'0')
 const afterExit=await page.locator('#view').screenshot()
 await page.waitForTimeout(600)
 assert(!afterExit.equals(await page.locator('#view').screenshot()))
 await page.setInputFiles('#file',{name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.alloc(38)})
 await page.waitForTimeout(500)
 assert(!await page.isVisible('#track'))
 assert.equal(errors.length,0)
 console.log('Transient detection, cue, local import, transport, themes, mobile, exit and invalid file OK')
}finally{await b.close()}
