// Run on a disposable test server only. GitHub Actions installs Playwright.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
try {
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.name))
 await page.goto('http://localhost:7860/')
 const get=id=>page.locator('#'+id)
 const waitText=(id,text)=>get(id).getByText(text,{exact:false}).first().waitFor({timeout:8000})
 await waitText('list','Wakefit')
 await get('scenario').selectOption({index:0})
 await get('create').click()
 await waitText('title','Wakefit')
 const chat=async text=>{await get('msg').fill(text);await get('send').click();await page.waitForFunction(()=>document.querySelector('#msg').value==='')}
 await chat('Can I pay online?')
 await waitText('chat','Confirm?')
 await chat('yes')
 await waitText('timeline','TMS acknowledged')
 assert.equal(await get('send').isDisabled(),true)
 await get('scenario').selectOption({index:1})
 await get('create').click()
 await waitText('title','boAt')
 await get('take').click()
 await waitText('timeline','Desk took over')
 await get('human').getByRole('button').click()
 await waitText('chat','checking with the courier')
 await chat('STOP')
 await waitText('timeline','opt-out')
 assert.equal(await get('send').isDisabled(),true)
 await get('status').selectOption({label:'opted_out'})
 await waitText('list','boAt')
 await page.setViewportSize({width:390,height:844})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('Desktop chat, takeover, STOP, filters and mobile width passed')
}finally{await browser.close()}
