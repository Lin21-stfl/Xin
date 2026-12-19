// 交接过程中只处理用户选中的文本和本地文件。候选稿只进入空沙箱，确认时才写入编辑器。
import { useRef, useState, useEffect, useMemo } from 'react'
import { Button, Input, Modal, Segmented } from 'antd'
import { FileTextOutlined } from '@ant-design/icons'
import { buildPreview } from '../lib/renderHtml'
import { readHtml, maxImport, type DraftResult } from '../lib/exchange'
import type { Picture } from '../lib/assets'

type Props = {
  code: string
  pics: Picture[]
  originalPics?: Picture[]
  restore?: boolean
  accept: (r: DraftResult) => void
  close: () => void
  example?: string
  title: string
}
export function ImportDialog({
  code,
  pics,
  originalPics = pics,
  restore = false,
  accept,
  close,
  title,
  example = '',
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(example)
  const [settled, settle] = useState(example)
  const [reading, busy] = useState(false)
  const [fileError, error] = useState('')
  const [mode, setMode] = useState('新网页')
  const [name, fileName] = useState('')
  function replace(next: string, label = '') {
    setText(next)
    setMode('新网页')
    error('')
    fileName(label)
  }
  async function openFile(file?: File) {
    if (!file || reading) return
    error('')
    busy(true)
    try {
      if (!/\.(html?|txt|md)$/i.test(file.name)) throw Error('请选择 HTML、HTM、TXT 或 Markdown 文件。')
      if (file.size > maxImport) throw Error('文件超过 2 MB，请先移除内嵌大图。')
      const next = await file.text()
      if (!next.trim()) throw Error('文件是空的，请重新选择。')
      replace(next, file.name)
    } catch (e) {
      error(e instanceof Error ? e.message : '文件读取失败，请重试。')
    } finally {
      busy(false)
    }
  }
  useEffect(() => {
    const t = setTimeout(() => settle(text), 260)
    return () => clearTimeout(t)
  }, [text])
  const candidate = useMemo(() => {
    if (!settled.trim()) return { result: null, issue: '' }
    try {
      return { result: readHtml(settled, pics), issue: '' }
    } catch (e) {
      return { result: null, issue: (e as Error).message }
    }
  }, [settled, pics])
  const pending = text !== settled || reading
  const result = !pending && !fileError ? candidate.result : null
  const issue = fileError || (!pending && candidate.issue)
  const original = mode === '原网页'
  const showing = original ? code : result?.code
  const src = useMemo(
    () => (showing ? buildPreview(showing, original ? originalPics : pics) : ''),
    [showing, pics, original, originalPics],
  )
  const changed = result && (restore || result.code.trim() !== code.trim())
  function confirm() {
    if (!result || !changed || original) return
    accept(restore && text === example ? { ...result, code: text } : result)
  }
  return (
    <Modal
      open
      width={1120}
      style={{ top: 26 }}
      title={title}
      onCancel={close}
      className="importDialog"
      maskClosable={false}
      footer={
        <div className="exchangeFooter">
          <small>
            {restore
              ? '将还原代码和图片，替换前建议保存当前创作稿。'
              : code.trim()
                ? '确认后将替换编辑器内容，可撤销。'
                : '导入后可继续修改和查看逐行讲解。'}
          </small>
          <Button onClick={close}>取消</Button>
          <Button type="primary" disabled={!changed || original} onClick={confirm}>
            {restore ? '还原创作稿' : code.trim() ? '确认替换代码' : '导入到编辑器'}
          </Button>
        </div>
      }
    >
      <div className="importGrid">
        <div className="importSource">
          <input
            type="file"
            aria-label="网页源文件"
            accept=".html,.htm,.txt,.md"
            hidden
            ref={input}
            disabled={reading}
            onChange={(e) => {
              void openFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {!example && (
            <button
              className="fileTarget"
              disabled={reading}
              onClick={() => input.current?.click()}
              onDrop={(e) => {
                e.preventDefault()
                void openFile(e.dataTransfer.files[0])
              }}
              onDragOver={(e) => e.preventDefault()}
            >
              <FileTextOutlined /> {name || '选择文件或拖到这里'}
              <small>HTML、HTM、TXT 或 MD · UTF-8 · 2 MB 以内</small>
            </button>
          )}
          <label htmlFor="replyText">{example ? '草稿源码 · 可以直接修改' : '或粘贴已有的 HTML'}</label>
          <Input.TextArea
            id="replyText"
            disabled={reading}
            value={text}
            spellCheck={false}
            placeholder="可粘贴完整网页或 HTML 代码块，在右侧查看效果。"
            onChange={(e) => replace(e.target.value)}
          />
          {issue && (
            <div role="alert" className="importIssue">
              {issue}
            </div>
          )}
          {result && (
            <div className="importNotes" role="status">
              <b>{changed ? result.title : '与编辑器内容相同'}</b> · {result.code.split('\n').length} 行
              {result.mapped > 0 ? ' · 已匹配 ' + result.mapped + ' 处图片' : ''}
              {result.notes.map((n) => (
                <div key={n}>{n}</div>
              ))}
            </div>
          )}
        </div>
        <section className="candidate">
          <div className="bar">
            <b>{example ? '网页预览' : '导入预览'}</b>
            {!!code.trim() && (
              <Segmented value={mode} options={['原网页', '新网页']} onChange={setMode} />
            )}
          </div>
          {src ? (
            <iframe sandbox="" referrerPolicy="no-referrer" title="导入预览" srcDoc={src} />
          ) : (
            <div className="previewEmpty">
              {pending ? '正在检查网页…' : '选择文件或粘贴 HTML 后，在这里核对效果。'}
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
