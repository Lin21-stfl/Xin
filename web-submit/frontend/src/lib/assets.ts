// 图片在提交前保留在浏览器中，已提交图片通过同源签名地址读取。
export type Picture = { name: string; url: string; file?: File }
export const keyOf = (s: string) =>
  s.trim().replace(/\\/g, '/').split('/').pop()!.normalize('NFC').toLowerCase()
export function validate(file: File) {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name) || !/^image\/(jpeg|png|gif|webp)$/.test(file.type))
    throw Error('只接受 JPG、PNG、GIF、WebP 图片')
  if (file.size > 5 * 1024 * 1024 || !file.size) throw Error('图片不能为空或超过 5 MB')
}
async function resolveImage(ref: string) {
  if (!ref.startsWith('/api/assets/')) throw Error('图片路径无效')
  const r = await fetch(ref, { referrerPolicy: 'no-referrer', redirect: 'error' })
  if (!r.ok) throw Error('图片链接失效，请刷新页面')
  return r.blob()
}
// 不把签名地址或带凭证的请求放入学生 HTML，沙箱只接收图片内容。
export function asData(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(Error('读取图片失败'))
    r.readAsDataURL(blob)
  })
}
export async function pictures(assets: Record<string, string>) {
  return Promise.all(
    Object.entries(assets).map(async ([name, ref]): Promise<Picture> => {
      const blob = await resolveImage(ref)
      if (!blob) throw Error('找不到图片 ' + name)
      return { name, url: await asData(blob) }
    }),
  )
}
