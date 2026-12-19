// 图片在提交前只保留于浏览器内存。移除同名图片即替换其映射。
import { useRef } from 'react'
import { App, Button } from 'antd'
import { CloudUploadOutlined, CloseOutlined } from '@ant-design/icons'
import { Picture, asData, keyOf, validate } from '../lib/assets'
import { inertDocument, matchName, relative } from '../lib/renderHtml'
export function Images({
  pics,
  set,
  code,
  reading,
  setReading,
}: {
  pics: Picture[]
  set: (p: Picture[]) => void
  code: string
  reading: boolean
  setReading: (v: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null),
    { message } = App.useApp()
  const names = Array.from(
    inertDocument(code).querySelectorAll('img[src]'),
    (n) => n.getAttribute('src') || '',
  )
    .filter(relative)
    .map(matchName)
  async function add(files: File[]) {
    if (reading || !files.length) return
    setReading(true)
    try {
      const map = new Map(pics.map((p) => [keyOf(p.name), p]))
      for (const file of files) {
        validate(file)
        if (map.size === 20 && !map.has(keyOf(file.name))) throw Error('每项任务最多 20 张图片')
        const url = await asData(file)
        const img = new Image()
        img.src = url
        try {
          await img.decode()
        } catch {
          throw Error(file.name + ' 无法解码，请选择有效图片')
        }
        map.set(keyOf(file.name), { file, name: file.name, url })
      }
      set([...map.values()])
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      setReading(false)
    }
  }
  return (
    <section className="studioImages">
      <div className="bar">
        <b>
          图片素材 <small>{pics.length} / 20</small>
        </b>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={(e) => {
          void add(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
      <button
        className="drop"
        disabled={reading}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void add(Array.from(e.dataTransfer.files))
        }}
      >
        <CloudUploadOutlined /> {reading ? '正在读取图片' : '点击或拖入图片'}{' '}
        <small>JPG、PNG、GIF、WebP，每张不超过 5 MB，同名替换</small>
      </button>
      <div className="photos">
        {pics.map((p, i) => (
          <div key={p.name}>
            <img alt={p.name} src={p.url} />
            <span>
              <span>{i + 1}. </span>
              <span>{p.name}</span>
              <small>{names.includes(keyOf(p.name)) ? '已匹配' : '未使用'}</small>
            </span>
            <Button
              type="text"
              disabled={reading}
              aria-label={'移除 ' + p.name}
              icon={<CloseOutlined />}
              onClick={() => set(pics.filter((x) => x !== p))}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
