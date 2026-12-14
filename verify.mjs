import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
await mkdir('checks',{recursive:true})
let b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
 const page=await b.newPage({hasTouch:true,viewport:{width:1440,height:900}})
 let errors=[]
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
 page.on('pageerror',e=>{errors.push(e);console.log(e.message)})
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());console.log(e.text().slice(0,2500))})
 await page.goto(pathToFileURL(resolve('index.html')).href)
 const snap=async name=>{await page.waitForTimeout(950);await page.screenshot({path:'checks/'+name+'.jpg',quality:94})}
 const set=(name,x)=>page.locator('#'+name).evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input'))},x)
 await snap('hero')
 if(process.argv.includes('quick'))process.exitCode=errors.length?1:0
 else{
 await set('progress',0);await snap('start')
 await set('progress',2.95);await snap('transition')
 await set('progress',6.86);await snap('impact')
 await set('progress',4.3);await snap('rise')
 await page.click('#camera');await page.click('#options [data-icon=under]');await set('progress',2.6);await snap('under')
 await page.click('#camera');await page.click('#followBoat');await set('progress',5.05);await snap('aboard')
 await page.click('#camera');await page.click('#options button:first-child');await set('progress',5.25)
 await page.click('#settings');await page.click('#storm');await page.waitForTimeout(1900);await snap('storm')
 await page.click('#storm');await page.click('#close');await page.waitForTimeout(1950)
 await page.setViewportSize({width:390,height:844});await set('progress',5.05);await snap('mobile')
 await page.click('#breach');await page.waitForTimeout(320);await page.click('#play')
 await page.click('#slow')
 assert(+await page.locator('#progress').inputValue()>0)
 assert.equal(await page.locator('#speed').inputValue(),'0.25')
 await page.click('#slow')
 assert.equal(await page.locator('#speed').inputValue(),'1')
 await page.click('#reset')
 await page.waitForTimeout(250)
 await page.click('#play')
 await page.mouse.move(165,295)
 await page.mouse.down();await page.mouse.move(285,250,{steps:5});await page.mouse.up()
 assert.equal(await page.locator('#camera span').innerText(),'Free orbit')
 await page.mouse.wheel(0,230)
 await page.click('#settings');await set('sun',12);await set('wave',1.35)
 await page.click('#close')
 await page.click('#sound');await page.click('#sound')
 await page.click('#full')
 assert(await page.evaluate(()=>!!document.fullscreenElement))
 await page.click('#full')
 // Exercise native multi-touch pointer events in the mobile viewport.
 const session=await page.context().newCDPSession(page)
 const touch=(type,pts)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((x,i)=>({x,y:312,id:i+1}))})
 await page.waitForTimeout(700)
 const before=await page.locator('#view').screenshot()
 await touch('touchStart',[150,240]);await touch('touchMove',[115,275]);await touch('touchEnd',[])
 await page.waitForTimeout(500)
 assert(!before.equals(await page.locator('#view').screenshot()))
 await page.touchscreen.tap(185,278)
 await page.waitForTimeout(300)
 assert.equal(await page.locator('#play').getAttribute('title'),'Pause')
 console.log('Pinch and tap OK. External requests and runtime errors:',errors.length)
 console.log('Playback, orbit, speed, settings, sound and fullscreen OK')
 }
 if(errors.length)throw Error('Runtime errors')
}finally{await b.close()}
