// 演示图片单独写 IndexedDB，localStorage 仅保存引用。正式环境只读取同源签名路径。
import { uuid } from './model'
export type Picture = { name: string; url: string; file?: File }
export const keyOf = (s: string) =>
  s.trim().replace(/\\/g, '/').split('/').pop()!.normalize('NFC').toLowerCase()
export function validate(file: File) {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name) || !/^image\/(jpeg|png|gif|webp)$/.test(file.type))
    throw Error('只接受 JPG、PNG、GIF、WebP 图片')
  if (file.size > 5 * 1024 * 1024 || !file.size) throw Error('图片不能为空或超过 5 MB')
}
async function storage<T>(run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('xin-demo-images', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('files')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction('files', 'readwrite'),
        r = run(t.objectStore('files'))
      t.oncomplete = () => resolve(r.result)
      t.onabort = () => reject(Error('图片存储失败，请检查浏览器可用空间'))
    })
  } finally {
    db.close()
  }
}
export const removeImages = (keys: string[]) => Promise.all(keys.map((k) => storage((s) => s.delete(k))))
export async function writeImages(files: File[], existing: Record<string, string>, keep: string[]) {
  const refs = new Map<string, [string, string]>()
  const fresh: string[] = []
  for (const [name, url] of Object.entries(existing))
    if (keep.includes(name)) refs.set(keyOf(name), [name, url])
  try {
    for (const file of files) {
      validate(file)
      const id = 'idb:' + uuid()
      await storage((s) => s.put(file, id))
      fresh.push(id)
      refs.set(keyOf(file.name), [file.name, id])
    }
    if (refs.size > 20) throw Error('每项任务最多 20 张图片')
    return { assets: Object.fromEntries(refs.values()) as Record<string, string>, fresh }
  } catch (e) {
    await removeImages(fresh)
    throw e
  }
}
async function resolveImage(ref: string) {
  if (ref.startsWith('idb:')) return await storage<Blob>((s) => s.get(ref))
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
