// 学生的一句话先变成可查阅的提示词。只发文字与编号，照片在浏览器里配回生成的代码。
import catArt from '../examples/cat.svg?raw'
import { type Picture, keyOf } from './assets'
import { slot, hasSecret, secretHint, readHtml, anonymousSource } from './exchange'
import { tokenize } from './checker'
import { inertDocument, matchName, relative } from './renderHtml'
export const samples = [
  ['小猫图鉴', '我想做一个关于介绍猫的网页'],
  ['校园介绍', '做一个关于校园生活的网页，介绍图书馆和操场，加入一张周一到周五的课程表。'],
  ['摄影画廊', '为摄影社制作春日摄影展。按照片顺序排列，给每一幅配一行短诗。'],
  ['社团海报', '为校园天文社制作招新海报，介绍活动内容，周五下午四点在学校操场集合。'],
  ['知识问答', '制作一个关于太阳系的科普网页，加入三个可以展开答案的问题。'],
]
export const layouts = ['自动', '图文', '画廊', '海报', '互动'] as const
export const palettes = [
  { name: '海蓝', accent: '#2263af' },
  { name: '松绿', accent: '#23755b' },
  { name: '暖橙', accent: '#bf4b15' },
  { name: '莓红', accent: '#bb3354' },
  { name: '藤紫', accent: '#7650ac' },
  { name: '夜空', accent: '#141f35' },
]
export type Options = { description: string; layout: (typeof layouts)[number]; color: string }
export const blank: Options = { description: '', layout: '自动', color: '自动' }
export const stableSeed = 20261219

// 读入以往复制过的任务单时仅使用学生自己的简短需求。
export function requestText(value: string) {
  const head = value.split(/【(?:课堂要求|本地图片|当前\s*HTML\s*源码)】/i, 1)[0]
  const parts = head.split(/【(?:创作要求|本次修改)】/)
  if (parts.length === 1) return value
  return parts[parts.length - 1].split(/版式选项为|请在本次对话已有的\s*index\.html\s*上继续/)[0].trim()
}
export function makePrompt(options: Options, pics: Picture[], edit: boolean) {
  const idea = requestText(options.description).trim()
  if (!idea || hasSecret(idea)) return ''
  const cat = /(?:小猫|猫咪|猫猫|家猫|喵星人|(?<!熊)猫(?!头鹰))/.test(idea) && !/熊猫|猫头鹰/.test(idea)
  const parts = [
    edit ? '修改现有网页，只调整指定部分，保留其他内容与图片。' : '请为学生设计并编写一个原创中文网页。',
    idea,
  ]
  if (!edit) {
    if (
      cat &&
      idea.length < 48 &&
      options.layout === '自动' &&
      !/品种|历史|海报|习性|画廊|问答|表格|故事|英[文语]|不要|只要|照片墙/.test(idea)
    )
      parts.push(
        '设计成猫咪观察手册，起一个简洁的中文主标题并写一句导语。用三个小节分别讲耳朵转向声音、胡须感知触碰、肉垫缓冲落地，每节一个具体观察，不夸张。最后放一道能展开答案的问题。',
        '宽屏首屏为左右两栏，左侧用大标题和导语，右侧展示猫咪。下方三列小节各有醒目的数字编号和短标题。窄屏改为单列。整页最大宽度 1050px，留足左右边距。',
        ...(options.color === '自动' && !/色|风格/.test(idea)
          ? ['配色用奶白纸张背景、深棕标题 #402923、橘红强调色 #ad421f。正文和所有标题都用深色。']
          : []),
      )
    parts.push(
      options.layout === '自动'
        ? '根据主题安排有辨识度的版式。'
        : '采用' +
            options.layout +
            '版式。' +
            {
              图文: '图文配合，分段叙述。',
              画廊: '用响应式网格和图注展示作品。',
              海报: '首屏有醒目的大标题和图片，突出主题。',
              互动: '用 details 与 summary 做折叠问答。',
            }[options.layout],
    )
    if (options.color !== '自动')
      parts.push(
        '使用' +
          options.color +
          '配色，以 ' +
          palettes.find((p) => p.name === options.color)?.accent +
          ' 为主色，保证文字对比度。',
      )
  }
  if (pics.length)
    parts.push(
      '按顺序用完以下本地图片，每张用一次 img 标签，保持 src 完全一致，写出简短的 alt 和 width。',
      ...pics.map((p, i) => slot(i, p)),
    )
  else if (cat && !edit)
    parts.push(
      '在首屏标题右侧放一个 figure，里面只写 {{CAT_ART}}。平台会放入猫咪插画，其他地方请勿重复这段标记。',
    )
  else if (!edit) parts.push('没有上传图片，使用纯 CSS 图形装饰，不引用不存在的图片。')
  parts.push(
    '输出可独立运行且适配手机的单页 HTML，样式写在 style 内。用简短中文注释解释重要结构，不用 JavaScript、外部链接或在线资源。',
  )
  return parts.join('\n')
}

