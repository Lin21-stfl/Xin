// CodeMirror 只在挂载时创建。学生编辑和教师只读查看共用预览实现。
import { useEffect, useRef, useState, useMemo } from 'react'
import { basicSetup } from 'codemirror'
import { EditorView, keymap } from '@codemirror/view'
import { html } from '@codemirror/lang-html'
import { indentWithTab } from '@codemirror/commands'
import { Button, Segmented } from 'antd'
import {
  ReloadOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  CodeOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import { Picture } from '../lib/assets'
import { buildPreview } from '../lib/renderHtml'

function Editor({ initial, onEdit }: { initial: string; onEdit: (s: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const view = new EditorView({
      doc: initial,
      parent: host.current!,
      extensions: [
        basicSetup,
        html(),
        keymap.of([indentWithTab]),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'HTML 代码' }),
        EditorView.updateListener.of((e) => {
          if (e.docChanged) onEdit(e.state.doc.toString())
        }),
      ],
    })
    return () => view.destroy()
  }, [])
  return <div className="editor" ref={host} />
}
export function Preview({
  code,
  pics,
  onRefresh,
}: {
  code: string
  pics: Picture[]
  onRefresh?: () => void
}) {
  const [full, setFull] = useState(false),
    [refresh, setRefresh] = useState(0)
  const src = useMemo(() => buildPreview(code, pics), [code, pics])
  useEffect(() => {
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape') setFull(false)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [])
  return (
    <div className={'pane output ' + (full ? 'full' : '')}>
      <div className="strip">
        <b>
          <EyeOutlined /> 网页预览
        </b>
        <div>
          <Button
            type="text"
            title="刷新预览"
            aria-label="刷新预览"
            icon={<ReloadOutlined />}
            onClick={() => {
              onRefresh?.()
              setRefresh((v) => v + 1)
            }}
          />
          <Button
            type="text"
            title="全屏预览"
            aria-label="全屏预览"
            icon={full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
            onClick={() => setFull(!full)}
          />
        </div>
      </div>
      <iframe key={refresh} title="网页预览" sandbox="" referrerPolicy="no-referrer" srcDoc={src} />
    </div>
  )
}
export function Workspace({
  code,
  pics,
  onEdit,
}: {
  code: string
  pics: Picture[]
  onEdit?: (s: string) => void
}) {
  const [tab, setTab] = useState('代码'),
    [value, set] = useState(code)
  // 预览与草稿独立防抖，手动刷新时立即采纳当前代码。
  const [render, update] = useState(code)
  useEffect(() => {
    const timer = setTimeout(() => update(value), 800)
    return () => clearTimeout(timer)
  }, [value])
  return (
    <>
      <div className="mobileTabs">
        <Segmented block options={['代码', '预览']} value={tab} onChange={setTab} />
      </div>
      <div className={'split ' + (tab === '代码' ? 'writing' : 'viewing')}>
        <div className="pane source">
          <div className="strip">
            <b>
              <CodeOutlined /> HTML 代码
            </b>
            <span>{value.length} 字符</span>
          </div>
          {onEdit ? (
            <Editor
              initial={code}
              onEdit={(s) => {
                set(s)
                onEdit(s)
              }}
            />
          ) : (
            <pre>{code}</pre>
          )}
        </div>
        <div>
          <Preview code={onEdit ? render : code} pics={pics} onRefresh={() => update(value)} />
        </div>
      </div>
    </>
  )
}
