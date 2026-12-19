// 统一创作入口。学生输入描述即可查看提示词、生成源码和预览，操作不离开当前任务。
import { useEffect, useRef, useState } from 'react'
import { App, Button, Input, Segmented, Tooltip, Spin } from 'antd'
import {
  EditOutlined,
  ImportOutlined,
  DownOutlined,
  UpOutlined,
  ThunderboltOutlined,
  CheckOutlined,
  CopyOutlined,
  SaveOutlined,
  FolderOpenOutlined,
  StopOutlined,
} from '@ant-design/icons'
import type { Picture } from '../lib/assets'
import {
  layouts,
  palettes,
  samples,
  type Options,
  type Progress,
  blank,
  generateSite,
  makePrompt,
  requestText,
  stableSeed,
} from '../lib/creation'
import { copyText, hasSecret, secretHint, type DraftResult } from '../lib/exchange'
import { openProject, saveProject, type Project } from '../lib/project'
import { ImportDialog } from './Exchange'
import { Images } from './Images'

type Props = {
  draftKey: string
  code: string
  source: string
  pics: Picture[]
  setPics: (pics: Picture[]) => void
  apply: (code: string, line: number) => void
}
type Candidate = { title: string; source: string; project?: Project; prompt?: string }
export function Composer({ draftKey, code, source, pics, setPics, apply }: Props) {
  const { message } = App.useApp()
  const key = draftKey + ':idea'
  const [options, setOptions] = useState<Options>(() => {
    try {
      const item = JSON.parse(localStorage.getItem(key) || 'null')
      if (typeof item?.description === 'string')
        return { ...item, description: requestText(item.description) }
    } catch {}
    return blank
  })
  const [expanded, toggle] = useState(!code.trim())
  const [editing, setEdit] = useState(false)
  const [revision, setRevision] = useState('')
  const [reading, busy] = useState(false)
  const [progress, update] = useState<Progress>()
  const [error, fail] = useState('')
  const [draft, preview] = useState<Candidate>()
  const [last, remember] = useState(() => localStorage.getItem(key + ':prompt') || '')
  const [full, show] = useState(false)
  const controller = useRef<AbortController>()
  const file = useRef<HTMLInputElement>(null)
  const changing = !!code.trim() && editing
  const idea = changing ? revision : options.description
  const prompt = makePrompt({ ...options, description: idea }, pics, changing)
  const shown = expanded ? prompt : last
  const locked = !!progress || reading

  useEffect(() => () => controller.current?.abort(), [])
  function change(patch: Partial<Options>) {
    const next = { ...options, ...patch }
    setOptions(next)
    fail('')
    if (!hasSecret(next.description)) {
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        message.warning('描述未能保存，仍可继续创作。')
      }
    }
  }
  function setIdea(value: string) {
    const text = requestText(value)
    if (text.length > 3500) {
      fail('请把要求精简到 3500 字以内。')
      return
    }
    fail('')
    if (changing) setRevision(text)
    else change({ description: text })
  }
  function finish(result: DraftResult, task: string, project?: Project) {
    if (project) {
      change(project.options)
      setPics(project.pics)
    }
    apply(result.code, result.focusLine)
    remember(task)
    try {
      localStorage.setItem(key + ':prompt', task)
    } catch {
      message.warning('请另存创作稿以保留本次提示词。')
    }
    setRevision('')
    setEdit(false)
    preview(undefined)
    toggle(false)
    show(false)
    fail('')
  }

  async function generate() {
    if (locked || controller.current) return
    if (hasSecret(idea)) {
      fail(secretHint)
      return
    }
    if (!idea.trim()) {
      fail('先写一句你想做的网站，或点选下方示例。')
      return
    }
    const action = new AbortController()
    controller.current = action
    fail('')
    update({ text: '正在连接校内模型…', characters: 0 })
    const before = code
    try {
      const result = await generateSite(
        prompt,
        pics,
        changing ? before : '',
        stableSeed,
        action.signal,
        update,
      )
      if (action.signal.aborted) return
      // 生成期间学生可能已继续编辑，使用最新内容判断，保证模型不能覆盖手写代码。
      if (current.current.trim() && result.code !== current.current) {
        preview({ title: '网页已生成 · 核对后使用', source: result.code, prompt })
      } else finish(result, prompt)
    } catch (e) {
      if (action.signal.aborted) return
      fail(e instanceof TypeError ? '生成服务暂时无法连接，请检查平台启动窗口。' : (e as Error).message)
    } finally {
      controller.current = undefined
      update(undefined)
    }
  }
  const current = useRef(code)
  current.current = code
  function save() {
    try {
      saveProject({ options, code, prompt: last, pics })
      message.success('已保存创作稿，包含代码、提示词和图片。')
    } catch (e) {
      message.error((e as Error).message)
    }
  }
  async function restore(f: File) {
    busy(true)
    try {
      const project = await openProject(f)
      preview({
        title: '复现创作稿 · 提示词、代码和图片',
        project,
        source: project.code,
        prompt: project.prompt,
      })
    } catch (e) {
      message.error(e instanceof SyntaxError ? '请选择平台保存的 .webwork 文件。' : (e as Error).message)
    } finally {
      busy(false)
    }
  }
  async function copy() {
    try {
      await copyText(shown)
      message.success('已复制提示词')
    } catch {
      show(true)
      message.info('请在提示词框中全选复制。')
    }
  }
  return (
    <section className={'composer paper ' + (expanded ? 'expanded' : 'compact')}>
      <div className="bar">
        <div className="ideaHead">
          <EditOutlined />
          <h2>描述生成网页</h2>
          <span className="modelTag">Qwen3 · 校内模型</span>
        </div>
        <div className="exchangeActions">
          {!expanded && last && (
            <Button type="text" onClick={() => show(!full)}>
              本次提示词
            </Button>
          )}
          <input
            type="file"
            aria-label="创作稿文件"
            ref={file}
            hidden
            accept=".webwork"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void restore(f)
              e.target.value = ''
            }}
          />
          {code.trim() && (
            <Button disabled={locked} onClick={save} icon={<SaveOutlined />}>
              保存创作稿
            </Button>
          )}
          <Button disabled={locked} onClick={() => file.current?.click()} icon={<FolderOpenOutlined />}>
            打开创作稿
          </Button>
          <Button
            disabled={locked}
            onClick={() => preview({ title: '导入 HTML', source: '' })}
            icon={<ImportOutlined />}
          >
            导入 HTML
          </Button>
          <Button
            type="text"
            disabled={locked}
            aria-expanded={expanded}
            onClick={() => {
              toggle(!expanded)
              show(false)
              setEdit(false)
            }}
            icon={expanded ? <UpOutlined /> : <DownOutlined />}
          >
            {expanded ? '收起' : '调整描述与图片'}
          </Button>
        </div>
      </div>
      {expanded && (
        <>
          <fieldset disabled={locked} className="creationFields">
            <div className="ideaGrid">
              <div className="briefInput">
                <div className="bar">
                  <label htmlFor="description">
                    {changing ? '想修改哪些地方？' : '你想做一个怎样的网站？'}
                  </label>
                  {!!code.trim() && (
                    <Segmented
                      disabled={locked}
                      size="small"
                      value={changing ? '继续修改' : '新建网页'}
                      options={['新建网页', '继续修改']}
                      onChange={(v) => {
                        setEdit(v === '继续修改')
                        show(false)
                        fail('')
                      }}
                    />
                  )}
                </div>
                <Input.TextArea
                  id="description"
                  disabled={locked}
                  autoSize={{ minRows: 3, maxRows: 8 }}
                  maxLength={3500}
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  onPaste={(e) => {
                    const raw = e.clipboardData.getData('text/plain')
                    if (raw !== requestText(raw)) {
                      e.preventDefault()
                      setIdea(raw)
                    }
                  }}
                  placeholder={
                    changing
                      ? '保留文字和图片，把标题改成橙色，再增加两个折叠问题。'
                      : '我想做一个关于介绍猫的网页'
                  }
                />
                <div className="presets">
                  <small>试试</small>
                  {(changing
                    ? [
                        ['手机布局', '保留所有内容，手机上改为单列，图片保持比例。'],
                        ['增加问答', '根据正文增加三个可以展开的问答。'],
                        ['精简注释', '保留内容，精简样式并为关键代码写中文注释。'],
                      ]
                    : samples
                  ).map(([label, text]) => (
                    <button
                      key={label}
                      onClick={() =>
                        changing ? setIdea(text) : change({ ...blank, description: text })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <Images pics={pics} set={setPics} code={source} reading={reading} setReading={busy} />
            </div>
            {!changing && (
              <div className="ideaSettings">
                <div className="ideaOption">
                  <b>版式</b>
                  <Segmented
                    aria-label="版式"
                    disabled={locked}
                    value={options.layout}
                    options={[...layouts]}
                    onChange={(layout) => change({ layout })}
                  />
                </div>
                <div className="ideaOption tones">
                  <b>配色</b>
                  <button
                    className="autoTone"
                    aria-pressed={options.color === '自动'}
                    onClick={() => change({ color: '自动' })}
                  >
                    自动
                  </button>
                  {palettes.map((p) => (
                    <Tooltip key={p.name} title={p.name}>
                      <button
                        className="tone"
                        aria-label={p.name}
                        aria-pressed={options.color === p.name}
                        style={{ backgroundColor: p.accent }}
                        onClick={() => change({ color: p.name })}
                      >
                        {options.color === p.name && <CheckOutlined />}
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>
            )}
          </fieldset>
        </>
      )}
      {((expanded && prompt) || (!expanded && last && full)) && (
        <div className="promptBox">
          <div className="bar">
            <button
              type="button"
              className="promptToggle"
              onClick={() => show(!full)}
              aria-expanded={full}
            >
              {full ? <UpOutlined /> : <DownOutlined />} {expanded ? '生成提示词' : '本次提示词'}
            </button>
            {!full && <span>{shown.replace(/\n/g, ' ')}</span>}
            <Button type="text" size="small" icon={<CopyOutlined />} onClick={copy}>
              复制提示词
            </Button>
          </div>
          {full && (
            <Input.TextArea
              aria-label="完整提示词"
              value={shown}
              readOnly
              autoSize={{ minRows: 3, maxRows: 9 }}
            />
          )}
        </div>
      )}
      {expanded && (
        <>
          <div className="creationGo">
            <small>生成 HTML 和 CSS 后可直接预览。照片按编号放入网页，不发送给模型。</small>
            {progress ? (
              <Button danger icon={<StopOutlined />} onClick={() => controller.current?.abort()}>
                停止生成
              </Button>
            ) : (
              <Button
                type="primary"
                size="large"
                icon={<ThunderboltOutlined />}
                onClick={generate}
                loading={reading}
              >
                {changing ? '生成修改稿' : '生成网页'}
              </Button>
            )}
          </div>
          {progress && (
            <div className="streamPanel">
              <div role="status">
                <Spin size="small" />{' '}
                {progress.characters
                  ? '正在编写网页 · 已生成 ' + progress.characters + ' 字符'
                  : progress.text}
              </div>
              {progress.characters > 0 && <pre>{progress.text}</pre>}
            </div>
          )}
          {error && (
            <div role="alert" className="importIssue">
              {error}
            </div>
          )}
        </>
      )}
      {draft && (
        <ImportDialog
          title={draft.title}
          example={draft.source}
          code={code}
          pics={draft.project?.pics || pics}
          originalPics={pics}
          restore={!!draft.project}
          accept={(result) => finish(result, draft.prompt || '', draft.project)}
          close={() => preview(undefined)}
        />
      )}
    </section>
  )
}