export type Progress = { text: string; characters: number }
export async function generateSite(
  prompt: string,
  pics: Picture[],
  source: string,
  seed: number,
  signal: AbortSignal,
  progress: (p: Progress) => void,
) {
  if (!prompt.trim()) throw Error('请先写一句你想做的网站。')
  if (hasSecret(prompt)) throw Error(secretHint)
  // 对已有的原版插画使用短标记，避免小模型重新绘制复杂 SVG 或改坏路径。
  const original = source ? anonymousSource(source.replace(art, '{{CAT_ART}}'), pics) : ''
  if (original.length > 22000)
    throw Error('当前源码较长，暂不支持整页修改。可直接在下方编辑，或切换到新建网页。')
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, source: original, seed }),
    signal,
  })
  if (!response.ok || !response.body) {
    const error = await response.json().catch(() => null)
    throw Error(error?.message || '生成服务暂不可用，请查看平台启动窗口。')
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let partial = '',
    code = '',
    done = false,
    shown = 0
  while (!done) {
    const packet = await reader.read()
    if (packet.done) break
    const lines = (partial + packet.value).split('\n')
    partial = lines.pop()!
    for (const line of lines) {
      if (!line) continue
      const event = JSON.parse(line)
      if (event.error) throw Error(event.error)
      if (event.waiting) progress({ text: '有同学正在生成，请稍候…', characters: 0 })
      if (event.model) progress({ text: '正在设计网页…', characters: 0 })
      if (event.done) done = true
      if (!event.chunk) continue
      code += event.chunk
      if (code.length > 120000) throw Error('生成结果过长，请精简描述后重试。')
      if (performance.now() - shown > 110) {
        shown = performance.now()
        progress({ text: code.slice(-330), characters: code.length })
      }
    }
  }
  if (!done) throw Error('生成中断，原稿已保留。请再次生成。')
  return finishSite(code, pics, prompt.includes('{{CAT_ART}}') || original.includes('{{CAT_ART}}'))
}

const art = '<div style="width:min(100%,390px);margin:auto">' + catArt + '</div>'
function finishSite(raw: string, pics: Picture[], expectArt: boolean) {
  let html = raw.match(/(?:<!doctype\s+html[^>]*>\s*)?<html\b[\s\S]*?<\/html\s*>/i)?.[0]
  if (!html || !/<h1\b/i.test(html) || !/<\/body>/i.test(html))
    throw Error('模型未完成整个网页，原稿已保留。请换一种描述重试。')
  if (hasSecret(html)) throw Error(secretHint)
  const tree = inertDocument(html)
  if (
    tree.querySelector('script,object,embed,iframe,base,form,link') ||
    /\son\w+\s*=|@import\b|url\(\s*["']?(?:https?:|\/\/)/i.test(html)
  )
    throw Error('生成结果包含脚本或外部依赖，已保留原稿。请再次生成。')
  const missing: string[] = []
  let placed = false
  // 只替换正文中的图形槽，CSS 注释、属性和说明文字不展开为 SVG。
  html = html.replace(
    /<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style\s*>|<[^>]+>|\{\{CAT_ART\}\}/gi,
    (token) => {
      if (token !== '{{CAT_ART}}') return token.replace(/\{\{CAT_ART\}\}/g, '猫咪插图')
      if (placed || pics.length) return ''
      placed = true
      return art
    },
  )
  if (!pics.length && expectArt && !placed && !tree.querySelector('svg')) missing.push(art)
  // 保持窄屏上 padding 和边框都在元素自身宽度之内。
  const sizing =
    '<style>\n' +
    (placed
      ? '  @media (min-width: 768px) {\n    .left:has(> h1) { display: flex; flex-direction: column; justify-content: center; padding: 4%; }\n    h1 { font-size: clamp(32px, 4vw, 56px); line-height: 1.2; }\n  }\n'
      : '') +
    '  *, *::before, *::after { box-sizing: border-box; }\n  body { overflow-wrap: anywhere; }\n  img, svg, video { max-width: 100%; }\n  @media (max-width: 600px) {\n    body, main, header, section, figure, article { min-width: 0; max-width: 100%; }\n    table { display: block; overflow-x: auto; }\n  }\n</style>\n'
  if (!html.includes('*, *::before, *::after { box-sizing: border-box; }'))
    html = html.replace(/<\/head>/i, (m) => sizing + m)
  // 只使用实际提供的图片。生成器看不到照片内容，同一张素材最多安排一次。
  const paths = new Set<string>()
  let cursor = 0,
    normalized = ''
  const pageTitle = tree.querySelector('h1')?.textContent?.trim().slice(0, 45) || '网页'
  for (const tag of tokenize(html)) {
    if (tag.name !== 'img' || tag.end) continue
    normalized += html.slice(cursor, tag.start)
    cursor = tag.start + tag.raw.length
    const img = inertDocument(tag.raw).querySelector('img')
    const path = img?.getAttribute('src')?.trim() || ''
    const name = matchName(path)
    const index = pics.findIndex(
      (p, i) => relative(path) && (name === keyOf(p.name) || name === matchName(slot(i, p))),
    )
    if (!img || index < 0 || paths.has(keyOf(pics[index].name))) continue
    paths.add(keyOf(pics[index].name))
    img.setAttribute('src', slot(index, pics[index]))
    img.setAttribute('alt', pageTitle + ' · 配图 ' + (index + 1))
    if (!img.hasAttribute('width')) img.setAttribute('width', '640')
    normalized += img.outerHTML
  }
  html = normalized + html.slice(cursor)
  // 小模型偶尔漏掉素材。缺少的图按原序补入，不重复已引用的图片。
  pics.forEach((pic, i) => {
    if (!paths.has(keyOf(pic.name)))
      missing.push(
        '<figure><img src="' +
          slot(i, pic) +
          '" alt="作品配图 ' +
          (i + 1) +
          '" width="580" style="max-width:100%;height:auto"></figure>',
      )
  })
  if (missing.length) {
    const insert = html.match(/<\/header>|<\/main>|<\/body>/i)?.[0] || '</body>'
    html = html.replace(insert, () => missing.join('\n') + '\n' + insert)
  }
  const page = readHtml(html, pics)
  const images = Array.from(inertDocument(page.code).querySelectorAll('img'))
  if (
    images.some((img) => {
      const path = img.getAttribute('src') || ''
      return !relative(path) || !pics.some((p) => keyOf(p.name) === matchName(path))
    })
  )
    throw Error('模型生成了未提供的图片路径，请再次生成或补充图片说明。')
  return page
}
