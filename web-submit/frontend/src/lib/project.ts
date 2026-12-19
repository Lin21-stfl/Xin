// 单个创作文件完整保存源代码、提示词和原图。恢复时不联网，不依赖模型重复生成同一答案。
import type { Picture } from './assets'
import { keyOf, validate } from './assets'
import { readHtml, hasSecret, secretHint, saveText } from './exchange'
import { layouts, palettes, type Options } from './creation'

export type Project = { options: Options; prompt: string; code: string; pics: Picture[] }
export function saveProject(project: Project) {
  if (!project.code.trim()) throw Error('生成或填写网页代码后再保存。')
  if (
    hasSecret(project.code + project.prompt + project.options.description) ||
    /\/api\/assets\//i.test(project.code)
  )
    throw Error(secretHint)
  const pics = project.pics.map(({ name, url }) => ({ name, url }))
  saveText(
    JSON.stringify({ format: 'web-submit-1', ...project, pics }),
    '我的网页.webwork',
    'application/octet-stream',
  )
}

export async function openProject(file: File): Promise<Project> {
  if (file.size > 142 * 1024 * 1024) throw Error('创作稿太大，请检查文件。')
  const doc = JSON.parse(await file.text())
  if (
    doc?.format !== 'web-submit-1' ||
    typeof doc.options?.description !== 'string' ||
    doc.options.description.length > 3500 ||
    !layouts.includes(doc.options.layout) ||
    !(doc.options.color === '自动' || palettes.some((p) => p.name === doc.options.color)) ||
    typeof doc.prompt !== 'string' ||
    doc.prompt.length > 5500 ||
    typeof doc.code !== 'string' ||
    !Array.isArray(doc.pics) ||
    doc.pics.length > 20
  )
    throw Error('文件格式不正确，请选择平台保存的 .webwork 文件。')
  if (hasSecret(doc.prompt + doc.options.description + doc.code)) throw Error(secretHint)
  const pics: Picture[] = []
  for (const entry of doc.pics) {
    const { name, url } = entry
    if (
      typeof name !== 'string' ||
      name.length > 255 ||
      /[\\/\0]/.test(name) ||
      typeof url !== 'string' ||
      url.length > 7000000 ||
      pics.some((p) => keyOf(p.name) === keyOf(name))
    )
      throw Error('创作稿的图片信息无效。')
    const prefix = /^data:(image\/(?:png|jpeg|gif|webp));base64,/i.exec(url)
    if (!prefix) throw Error('创作稿仅允许内嵌图片。')
    const bytes = Uint8Array.from(atob(url.slice(prefix[0].length)), (ch) => ch.charCodeAt(0))
    const image = new File([bytes], name, { type: prefix[1] })
    validate(image)
    const probe = new Image()
    probe.src = url
    await probe.decode()
    pics.push({ name, url, file: image })
  }
  readHtml(doc.code, pics)
  return {
    pics,
    code: doc.code,
    prompt: doc.prompt,
    options: {
      description: doc.options.description,
      layout: doc.options.layout,
      color: doc.options.color,
    },
  }
}
