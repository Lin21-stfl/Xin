// 只模拟编程工具输出。模型密钥、学生数据和 API 都不参与测试。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

export async function exchangeTest(p, click, see) {
  const sent = []
  const track = (req) => {
    if (/^https?:/i.test(req.url())) sent.push(new URL(req.url()).pathname)
  }
  p.on('request', track)
  const dialog = p.getByRole('dialog')
  const settleDialog = async () => {
    await dialog.waitFor()
    await dialog.evaluate(async (el) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished))
    })
  }
  const close = () => dialog.waitFor({ state: 'hidden' })
  const fileInput = p.getByLabel('网页源文件')
  const text = p.locator('#replyText')
  const draft = dialog.frameLocator('iframe')
  const button = (name) => p.getByRole('button', { name, exact: true })
  const file = async (name, body) =>
    fileInput.setInputFiles({ name, mimeType: 'text/html', buffer: Buffer.from(body) })
  const notes = p.locator('.lineNote')
  const frame = p.locator('.work').frameLocator('iframe')
  const brief = p.getByLabel('完整提示词')
  const bad = 'ark-' + Array.from({ length: 32 }, () => Math.floor(Math.random() * 10)).join('')
  const before = await p.locator('#description').inputValue()
  await click('方舟创作')
  await p.locator('.exchangeMode .ant-segmented-item-selected').getByText('方舟创作').waitFor()
  await p.locator('.composer').screenshot({ path: 'test-results/ark.png', animations: 'disabled' })
  await p.locator('#description').fill(bad)
  await click('准备提示词')
  await see('内容疑似包含')
  assert(!(await p.evaluate(() => JSON.stringify(localStorage))).includes(bad))
  await p.locator('#description').fill(before)
  await click('准备提示词')
  const task = await brief.inputValue()
  assert(task.includes('校园里的春天') && task.includes('images/websubmit-01.png'))
  assert(!task.includes('校园.png') && !task.includes('base64') && !task.includes('token='))
  const download = p.waitForEvent('download')
  await click('下载任务单')
  assert.equal(readFileSync(await (await download).path(), 'utf8'), task)
  await click('导入生成结果')
  await file('oops.exe', 'invalid')
  await see('请选择 HTML')
  await text.fill(bad)
  await dialog.locator('.importIssue').filter({ hasText: '内容疑似包含' }).waitFor()
  assert(await button('导入到编辑器').isDisabled())
  await text.fill('请帮我做一个网页')
  await see('未识别 HTML')
  await file('empty.html', '')
  await see('文件是空的')
  await file('big.html', Buffer.alloc(2 * 1024 * 1024 + 1))
  await see('文件超过 2 MB')
  const html = [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head><title>摄影社</title></head>',
    '<body>',
    '  <h1>校园摄影社</h1>',
    '  <img src="./images/websubmit-01.png" width="320" alt="校园">',
    '  <details><summary>拍摄地点</summary><p>教学楼前</p></details>',
    '</body>',
    '</html>',
  ].join('\n')
  const fence = String.fromCharCode(96).repeat(3)
  await text.fill([fence + 'html', html, fence, fence + 'html', html, fence].join('\n'))
  await see('多个 HTML')
  await text.fill(
    '<h1>隔离演练</h1><img src="https://external.invalid/1.png"><script>document.body.textContent="bad"</script>',
  )
  await draft.getByText('隔离演练').waitFor()
  assert.equal(await draft.locator('script').count(), 0)
  assert.equal(await draft.locator('img').getAttribute('src'), null)
  await see('含脚本')
  await text.fill(
    [
      '以下是你的网页。',
      fence + 'html',
      html,
      fence,
      fence + 'css',
      'body{background:#e9f3fe;color:#183650;padding:20px;font-family:sans-serif} img{width:100%}',
      fence,
      '修改了颜色。',
    ].join('\n'),
  )
  await draft.locator('img[src^="data:image/"]').evaluate((e) => e.decode())
  await see('已合并单独的 CSS')
  assert.equal(await dialog.locator('iframe').getAttribute('sandbox'), '')
  assert.equal(
    await draft.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(233, 243, 254)',
  )
  await p.locator('.ant-message-notice').first().waitFor({ state: 'hidden' })
  await text.evaluate((e) => (e.scrollTop = 0))
  await dialog.screenshot({ path: 'test-results/import.png', animations: 'disabled' })
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.setViewportSize({ width: 1360, height: 850 })
  await click('导入到编辑器')
  await close()
  await frame.locator('summary').click()
  await frame.getByText('教学楼前').waitFor()
  await notes.getByText('一级标题', { exact: false }).waitFor()
  await click('方舟修改')
  await click('优化手机布局')
  await click('准备提示词')
  assert(!(await brief.inputValue()).includes('校园摄影社'))
  await dialog.locator('.ant-modal-close').click()
  await close()
  await click('附上当前源码，便于在新对话中修改')
  await click('准备提示词')
  assert((await brief.inputValue()).includes('校园摄影社'))
  assert(!(await brief.inputValue()).includes('校园.png'))
  await click('导入生成结果')
  await file('index.html', '\uFEFF' + html.replace('校园摄影社', '星空摄影社'))
  await draft.getByText('星空摄影社').waitFor()
  await click('原网页')
  await draft.getByText('校园摄影社').waitFor()
  assert(await button('确认替换代码').isDisabled())
  await click('取消')
  await close()
  await frame.getByText('校园摄影社').waitFor()
  await click('导入 HTML')
  await file('index.html', html.replace('校园摄影社', '星空摄影社'))
  await draft.getByText('星空摄影社').waitFor()
  await click('确认替换代码')
  await close()
  await frame.getByText('星空摄影社').waitFor()
  await button('撤销').click()
  await frame.getByText('校园摄影社').waitFor()
  await button('撤销').click()
  await p.locator('.cm-placeholder').waitFor()
  await click('调整描述与图片')
  // 本地草稿、模板试用和编程工具回复共用候选预览，取消不得写入编辑器。
  await click('知识问答')
  const description = p.locator('#description')
  await description.fill(
    (await description.inputValue()).replace('手电筒；', '手电筒。还要带上星图。；'),
  )
  await click('预览草稿')
  await settleDialog()
  await draft.getByText('星空观察课', { exact: true }).waitFor()
  await draft.locator('summary').first().click()
  await draft.getByText('带上铅笔', { exact: false }).waitFor()
  assert.equal(await draft.locator('details').count(), 2)
  await draft.locator('details[open]').getByText('还要带上星图', { exact: false }).waitFor()
  await click('取消')
  await close()
  assert(await p.locator('.cm-placeholder').isVisible())
  await click('体验太阳系图鉴')
  await settleDialog()
  await draft.locator('.info5').waitFor()
  for (let i = 0; i < 8; i++) {
    await draft.locator('.choices label').nth(i).click()
    await draft.locator('.info' + i).waitFor()
    assert.equal(await draft.locator('article:visible').count(), 1)
  }
  await draft.locator('.choices label').nth(5).click()
  await click('导入到编辑器')
  await close()
  await frame.locator('.info5').waitFor()
  await frame.locator('.info5 summary').click()
  await frame.getByText('光环由无数', { exact: false }).waitFor()
  // 检查下载后的独立文件，离开创作区仍可用键盘和鼠标浏览。
  const saveAtlas = p.waitForEvent('download')
  await button('下载网页').click()
  const atlas = await p.context().newPage()
  await atlas.setViewportSize({ width: 1080, height: 760 })
  await atlas.setContent(readFileSync(await (await saveAtlas).path(), 'utf8'))
  await atlas.locator('.info5').waitFor()
  await atlas.screenshot({ path: 'test-results/solar.png', fullPage: true, animations: 'disabled' })
  await atlas.locator('.choices label').nth(2).click()
  await atlas.locator('.info2 summary').press('Enter')
  await atlas.locator('.info2 details[open]').waitFor()
  await atlas.setViewportSize({ width: 390, height: 844 })
  assert(await atlas.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await atlas.close()
  await button('撤销').click()
  await p.locator('.cm-placeholder').waitFor()
  await click('调整描述与图片')
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click('生成网页')
  await frame.locator('summary').first().click()
  await frame.getByText('带上铅笔', { exact: false }).waitFor()
  await click('代码')
  await button('撤销').click()
  await p.locator('.cm-placeholder').waitFor()
  await p.setViewportSize({ width: 1360, height: 850 })
  await click('调整描述与图片')
  await p.locator('#description').fill(before)
  p.off('request', track)
  console.log('PASS interactive draft, local quiz, solar atlas, mobile generation')
  assert.deepEqual(sent, [])
  console.log('PASS local handoff, no network, Markdown, CSS, image, sandbox, replacement and undo')
}
