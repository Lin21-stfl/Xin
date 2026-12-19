// CodeMirror 只在挂载时创建。学生编辑和教师只读查看共用预览实现。
import { useEffect, useRef, useState, useMemo } from 'react'
import { EditorState } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import { explain, type Lesson } from '../lib/lesson'
import LineNote from './LineNote'
import { basicSetup } from 'codemirror'
import { EditorView, keymap, placeholder, lineNumbers } from '@codemirror/view'
import { html } from '@codemirror/lang-html'
import { indentWithTab, undo, redo, isolateHistory } from '@codemirror/commands'
import { App, Button, Segmented } from 'antd'
import {
  DownloadOutlined,
  CopyOutlined,
  UndoOutlined,
  RedoOutlined,
  ReloadOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  CodeOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import { Picture } from '../lib/assets'
import { buildPreview } from '../lib/renderHtml'

// 通过同一次编辑事务替换整段 HTML，Ctrl+Z 可撤回这次生成。
type EditorProps = {
  code: string
  jump?: { line: number }
  insert?: { line: number }
  onEdit?: (s: string) => void
  pics: Picture[]
}
// 行号、批注和键盘操作统一经过 CodeMirror 选区，保持光标和撤销历史一致。
function focusAt(view: EditorView, anchor: number) {
  view.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: 'nearest' }) })
  view.focus()
}
function go(view: EditorView, n: number) {
  const line = view.state.doc.line(Math.min(view.state.doc.lines, Math.max(n, 1)))
  focusAt(view, line.from + Math.max(0, line.text.search(/\S/)))
}
function Source({ code, insert, onEdit, pics, jump }: EditorProps) {
  const [lesson, updateLesson] = useState<Lesson>()
  const names = useRef<string[]>([])
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView>()
  const listener = useRef(onEdit)
  listener.current = onEdit
  const { message } = App.useApp()
  useEffect(() => {
    const view = new EditorView({
      doc: code,
      parent: host.current!,
      extensions: [
        basicSetup,
        lineNumbers({
          domEventHandlers: {
            mousedown(view, block, event) {
              event.preventDefault()
              go(view, view.state.doc.lineAt(block.from).number)
              return true
            },
          },
        }),
        EditorState.readOnly.of(!listener.current),
        html(),
        keymap.of([indentWithTab]),
        EditorView.lineWrapping,
        placeholder('在此粘贴 HTML，或在上方描述并生成网页。'),
        EditorView.contentAttributes.of({ 'aria-label': 'HTML 代码' }),
        EditorView.updateListener.of((e) => {
          if (e.docChanged) listener.current?.(e.state.doc.toString())
          if (e.docChanged || e.selectionSet || syntaxTree(e.state) !== syntaxTree(e.startState))
            updateLesson(explain(e.state, names.current))
        }),
      ],
    })
    editor.current = view
    return () => {
      view.destroy()
      editor.current = undefined
    }
  }, [])
  useEffect(() => {
    names.current = pics.map((p) => p.name)
    if (editor.current) updateLesson(explain(editor.current.state, names.current))
  }, [pics])
  useEffect(() => {
    const view = editor.current
    if (!view || !insert || !listener.current) return
    const lines = code.split('\n')
    const at =
      lines.slice(0, insert.line - 1).reduce((sum, l) => sum + l.length + 1, 0) +
      (lines[insert.line - 1]?.search(/\S/) || 0)
    const anchor = Math.max(0, Math.min(at, code.length))
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: code },
      selection: { anchor },
      effects: EditorView.scrollIntoView(anchor, { y: 'center' }),
      annotations: isolateHistory.of('full'),
    })
    view.focus()
    const frame = requestAnimationFrame(() => {
      if (editor.current === view)
        view.dispatch({
          effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: 'center' }),
        })
    })
    return () => cancelAnimationFrame(frame)
  }, [insert])
  useEffect(() => {
    if (!jump) return
    const frame = requestAnimationFrame(() => {
      if (editor.current) go(editor.current, jump.line)
    })
    return () => cancelAnimationFrame(frame)
  }, [jump])
  function history(back: boolean) {
    const view = editor.current
    if (!view) return
    if (!(back ? undo(view) : redo(view)))
      message.info(back ? '已经没有可以撤销的修改' : '已经没有可以重做的修改')
    view.focus()
  }
  async function copy() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code)
      else {
        const temp = document.createElement('textarea')
        temp.value = code
        document.body.append(temp)
        try {
          temp.select()
          if (!document.execCommand('copy')) throw Error()
        } finally {
          temp.remove()
        }
      }
      message.success('代码已复制')
    } catch {
      message.warning('复制失败，请在代码区全选并复制')
    }
  }
  return (
    <div className="pane source">
      <div className="strip">
        <b>
          <CodeOutlined /> HTML 代码
        </b>
        <div className="studioTools">
          <small>{code.length} 字符</small>
          {onEdit && (
            <>
              <Button
                type="text"
                aria-label="撤销"
                title="撤销"
                onClick={() => history(true)}
                icon={<UndoOutlined />}
              />
              <Button
                type="text"
                aria-label="重做"
                title="重做"
                onClick={() => history(false)}
                icon={<RedoOutlined />}
              />
            </>
          )}
          <Button
            type="text"
            aria-label="复制代码"
            title="复制代码"
            disabled={!code}
            onClick={copy}
            icon={<CopyOutlined />}
          />
        </div>
      </div>
      <div className="editor" ref={host} />
      {code && lesson && (
        <LineNote
          lesson={lesson}
          go={(n) => go(editor.current!, n)}
          focus={(at) => focusAt(editor.current!, at)}
        />
      )}
    </div>
  )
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
            aria-label="下载网页"
            title="下载带图片的预览网页"
            disabled={!code.trim()}
            icon={<DownloadOutlined />}
            onClick={() => {
              const a = document.createElement('a')
              a.href = URL.createObjectURL(
                new Blob([buildPreview(code, pics, true)], { type: 'text/html;charset=utf-8' }),
              )
              a.download = '我的网页作品.html'
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 2000)
            }}
          />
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
      {!code.trim() && (
        <div className="blankPreview">
          <EyeOutlined />
          生成网页或输入代码后，在这里查看效果
        </div>
      )}
      {!!code.trim() && (
        <iframe key={refresh} title="网页预览" sandbox="" referrerPolicy="no-referrer" srcDoc={src} />
      )}
    </div>
  )
}
export function Workspace({ code, pics, onEdit, insert, jump }: EditorProps) {
  const [tab, setTab] = useState('代码'),
    [render, update] = useState(code)
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = setTimeout(() => update(code), 800)
    return () => clearTimeout(timer)
  }, [code])
  useEffect(() => {
    if (!insert) return
    update(code)
    if (matchMedia('(max-width:767px)').matches) setTab('预览')
    requestAnimationFrame(() => container.current?.scrollIntoView({ block: 'nearest' }))
  }, [insert])
  useEffect(() => {
    if (!jump) return
    setTab('代码')
    container.current?.scrollIntoView({ block: 'center' })
  }, [jump])
  return (
    <div className="work" ref={container}>
      <div className="mobileTabs">
        <Segmented block options={['代码', '预览']} value={tab} onChange={setTab} />
      </div>
      <div className={'split ' + (tab === '代码' ? 'writing' : 'viewing')}>
        <Source jump={jump} code={code} pics={pics} insert={insert} onEdit={onEdit} />
        <div>
          <Preview code={onEdit ? render : code} pics={pics} onRefresh={() => update(code)} />
        </div>
      </div>
    </div>
  )
}
