// 只在惰性文档中加工学生代码。空沙箱和 CSP 是独立的两道防线。
import { keyOf, Picture } from './assets'
const policy =
  "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src blob: data:; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"
export const relative = (s: string) => s !== '' && !/^(?:[a-z][a-z\d+.\-]*:|[\\/]{2}|#)/i.test(s.trim())
export function inertDocument(source: string) {
  // template 内的图片、iframe、样式表不会向外发出请求。
  const template = document.createElement('template')
  template.innerHTML = source
  return template.content
}
export function matchName(src: string) {
  const path = src.split(/[?#]/)[0]
  try {
    return keyOf(decodeURIComponent(path))
  } catch {
    return keyOf(path)
  }
}
export function buildPreview(source: string, images: Picture[], exporting = false) {
  const map = new Map(images.map((p) => [keyOf(p.name), p.url]))
  const tree = inertDocument(source)
  const title = document.createElement('title')
  title.textContent = tree.querySelector('title')?.textContent || '我的网页作品'
  // template 解析会去掉 body 标签，保留根元素上的样式、类名与 id。
  const body = source
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .match(/<body\b((?:[^>"']|"[^"]*"|'[^']*')*)>/i)
  const root = document.createElement('body')
  if (body) {
    const attrs = inertDocument('<div ' + body[1] + '></div>').firstElementChild
    for (const key of ['style', 'class', 'id', 'bgcolor', 'dir', 'lang']) {
      if (attrs?.hasAttribute(key)) root.setAttribute(key, attrs.getAttribute(key)!)
    }
  }
  tree
    .querySelectorAll(
      'script,base,meta,link,iframe,frame,object,embed,title,template,noscript,svg animate,svg set',
    )
    .forEach((n) => n.remove())
  for (const node of tree.querySelectorAll('*')) {
    for (const attr of node.getAttributeNames()) {
      if (
        exporting &&
        node.localName === 'a' &&
        attr === 'href' &&
        /^#[\w-]+$/.test(node.getAttribute(attr) || '')
      )
        continue
      if (
        /^on|^(?:href|xlink:href|srcset|target|ping|action|formaction|autofocus|contenteditable|srcdoc)$/i.test(
          attr,
        )
      )
        node.removeAttribute(attr)
    }
    if (node.localName === 'img') {
      const src = node.getAttribute('src')?.trim() || ''
      const local = relative(src) && map.get(matchName(src))
      if (local) node.setAttribute('src', local)
      else if (!/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(src)) node.removeAttribute('src')
    }
  }
  const wrap = document.createElement('div')
  wrap.append(tree)
  return (
    '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">' +
    title.outerHTML +
    '<style>a{color:blue;text-decoration:underline}img{max-width:100%}</style></head>' +
    root.outerHTML.slice(0, -7) +
    wrap.innerHTML +
    '</body></html>'
  )
}
