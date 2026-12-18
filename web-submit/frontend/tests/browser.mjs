// 使用构建产物和本机独立无痕浏览器，不访问外网或个人资料。
import {chromium} from 'playwright'
import {preview} from 'vite'
import {existsSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const live=process.env.TEST_URL
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4191,strictPort:true}})
const baseURL=live||'http://127.0.0.1:4191'
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>x&&existsSync(x))
const browser=await chromium.launch({executablePath,headless:true})
const ctx=await browser.newContext({baseURL,viewport:{width:1360,height:850}})
const p=await ctx.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(6500)
const click=label=>p.getByText(label,{exact:true}).first().click()
const see=label=>p.getByText(label,{exact:false}).first().waitFor({state:'visible'})
const snap=async name=>{mkdirSync('test-results',{recursive:true});await p.screenshot({path:'test-results/'+name+'.png',fullPage:true})}
try{
 await p.goto('/')
 await see('加入班级')
 await snap('home')
 if(!live)await ctx.setOffline(true)
 await p.locator('#code').fill('WebClass')
 await click('下一步')
 await p.locator('#name').fill('小林')
 await click('进入工作台')
 await p.waitForURL('**/submit')
 async function submit(n){
  await p.locator('textarea').fill('<h1>校园 '+n+'</h1>')
  await p.getByRole('button',{name:'提交作品'}).click()
  await see('第 '+n+' 次提交')
 }
 await submit(1)
 await click('教师端');await click('进入模拟教师端')
 await click('查看作品');await click('优秀')
 await p.getByPlaceholder('评语或退回原因').fill('标题清晰')
 await click('保存评分');await see('已批改')
 await click('查看作品');await p.getByPlaceholder('评语或退回原因').fill('请补充段落')
 await click('退回修改');await see('待修改')
 await click('退出教师端');await click('我的提交')
 await see('请补充段落');await click('修改作品')
 await submit(2);await see('待批改')
 assert.equal(await p.locator('article').count(),1)
 assert.deepEqual(errors,[])
 console.log('PASS',live?'LAN':'OFFLINE','join → submit → grade → return → resubmit, 1 row')
}catch(e){console.error(await p.locator('body').innerText(),errors);await snap('failure');throw e}
finally{await browser.close();server?.httpServer.close()}
