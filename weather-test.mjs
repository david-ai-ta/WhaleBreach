import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
await mkdir('checks',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1500,height:855}})
 let errors=[]
 page.on('pageerror',e=>{errors.push(e);console.log(e.message)})
 page.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log(e.text().slice(0,1700))}})
 const snap=async name=>page.screenshot({path:'checks/'+name+'.jpg',quality:96})
 const set=(name,x)=>page.locator('#'+name).evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input'))},x)
 await page.goto(pathToFileURL(resolve('index.html')).href)
 await page.waitForTimeout(710)
 if(errors.length)throw Error('startup failure')
 await set('progress',5.05)
 await page.click('#weather')
 await page.waitForTimeout(2600)
 await snap('squall')
 await page.click('#settings')
 await snap('controls')
 await page.click('#strike')
 await snap('discharge')
 await page.waitForTimeout(175)
 await snap('discharge2')
 if(!process.argv.includes('quick')){
 await page.click('#settings')
 await page.click('#lightning')
 assert(await page.isHidden('#strike'))
 await set('rain',0);await set('power',.6)
 await page.click('#close');await page.waitForTimeout(1200)
 await snap('overcast')
 await page.setViewportSize({width:390,height:844})
 await page.click('#settings')
 await set('rain',1);await set('power',1)
 await page.click('#lightning');await set('interval',4)
 await page.waitForTimeout(1250)
 await snap('phone-settings')
 await page.click('#strike');await snap('phone-storm')
 await page.click('#weather')
 assert.equal(await page.locator('#storm').getAttribute('aria-checked'),'false')
 await page.waitForTimeout(2100)
 await snap('clear')
 }
 assert.equal(errors.length,0)
 console.log('Weather checks passed')
}finally{await browser.close()}
