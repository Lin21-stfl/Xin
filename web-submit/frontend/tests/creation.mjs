// 对真实校内模型做端到端测试，不拦截或伪造生成结果。
import assert from 'node:assert/strict'
import { readFileSync, copyFileSync } from 'node:fs'
export async function creationTest(p, click, see, picture) {
  const text = p.locator('#description')
  const frame = p.locator('.work').frameLocator('iframe')
  const head = frame.locator('h1').first()
  const dialog = p.getByRole('dialog')
  const close = () => dialog.waitFor({ state: 'hidden' })
  const button = (name) =>
    ['下载网页', '撤销', '重做'].includes(name)
      ? p.getByRole('button', { name, exact: true })
      : p.getByText(name, { exact: true }).first()
  const download = async (name) => {
    const result = p.waitForEvent('download')
    await button(name).click()
    return (await result).path()
  }
  const idea = '我想做一个关于介绍猫的网页'
  await text.fill(idea)
  await click('生成提示词')
  const prompt = p.getByLabel('完整提示词')
  assert((await prompt.inputValue()).includes(idea))
  await p.locator('.composer').screenshot({ path: 'test-results/composer.png', animations: 'disabled' })
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.setViewportSize({ width: 1360, height: 850 })
  const generate = async (waitFor, btn = '生成网页') => {
    const sent = p.waitForRequest('**/api/generate', { timeout: 15000 })
    const begin = Date.now()
    await button(btn).click()
    const body = (await sent).postDataJSON()
    assert(!JSON.stringify(body).includes('data:image'))
    assert(!JSON.stringify(body).includes('校园.png'))
    await Promise.race([
      waitFor.waitFor({ timeout: 250000 }),
      p
        .locator('.composer .importIssue')
        .waitFor({ timeout: 250000 })
        .then(async () => {
          throw Error(await p.locator('.composer .importIssue').first().innerText())
        }),
    ])
    console.log('PASS real Qwen generation', Math.round((Date.now() - begin) / 1000), 's')
  }
  await generate(head)
  assert.equal(await p.locator('.work iframe').getAttribute('sandbox'), '')
  assert((await frame.locator('body').innerText()).includes('猫'))
  assert.equal(await frame.locator('script').count(), 0)
  await frame.locator('svg[aria-label*="小猫"]').first().waitFor()
  await see('一级标题')
  const saved = await download('保存创作稿')
  const cat = JSON.parse(readFileSync(saved, 'utf8'))
  assert(cat.prompt.includes(idea) && cat.code.includes('猫') && cat.code.includes('<style'))
  copyFileSync(saved, 'test-results/cat.webwork')
  const exported = await download('下载网页')
  copyFileSync(exported, 'test-results/cat.html')
  const sample = await p.context().newPage()
  await sample.setViewportSize({ width: 1024, height: 760 })
  await sample.setContent(readFileSync(exported, 'utf8'))
  await sample.screenshot({ path: 'test-results/cat.png', fullPage: true })
  await sample.setViewportSize({ width: 390, height: 844 })
  assert(await sample.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await sample.close()
  await p.locator('.ant-message-notice').first().waitFor({ state: 'hidden' })
  await p.screenshot({ path: 'test-results/generated.png' })
  await click('调整描述与图片')
  await click('校园介绍')
  await p
    .locator('.studioImages input[type=file]')
    .setInputFiles({ name: '校园.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') })
  await see('校园.png')
  const second = dialog.frameLocator('iframe')
  await generate(second.locator('h1').first())
  await second
    .locator('img[src^="data:image/"]')
    .first()
    .evaluate((e) => e.decode())
  await click('原网页')
  await second.locator('svg[aria-label*="小猫"]').first().waitFor()
  assert(await button('确认替换代码').isDisabled())
  await click('新网页')
  await click('确认替换代码')
  await close()
  await frame
    .locator('img[src^="data:image/"]')
    .first()
    .evaluate((e) => e.decode())
  assert.equal(await frame.locator('img').count(), 1)
  const title = (await head.innerText()).trim()
  const school = await download('保存创作稿')
  const project = JSON.parse(readFileSync(school, 'utf8'))
  assert.equal(project.pics.length, 1)
  assert(project.code.includes('校园.png'))
  await button('撤销').click()
  await frame.locator('svg[aria-label*="小猫"]').first().waitFor()
  const restore = async (path) => {
    await p.getByLabel('创作稿文件').setInputFiles({
      name: '我的网页.webwork',
      mimeType: 'application/octet-stream',
      buffer: readFileSync(path),
    })
    await button('还原创作稿').click()
    await close()
  }
  await restore(saved)
  await restore(school)
  await frame
    .locator('img[src^="data:image/"]')
    .first()
    .evaluate((e) => e.decode())
  const again = JSON.parse(readFileSync(await download('保存创作稿'), 'utf8'))
  assert.deepEqual(again, project)
  console.log('PASS prompt, sandbox, download, undo and exact project restore')
  return title
}
