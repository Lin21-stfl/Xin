// 使用构建产物和本机独立无痕浏览器，不访问外网或个人资料。
import { creationTest } from './creation.mjs'
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const baseURL = process.env.TEST_URL
if (!baseURL || !process.env.TEST_INVITE) throw Error('请从 tests/lan.py 启动真实服务与浏览器测试。')
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((x) => x && existsSync(x))
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-proxy-server'] })
const ctx = await browser.newContext({ baseURL, viewport: { width: 1360, height: 850 } })
const p = await ctx.newPage()
const errors = []
p.on('request', (req) => {
  if (req.url().includes('external.invalid')) errors.push('预览尝试外连')
})
p.on('response', async (r) => {
  if (r.status() >= 400 && r.url().endsWith('/api/submit'))
    console.error('submit', r.status(), await r.text())
})
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(6500)
const click = (label) => p.getByText(label, { exact: true }).first().click()
const see = (label) => p.getByText(label, { exact: false }).first().waitFor({ state: 'visible' })
const snap = async (name) => {
  mkdirSync('test-results', { recursive: true })
  await p.screenshot({ path: 'test-results/' + name + '.png', fullPage: true })
}
try {
  await p.goto('/')
  await see('加入班级')
  await snap('home')
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('mobile-home')
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.setViewportSize({ width: 1360, height: 850 })
  // 使用本项目原创校园图模拟学生的相对路径图片，截图也能直观看出是否还原。
  const picture = await p.locator('.cover img').evaluate(async (img) => {
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 660
    c.height = 275
    c.getContext('2d').drawImage(img, 0, 0, 660, 275)
    return c.toDataURL('image/png').split(',')[1]
  })
  await click('先试做一个网页')
  const frame = p.frameLocator('iframe')
  const lineInput = p.getByRole('textbox', { name: '跳转到行' })
  const notes = p.locator('.lineNote')
  const gotoLine = async (n) => {
    await lineInput.fill(String(n))
    await lineInput.press('Enter')
  }
  const noteButton = (name) => notes.getByRole('button', { name, exact: true })
  const generatedTitle = await creationTest(p, click, see, picture)
  await click('加入班级并带入作品')
  await p.locator('#code').fill('Wrong123')
  await click('下一步')
  await see('邀请码不正确')
  await p.locator('#code').fill(process.env.TEST_INVITE)
  await click('下一步')
  await p.locator('#name').fill('小林')
  await click('进入工作台')
  await p.waitForURL('**/submit')
  await click('导入试做作品')
  await see('本次提示词')
  await frame.locator('h1').getByText(generatedTitle).waitFor()
  await frame.locator('img').evaluate((e) => e.decode())
  async function submit(n) {
    const editor = p.locator('.cm-content')
    await editor.click()
    await p.keyboard.press('Control+a')
    const html = [
      '<!doctype html>',
      '<html>',
      '<head><title>校园</title></head>',
      '<body style="background-color:#f2f7fb; color:#204672; text-align:center">',
      '  <h1>我的校园 ' + n + '</h1>',
      '  <img src="./images/A.png" width="290">',
      '  <p>和我一起探索美丽的校园。</p>',
      '  <table style="opacity:2; margin:auto">',
      '    <tr><th>周一</th><th>周二</th></tr>',
      '    <tr><td>语文</td><td>美术</td></tr>',
      '  </table>',
      '  <a href="two.html">查看课程表</a>',
      '  <script>document.body.textContent="bad"</script>',
      '  <img src="https://external.invalid/x.jpg">',
      '  <p>欢迎来到七年级一班！',
      '</body>',
      '</html>',
    ].join('\n')
    if (n === 1) {
      await p.keyboard.insertText(
        '<HTML><head><title>测试</title></head>\n<body><!-- <bad> --><script>"<bad>"</script><h1 title="a>b">题目</h1>\n<p>内容</body></HTML>',
      )
      await see('第 3 行')
      assert.equal(await p.getByText('<bad> 没有找到', { exact: false }).count(), 0)
      await p.keyboard.press('Control+a')
    }
    await p.keyboard.insertText(html)
    if (await p.getByText('调整描述与图片', { exact: true }).isVisible()) await click('调整描述与图片')
    if (n === 1)
      await p
        .locator('.studioImages input[type=file]')
        .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') })
    await see('已匹配')
    await p.getByText('邀请码不正确', { exact: false }).waitFor({ state: 'hidden' })
    await see('代码草稿已保存')
    const preview = p.frameLocator('iframe')
    await preview
      .locator('h1')
      .getByText('校园 ' + n)
      .waitFor()
    assert.equal(await p.locator('iframe').getAttribute('sandbox'), '')
    await preview
      .locator('img[src^="data:image/"]')
      .first()
      .evaluate((e) => e.decode())
    assert.equal(
      await preview
        .locator('img[src^="data:image/"]')
        .first()
        .evaluate((e) => e.naturalWidth),
      660,
    )
    assert.equal(await preview.locator('img').last().getAttribute('src'), null)
    if (n === 1) {
      await see('没有找到 </p>')
      await see('缺少 alt')
      await see('opacity 只能')
      await p.locator('p').filter({ hasText: '第 1 张图 缺少 alt' }).locator('.checkLine').click()
      await see('在这里插入图片')
      assert.equal(await lineInput.inputValue(), '6')
      await gotoLine(4)
      await noteButton('讲解 text-align').click()
      await see('居中对齐')
      await gotoLine(6)
      await p.locator('summary').nth(1).click()
      await see('建议设置 border')
      await snap('submit')
      await p.setViewportSize({ width: 390, height: 844 })
      await click('预览')
      assert.equal(await p.locator('.source').isVisible(), false)
      await snap('mobile')
      await click('代码')
      await p.setViewportSize({ width: 1360, height: 850 })
    }
    await p.getByRole('button', { name: n === 1 ? '提交作品' : '重新提交' }).click()
    await see('第 ' + n + ' 次提交')
  }
  await submit(1)
  await click('教师端')
  await click('创建账号')
  {
    await p.getByText('作品已提交', { exact: true }).waitFor({ state: 'hidden' })
    await p.locator('.teacherEntry img').evaluate((img) => img.decode())
    await snap('teacher-register')
  }
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.setViewportSize({ width: 1360, height: 850 })
  await click('教师登录')
  {
    if (process.env.TEST_REGISTRATION) {
      await click('创建账号')
      await p.locator('#invitation').fill(process.env.TEST_REGISTRATION)
      await p.locator('#account').fill(process.env.TEST_CREATED_ACCOUNT)
      await p.locator('#password').fill(process.env.TEST_CREATED_PASSWORD)
      await p.locator('#again').fill(process.env.TEST_CREATED_PASSWORD)
      // 稳定复现刚进入教师端就切回学生端，旧请求晚于注销才到达的情况。
      const pending = p.waitForRequest('**/api/teacher/classes')
      let release
      const hold = new Promise((resolve) => {
        release = resolve
      })
      await p.route(
        '**/api/teacher/classes',
        async (route) => {
          await hold
          await route.continue()
        },
        { times: 1 },
      )
      await click('创建教师账号并登录')
      await pending
      await see('作品批改')
      await click('学生端')
      await see('网页创作')
      const stale = p.waitForResponse('**/api/teacher/classes')
      release()
      assert.equal((await stale).status(), 401)
      await see('描述生成网页')
      await click('教师端')
      await see('教师登录')
    }
    await p.locator('#account').fill(process.env.TEST_ACCOUNT)
    await p.locator('#password').fill(process.env.TEST_PASSWORD)
    await click('登录')
  }
  await see('查看作品')
  await p.getByPlaceholder('学生姓名').fill('小林')
  await click('筛选')
  const download = p.waitForEvent('download')
  await click('导出 CSV')
  const csv = (await import('node:fs')).readFileSync(await (await download).path())
  assert.equal(csv.subarray(0, 3).toString('hex'), 'efbbbf')
  assert(csv.toString().includes('小林'))
  await click('查看作品')
  await click('优秀')
  await see('评分与反馈')
  await p.frameLocator('iframe').locator('h1').waitFor()
  await p
    .frameLocator('iframe')
    .locator('img[src^="data:image/"]')
    .first()
    .evaluate((e) => e.decode())
  await p.getByText('作品已提交', { exact: true }).waitFor({ state: 'hidden' })
  await gotoLine(6)
  await noteButton('讲解 src').click()
  await see('已匹配上传的')
  const before = await p.locator('.cm-content').textContent()
  await p.keyboard.press('x')
  assert.equal(before, await p.locator('.cm-content').textContent())
  await snap('review')
  await p.getByPlaceholder('评语或退回原因').fill('标题清晰')
  await click('保存评分')
  await see('已批改')
  await click('查看作品')
  await p.getByPlaceholder('评语或退回原因').fill('请补充段落')
  await click('退回修改')
  await see('待修改')
  await click('退出教师端')
  await click('我的提交')
  await see('请补充段落')
  await click('修改作品')
  await submit(2)
  await see('待批改')
  assert.equal(await p.locator('article').count(), 1)
  await click('查看预览')
  await p
    .frameLocator('iframe')
    .locator('img[src^="data:image/"]')
    .first()
    .evaluate((e) => e.decode())
  await p.locator('.ant-modal-close').click()
  await p.locator('.ant-modal-wrap').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('PASS', 'LAN', 'join → submit → grade → return → resubmit, 1 row')
} catch (e) {
  console.error((await p.locator('body').innerText()).slice(-500), errors)
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
