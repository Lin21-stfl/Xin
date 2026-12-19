// 词法扫描保留源行号，DOMParser 负责语义。检查结果只作为学习反馈。
import { keyOf } from './assets'
import { matchName, relative } from './renderHtml'
import type { Check } from './model'
export const VERSION = '1.1'
type Token = { start: number; name: string; end: boolean; line: number; raw: string }
const empty = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '))
export function tokenize(html: string) {
  const list: Token[] = []
  let i = 0,
    line = 1
  const advance = (end: number) => {
    while (i < end) {
      if (html[i] === '\n') line++
      i++
    }
  }
  while (i < html.length) {
    if (html[i] !== '<') {
      advance(i + 1)
      continue
    }
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4)
      advance(end < 0 ? html.length : end + 3)
      continue
    }
    const m = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(html.slice(i, i + 120))
    if (!m) {
      advance(i + 1)
      continue
    }
    const start = i,
      at = line
    let quote = ''
    while (i < html.length) {
      const c = html[i]
      advance(i + 1)
      if (quote) {
        if (c === quote) quote = ''
        continue
      }
      if (c === '"' || c === "'") quote = c
      if (c === '>') break
    }
    const name = m[2].toLowerCase(),
      end = !!m[1]
    list.push({ start, name, line: at, end, raw: html.slice(start, i) })
    if (!end && ['script', 'style', 'textarea', 'title'].includes(name)) {
      const re = new RegExp('</' + name + '\\s*>', 'ig')
      re.lastIndex = i
      advance(re.exec(html)?.index ?? html.length)
    }
  }
  return list
}
export function checkHtml(source: string, names: string[]): Check[] {
  const out: Check[] = [],
    tokens = tokenize(source)
  function add(group: string, level: Check['level'], text: string, line?: number) {
    if (out.length < 150) out.push({ group, level, text: text.slice(0, 300), line })
  }
  // 放入惰性的模板中解析，避免检查阶段主动下载外部资源。
  const parsed = new DOMParser().parseFromString(
    '<template>' + source.replace(/<\/template\b/gi, '</ignored') + '</template>',
    'text/html',
  )
  const doc = parsed.querySelector('template')!.content
  const all = (q: string) => Array.from(doc.querySelectorAll(q))
  const stack: Token[] = [],
    seen = new Set<string>()
  const missing = (t: Token) =>
    add('结构', '需修改', '<' + t.name + '> 没有找到 </' + t.name + '>', t.line)
  for (const t of tokens) {
    if (!t.raw.endsWith('>')) add('结构', '需修改', '标签缺少右尖括号或引号', t.line)
    if (/[“”‘’＝，；：]/.test(t.raw.replace(/"[^"]*"|'[^']*'/g, '')))
      add('结构', '提醒', '标签内可能有全角标点，请使用英文符号', t.line)
    if (!t.end) seen.add(t.name)
    if (empty.has(t.name)) continue
    if (!t.end) {
      if (!/\/\s*>$/.test(t.raw)) stack.push(t)
      continue
    }
    let i = stack.length - 1
    while (i >= 0 && stack[i].name !== t.name) i--
    if (i < 0) {
      add('结构', '需修改', '多余的结束标签 </' + t.name + '>', t.line)
      continue
    }
    while (stack.length > i + 1) missing(stack.pop()!)
    stack.pop()
  }
  stack.forEach(missing)
  for (const n of ['html', 'head', 'title', 'body'])
    if (!seen.has(n)) add('结构', '需修改', '缺少 <' + n + '> 标签')
  if (seen.has('title') && !doc.querySelector('title')?.textContent?.trim())
    add('结构', '需修改', '请填写网页标题 title')
  if (/[＜＞]/.test(source)) add('结构', '提醒', '请确认是否误用了中文尖括号')
  if (!out.length) add('结构', '通过', '页面骨架完整，标签成对')
  const h = all('h1'),
    ps = all('p').length
  if (!h.length || h.some((n) => !n.textContent?.trim())) add('文本', '需修改', '请填写非空的 h1 主标题')
  else
    add(
      '文本',
      h.length > 1 ? '提醒' : '通过',
      h.length > 1 ? '建议只使用一个 h1 主标题' : '主标题已填写',
    )
  add('文本', ps >= 2 && ps <= 3 ? '通过' : '提醒', '目前有 ' + ps + ' 个段落，建议使用 2–3 个 p')
  const imageTags = tokens.filter((t) => !t.end && t.name === 'img')
  const imgs = all('img'),
    keys = names.map(keyOf)
  if (!imgs.length) add('图片', '提醒', '试着添加一张图片')
  for (const [i, img] of imgs.entries()) {
    const src = img.getAttribute('src')?.trim() || '',
      title = '第 ' + (i + 1) + ' 张图'
    const at = imageTags.length === imgs.length ? imageTags[i]?.line : undefined
    if (!src) add('图片', '需修改', title + ' 缺少 src', at)
    else if (!relative(src)) add('图片', '提醒', title + ' 请用已上传的本地图片，外链不会下载', at)
    else if (!keys.includes(matchName(src))) add('图片', '需修改', src + ' 没找到，请上传同名图片', at)
    else add('图片', '通过', title + ' 匹配成功', at)
    if (!img.getAttribute('alt')?.trim()) add('图片', '需修改', title + ' 缺少 alt 说明', at)
    if (!img.getAttribute('width')) add('图片', '提醒', title + ' 建议设置 width', at)
  }
  const links = all('a')
  if (!links.length) add('链接', '提醒', '建议添加超链接')
  for (const a of links) {
    const href = a.getAttribute('href')?.trim() || ''
    if (!href || !a.textContent?.trim()) add('链接', '需修改', '请补齐 href 和链接文字')
    else if (/^javascript:/i.test(href.replace(/\s/g, '')))
      add('链接', '需修改', '链接不能使用 javascript:')
    else if (relative(href) && /\.html?([?#]|$)/i.test(href))
      add('链接', '提醒', '这里只预览单页，不能跳转到第二个本地页面')
    else add('链接', '通过', '已填写链接地址和文字')
  }
  const tables = all('table') as HTMLTableElement[]
  if (!tables.length) add('表格', '提醒', '建议添加一个表格')
  for (const table of tables) {
    if (table.getAttribute('border') !== '1') add('表格', '提醒', '建议设置 border="1"')
    const rows = Array.from(table.rows)
    if (!rows.length || !table.querySelector('td')) add('表格', '需修改', '表格要包含 tr 和 td')
    if (!table.querySelector('th')) add('表格', '提醒', '建议用 th 标出表头')
    if (!table.querySelector('[rowspan],[colspan]') && rows.length) {
      if (rows.every((r) => r.cells.length === rows[0].cells.length))
        add('表格', '通过', '表格每行格数一致')
      else
        rows.forEach((r, i) => {
          if (r.cells.length !== rows[0].cells.length)
            add('表格', '提醒', '第 ' + (i + 1) + ' 行格数和第一行不同')
        })
    }
  }
  const sheets = all('style')
    .map((n) => n.textContent || '')
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
  const body = tokens.find((t) => t.name === 'body' && !t.end)?.raw || ''
  const css = [sheets, body, ...all('[style]').map((n) => n.getAttribute('style'))].join(';')
  const bg = /background-color\s*:/i.test(body) || /\bbody\s*\{[^}]*background-color\s*:/i.test(sheets)
  add('样式', bg ? '通过' : '提醒', bg ? '已设置 body 背景色' : '建议给 body 设置 background-color')
  for (const m of css.matchAll(/\b(opacity|(?:background-)?color)\s*:\s*([^;"'{}>]+)/gi)) {
    const v = m[2].replace(/!important/gi, '').trim()
    if (m[1].toLowerCase() === 'opacity') {
      if (!Number.isFinite(Number(v)) || Number(v) < 0 || Number(v) > 1)
        add('样式', '需修改', 'opacity 只能写 0.0 到 1.0 之间')
      else add('样式', '通过', '透明度在合理范围内')
    } else if (!CSS.supports('color', v)) add('样式', '提醒', '请检查颜色写法 ' + v)
  }
  if (doc.querySelector('h2')) add('选做', '通过', '已使用二级标题 h2')
  if (doc.querySelector('br')) add('选做', '通过', '已使用换行 br')
  if (
    tables.some(
      (t) => t.style.opacity && Number(t.style.opacity) >= 0 && Number(t.style.opacity) <= 1,
    ) ||
    /table\s*\{[^}]*opacity\s*:\s*(?:0?\.\d+|1|0)\s*[;}]/i.test(sheets)
  )
    add('选做', '通过', '尝试了表格透明度')
  return out
}
