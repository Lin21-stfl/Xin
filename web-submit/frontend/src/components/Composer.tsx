// 本地创作表单。描述与选择按任务保存；图片在正式提交前只存在当前浏览器。
import { useState } from 'react'
import { App, Button, Input, Segmented, Tooltip } from 'antd'
import {
  EditOutlined,
  DownOutlined,
  UpOutlined,
  ThunderboltOutlined,
  CheckOutlined,
} from '@ant-design/icons'
import type { Picture } from '../lib/assets'
import { generate, layouts, palettes, samples, Options } from '../lib/generator'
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
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      message.warning('描述未能保存，可继续生成网页')
    }
  }
  function make() {
    try {
      const result = generate(options, pics)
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
          <small>
            {expanded ? '离线生成，未提交的图片刷新后需重选' : last || '保留现有代码，随时调整描述'}
          </small>
        </div>
        <Button
          type="text"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
          icon={expanded ? <UpOutlined /> : <DownOutlined />}
        >
          {expanded ? '收起' : '调整描述与图片'}
        </Button>
      </div>
      <div hidden={!expanded}>
        <div className="ideaGrid">
          <div className="briefInput">
            <label htmlFor="description">你想做一个怎样的网站？</label>
            <Input.TextArea
              id="description"
              autoSize={{ minRows: 4, maxRows: 8 }}
              maxLength={3500}
              value={options.description}
              onChange={(e) => change({ description: e.target.value })}
              placeholder="例如：做一个绿色相册《校园植物图鉴》。介绍：一起来认识树叶。图注：银杏、枫树。"
            />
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
          </div>
          <Images pics={pics} set={setPics} code={source} reading={reading} setReading={setReading} />
        </div>
        <div className="ideaSettings">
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
          <Button
            type="primary"
            size="large"
            icon={<ThunderboltOutlined />}
            onClick={make}
            loading={reading}
          >
            生成网页
          </Button>
        </div>
        <div className="ideaHelp">
          <small>
            用《书名号》指定标题。可分行写介绍、正文、图注、列表、时间、地点和表格。点击生成的代码，查看逐行讲解。
          </small>
        </div>
      </div>
    </section>
  )
}
