// 本地创作表单。描述与选择按任务保存；图片在正式提交前只存在当前浏览器。
import { useState } from 'react'
import { App, Button, Input, Segmented, Tooltip, Checkbox } from 'antd'
import {
  EditOutlined,
  ImportOutlined,
  EyeOutlined,
  FormOutlined,
  RightOutlined,
  DownOutlined,
  UpOutlined,
  ThunderboltOutlined,
  CheckOutlined,
} from '@ant-design/icons'
import type { Picture } from '../lib/assets'
import { generate, layouts, palettes, samples, Options } from '../lib/generator'
import { makeBrief, hasSecret, secretHint, type DraftResult } from '../lib/exchange'
import { BriefDialog, ImportDialog } from './Exchange'
import solar from '../examples/solar.html?raw'
import { Images } from './Images'

type Props = {
  draftKey: string
  code: string
  source: string
  pics: Picture[]
  setPics: (v: Picture[]) => void
  apply: (code: string, line: number) => void
}
export function Composer({ draftKey, code, source, pics, setPics, apply }: Props) {
  const { message, modal } = App.useApp()
  const key = draftKey + ':idea'
  const [expanded, toggle] = useState(!code.trim())
  const [reading, setReading] = useState(false)
  const [brief, setBrief] = useState('')
  const [draft, showImport] = useState<{ title: string; source: string }>()
  const importFile = () => showImport({ title: '导入 HTML', source: '' })
  const [method, setMethod] = useState('本地生成')
  const [revise, editing] = useState(false)
  const [revision, setRevision] = useState('')
  const [include, attach] = useState(false)
  const agent = method === '方舟创作'
  const changing = agent && revise && !!code.trim()
  const [last, setLast] = useState('')
  const [options, setOptions] = useState<Options>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (saved && typeof saved.description === 'string') return saved
    } catch {}
    return { description: '', color: '自动', layout: '自动' }
  })
  function change(patch: Partial<Options>) {
    const next = { ...options, ...patch }
    setOptions(next)
    if (hasSecret(next.description)) return
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      message.warning('描述未能保存，可继续生成网页')
    }
  }
  function openAgent() {
    setMethod('方舟创作')
    editing(Boolean(code.trim()))
    toggle(true)
    attach(false)
  }
  function acceptImport(r: DraftResult) {
    apply(r.code, r.focusLine)
    setLast(r.title + (draft?.source ? ' · 已应用' : ' · 已导入'))
    showImport(undefined)
    setRevision('')
    attach(false)
    editing(false)
    toggle(false)
  }
  function make(preview = false) {
    try {
      if (agent) {
        setBrief(makeBrief(options, pics, changing ? revision : null, changing && include ? code : ''))
        return
      }
      if (hasSecret(options.description)) throw Error(secretHint)
      const result = generate(options, pics)
      if (preview) {
        showImport({ title: '预览本地草稿', source: result.code })
        return
      }
      function accept() {
        apply(result.code, result.focusLine)
        setLast(result.title + ' · ' + result.color + ' · ' + result.layout)
        toggle(false)
      }
      if (code.trim() && code !== result.code) {
        modal.confirm({
          title: '用新网页替换编辑器中的代码？',
          content: '已提交的作品不会改变。替换后可用编辑器的撤销按钮找回原代码。',
          okText: '替换代码',
          cancelText: '继续编辑',
          onOk: accept,
        })
      } else accept()
    } catch (e) {
      message.warning((e as Error).message)
    }
  }
  return (
    <section className={'composer paper ' + (expanded ? 'expanded' : 'compact')}>
      <div className="bar">
        <div className="ideaHead">
          <EditOutlined />
          <h2>描述生成网页</h2>
          {expanded ? (
            <Segmented
              className="exchangeMode"
              aria-label="创作方式"
              value={method}
              options={['本地生成', '方舟创作']}
              onChange={(m) => (m === '方舟创作' ? openAgent() : setMethod(m))}
            />
          ) : (
            <small className="lastDraft">{last || '保留现有代码，随时调整描述'}</small>
          )}
        </div>
        <div className="exchangeActions">
          {!expanded && (
            <Button type="text" onClick={openAgent} icon={<FormOutlined />}>
              方舟修改
            </Button>
          )}
          <Button onClick={() => importFile()} disabled={reading} icon={<ImportOutlined />}>
            导入 HTML
          </Button>
          <Button
            type="text"
            aria-expanded={expanded}
            onClick={() => {
              if (!expanded) setMethod('本地生成')
              toggle(!expanded)
            }}
            icon={expanded ? <UpOutlined /> : <DownOutlined />}
          >
            {expanded ? '收起' : '调整描述与图片'}
          </Button>
        </div>
      </div>
      <div hidden={!expanded}>
        {agent && (
          <div className="toolRoute">
            <span>
              <b>1</b> 在这里准备提示词
            </span>
            <RightOutlined />
            <span>
              <b>2</b> 用个人编程工具生成
            </span>
            <RightOutlined />
            <span>
              <b>3</b> 导入网页并核对效果
            </span>
          </div>
        )}
        <div className="ideaGrid">
          <div className="briefInput">
            <div className="bar">
              <label htmlFor="description">
                {changing ? '这次想改哪里？' : '你想做一个怎样的网站？'}
              </label>
              {agent && !!code.trim() && (
                <Segmented
                  size="small"
                  value={changing ? '继续修改' : '新建网页'}
                  options={['新建网页', '继续修改']}
                  onChange={(v) => editing(v === '继续修改')}
                />
              )}
            </div>
            <Input.TextArea
              id="description"
              autoSize={{ minRows: 4, maxRows: 8 }}
              maxLength={3500}
              value={changing ? revision : options.description}
              onChange={(e) =>
                changing ? setRevision(e.target.value) : change({ description: e.target.value })
              }
              placeholder={
                changing
                  ? '例如：保留文字和照片，把活动安排改成可展开的问答，手机上用单列。'
                  : '例如：做一个绿色相册《校园植物图鉴》。介绍：一起来认识树叶。图注：银杏、枫树。'
              }
            />
            {changing ? (
              <>
                <div className="presets">
                  <small>试试</small>
                  {['优化手机布局', '增加折叠问答', '精简并注释代码'].map((label, i) => (
                    <button
                      key={label}
                      onClick={() =>
                        setRevision(
                          [
                            '保留现有内容，在手机上改为单列布局，图片自适应，避免左右滚动。',
                            '根据正文补充三组能点击展开的问答，用 details 和 summary 实现。',
                            '保留网页效果，简化 CSS，给关键标签和样式添加适合初学者阅读的中文注释。',
                          ][i],
                        )
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Checkbox checked={include} onChange={(e) => attach(e.target.checked)}>
                  附上当前源码，便于在新对话中修改
                </Checkbox>
              </>
            ) : (
              <div className="presets">
                <small>试试</small>
                {samples.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => change({ description: s.text, color: '自动', layout: '自动' })}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Images pics={pics} set={setPics} code={source} reading={reading} setReading={setReading} />
        </div>
        <div className="ideaSettings">
          {changing ? (
            <small>未附源码时，请回到生成原作的对话中修改。</small>
          ) : (
            <>
              <div className="ideaOption">
                <b>版式</b>
                <Segmented
                  aria-label="版式"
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
                      style={{ backgroundColor: p.name === '夜空' ? p.paper : p.accent }}
                      onClick={() => change({ color: p.name })}
                    >
                      {options.color === p.name && <CheckOutlined />}
                    </button>
                  </Tooltip>
                ))}
              </div>
            </>
          )}
          <div className="generateActions">
            {!agent && (
              <Button size="large" disabled={reading} onClick={() => make(true)} icon={<EyeOutlined />}>
                预览草稿
              </Button>
            )}
            <Button
              type="primary"
              size="large"
              icon={agent ? <FormOutlined /> : <ThunderboltOutlined />}
              onClick={() => make()}
              loading={reading}
            >
              {agent ? '准备提示词' : '生成网页'}
            </Button>
          </div>
        </div>
        <div className="ideaHelp">
          <button
            className="trySolar"
            onClick={() => showImport({ title: '互动示例 · 太阳系图鉴', source: solar })}
            disabled={reading}
          >
            体验太阳系图鉴
          </button>
          <small>
            {agent
              ? '仅在本机整理文字，图片按序编号。请在支持 Agent Plan 的工具中使用个人套餐，勿在此输入密钥。'
              : '用《书名号》指定标题。输入“问答：问题|答案”可生成折叠内容。未提交的图片刷新后需重选。'}
          </small>
        </div>
      </div>
      {!!brief && (
        <BriefDialog
          value={brief}
          close={() => setBrief('')}
          openImport={() => {
            setBrief('')
            importFile()
          }}
        />
      )}
      {draft && (
        <ImportDialog
          title={draft.title}
          example={draft.source}
          code={code}
          pics={pics}
          accept={acceptImport}
          close={() => showImport(undefined)}
        />
      )}
    </section>
  )
}
