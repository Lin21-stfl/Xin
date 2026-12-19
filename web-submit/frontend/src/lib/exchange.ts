// 导入文本，解析图片编号，保留学生原始缩进与修改。
import { keyOf, type Picture } from './assets'
import { tokenize } from './checker'
import { inertDocument, matchName, relative } from './renderHtml'

export const maxImport = 2 * 1024 * 1024
export const secretHint = '内容疑似包含密钥或资源 ID，请先移除。请勿将账号凭证写入作品。'
export function hasSecret(text: string) {
  return /\b(?:ark-[\da-f-]{23,}|apikey-\d{8,}-[\w-]+|afp_[\w-]{12,}|sk-[\w-]{16,})\b|(?:API_KEY|AUTH_TOKEN|SIGN_SECRET)\s*[:=]\s*\S{8,}/i.test(
    text,
  )
}
export const slot = (i: number, p: Picture) =>
  './images/websubmit-' + String(i + 1).padStart(2, '0') + '.' + p.name.split('.').pop()!.toLowerCase()

// 使用现有 tokenizer 的原文位置。只替换真正 img 的 src，保留学生缩进、注释、引号和其他属性。
function rewriteImages(source: string, resolve: (src: string) => string | undefined) {
  let end = 0,
    result = ''
  for (const tag of tokenize(source)) {
    if (tag.name !== 'img' || tag.end) continue
    const element = inertDocument(tag.raw).querySelector('img')
    const path = element?.getAttribute('src')?.trim()
    if (!path) continue
    const next = resolve(path)
    if (!next) continue
    const attrs = /([^\s=/>]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g
    for (const attr of tag.raw.matchAll(attrs)) {
      if (attr[1].toLowerCase() !== 'src') continue
      const at = tag.start + attr.index! + attr[0].length - attr[2].length
      result += source.slice(end, at) + '"' + next + '"'
      end = at + attr[2].length
      break
    }
  }
  return result + source.slice(end)
}

export function anonymousSource(code: string, pics: Picture[]) {
  if (hasSecret(code) || /data\s*:\s*(?:image|audio|video|application)|\/api\/assets\//i.test(code))
    throw Error('当前源码含嵌入素材或私人链接，请先移除。')
  return rewriteImages(code, (src) => {
    const i = pics.findIndex((p) => relative(src) && keyOf(p.name) === matchName(src))
    return i >= 0 ? slot(i, pics[i]) : undefined
  })
}

export type DraftResult = {
  code: string
  focusLine: number
  title: string
  notes: string[]
  mapped: number
}
export function readHtml(text: string, pics: Picture[]): DraftResult {
  if (new Blob([text]).size > maxImport) throw Error('导入文件上限为 2 MB，请将大图改为单独上传。')
  const raw = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
  if (!raw) throw Error('请粘贴代码或选择 HTML 文件')
  if (raw.includes('\0') || raw.includes('\uFFFD')) throw Error('文件编码异常，请保存为 UTF-8 后重试。')
  if (hasSecret(raw)) throw Error(secretHint)
  const notes: string[] = []
  let code = raw
  // 支持带前后讲解的模型回答。遇到多份候选时由学生选择，避免静默丢失代码。
  const fenced = [...raw.matchAll(/^[ \t]*\x60{3}([^\n]*)\n([\s\S]*?)^[ \t]*\x60{3}[ \t]*$/gm)]
  const blocks = fenced.filter(
    (m) => /^html?(\s|$)/i.test(m[1].trim()) || (!m[1].trim() && /^\s*</.test(m[2])),
  )
  if (blocks.length > 1) throw Error('检测到多个 HTML 代码块，请只粘贴要使用的一份。')
  if (blocks.length) {
    code = blocks[0][2].trim()
    notes.push('已提取 HTML 代码块，略去回复中的说明。')
    const styles = fenced.filter((m) => /^css$/i.test(m[1].trim())).map((m) => m[2].trim())
    if (styles.length) {
      const css = '<style>\n' + styles.join('\n') + '\n</style>\n'
      code = /<\/head\s*>/i.test(code)
        ? code.replace(/<\/head\s*>/i, (match) => css + match)
        : css + code
      notes.push('已合并单独的 CSS 代码块。')
    }
  } else if (!raw.startsWith('<')) {
    const doc = raw.match(/(?:<!doctype\s+html\b[^>]*>\s*)?<html\b[\s\S]*?<\/html\s*>/i)
    if (!doc) throw Error('未识别 HTML，请粘贴完整网页或 HTML 代码块。')
    code = doc[0]
    notes.push('已去掉网页前后的说明。')
  }
  const tokens = tokenize(code)
  if (tokens.filter((t) => !t.end && t.name === 'html').length > 1)
    throw Error('检测到多份网页，请一次导入一份。')
  if (
    !tokens.some(
      (t) =>
        !t.end && !['html', 'head', 'style', 'script', 'meta', 'link', 'body', 'title'].includes(t.name),
    )
  )
    throw Error('没有找到网页正文，请检查是否复制了完整的 HTML。')
  if (tokens.some((t) => !t.end && t.name === 'html') && !tokens.some((t) => t.end && t.name === 'html'))
    notes.push('似乎缺少 </html>，请确认生成已结束。')
  const names = new Map(pics.map((p, i) => [matchName(slot(i, p)), p.name]))
  let mapped = 0
  code = rewriteImages(code, (src) => {
    if (!/^(\.\/)?images\/websubmit-\d\d\.[a-z]+$/i.test(src)) return
    const name = names.get(matchName(src))
    if (!name) return
    mapped++
    return (
      './images/' +
      name.replace(/[%?#"'<>&]/g, (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase())
    )
  })
  const tree = inertDocument(code)
  if (
    tree.querySelector('script,iframe,object,embed,link,base') ||
    /\son\w+\s*=/i.test(code) ||
    /@import\b|url\(\s*["']?https?:/i.test(code)
  )
    notes.push('含脚本、嵌入内容或外部依赖，预览和下载时将限制这些内容。')
  const images = Array.from(tree.querySelectorAll('img'), (n) => n.getAttribute('src') || '')
  const missing = images.filter(
    (src) => relative(src) && !pics.some((p) => keyOf(p.name) === matchName(src)),
  )
  if (missing.length) notes.push('待匹配图片 ' + missing.length + ' 张，请核对素材顺序、格式和文件名。')
  if (images.some((src) => !relative(src) && !src.startsWith('data:image/')))
    notes.push('预览不会下载外部图片，请改用本地素材。')
  const title = (
    tree.querySelector('h1')?.textContent?.trim() ||
    tree.querySelector('title')?.textContent?.trim() ||
    '导入的网页'
  ).slice(0, 65)
  return {
    code,
    title,
    notes,
    mapped,
    focusLine: tokens.find((t) => t.name === 'h1' && !t.end)?.line || 1,
  }
}

export function saveText(text: string, name: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      /* 局域网 HTTP 或未授权时改用选区复制。 */
    }
  }
  const temp = document.createElement('textarea')
  temp.value = value
  temp.style.position = 'fixed'
  temp.style.opacity = '0'
  document.body.append(temp)
  try {
    temp.select()
    if (!document.execCommand('copy')) throw Error('复制失败，请手动全选复制。')
  } finally {
    temp.remove()
  }
}
