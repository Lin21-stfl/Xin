// 讲解面板只改变编辑器选区，不会向学生源码添加任何批注。
import { useEffect, useRef, useState } from 'react'
import {
  DownOutlined,
  UpOutlined,
  ReadOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from '@ant-design/icons'
import type { Lesson } from '../lib/lesson'

type Props = { lesson: Lesson; go: (line: number) => void; focus: (offset: number) => void }
export default function LineNote({ lesson, go, focus }: Props) {
  const { line, total, pieces, active } = lesson
  const current = pieces[active]
  const [open, setOpen] = useState(true)
  const scroll = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const box = scroll.current,
      chip = selected.current
    if (box && chip) {
      const left = chip.offsetLeft,
        right = left + chip.offsetWidth
      if (left < box.scrollLeft || right > box.scrollLeft + box.clientWidth)
        box.scrollLeft = Math.max(0, left - 24)
    }
  }, [lesson, open])
  return (
    <section className="lineNote" aria-label="代码讲解">
      <div className="noteBar">
        <button className="toggleNote" aria-expanded={open} onClick={() => setOpen(!open)}>
          <ReadOutlined /> 逐行讲解 {open ? <DownOutlined /> : <UpOutlined />}
        </button>
        <div className="lineNav">
          <button title="上一行" aria-label="上一行" disabled={line === 1} onClick={() => go(line - 1)}>
            <ArrowUpOutlined />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              go(Number(new FormData(e.currentTarget).get('line')))
            }}
          >
            第
            <input
              key={line}
              aria-label="跳转到行"
              title="输入行号，按回车跳转"
              name="line"
              required
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={7}
              defaultValue={line}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={(e) => (e.currentTarget.value = String(line))}
            />
            行 <span>/ {total}</span>
          </form>
          <button
            title="下一行"
            aria-label="下一行"
            disabled={line === total}
            onClick={() => go(line + 1)}
          >
            <ArrowDownOutlined />
          </button>
        </div>
      </div>
      {open && (
        <>
          <div className="fragments" ref={scroll}>
            {pieces.map((p, i) => (
              <button
                key={i}
                ref={i === active ? selected : null}
                aria-label={'讲解 ' + p.label}
                aria-pressed={i === active}
                onClick={() => focus(p.from)}
                title={p.label}
              >
                {p.color && <i style={{ backgroundColor: p.color }} />}
                {p.label}
              </button>
            ))}
          </div>
          <div className="noteText" aria-live="polite" key={line + '-' + active}>
            {current.meaning}
            {current.pair && current.pair !== line && (
              <button onClick={() => go(current.pair!)}>对应第 {current.pair} 行 ↗</button>
            )}
            {current.tip && <div>{current.tip}</div>}
          </div>
        </>
      )}
    </section>
  )
}
