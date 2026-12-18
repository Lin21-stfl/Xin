// 教师登录、批改队列、单份作品的评级与退回。
import { useState, useEffect } from 'react'
import { Checks } from '../components/Checks'
import { Workspace } from '../components/Workspace'
import { Picture, pictures } from '../lib/assets'
import { download } from '../lib/csv'
import { Button, Input, Radio, Select, Empty, Spin } from 'antd'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { Work, Filters, Task, Room, dateText, ns, demo, grades, statusText } from '../lib/model'
import { api } from '../lib/api'
import { useAction } from '../lib/ui'
export function Login() {
  const { run, busy } = useAction(),
    nav = useNavigate()
  const [account, setAccount] = useState(''),
    [password, setPassword] = useState('')
  return (
    <form
      className="paper small"
      onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          const token = await api.login(account, password)
          setPassword('')
          sessionStorage.setItem(ns + 'teacher', token)
          nav('/teacher/submissions')
        })
      }}
    >
      <h1>教师登录</h1>
      {location.search.includes('expired') && <p>登录已失效，请重新登录</p>}
      {demo ? (
        <p>仅演示本浏览器的数据，无需真实教师凭证。</p>
      ) : (
        <>
          <label htmlFor="account">教师账号</label>
          <Input
            id="account"
            autoComplete="off"
            value={account}
            required
            onChange={(e) => setAccount(e.target.value)}
          />
          <label htmlFor="password">密码</label>
          <Input.Password
            id="password"
            autoComplete="off"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </>
      )}
      <Button type="primary" loading={busy} block size="large" htmlType="submit">
        {demo ? '进入模拟教师端' : '登录'}
      </Button>
    </form>
  )
}
const filterKey = ns + 'filters'
export function Inbox() {
  const [works, set] = useState<Work[]>([]),
    { run, busy } = useAction(),
    [rooms, setRooms] = useState<Room[]>([]),
    [tasks, setTasks] = useState<Task[]>([])
  const [f, filter] = useState<Filters>(() => JSON.parse(sessionStorage.getItem(filterKey) || '{}'))
  const [applied, apply] = useState(f)
  async function load(query: Filters) {
    const rows = await api.list(query)
    set(rows)
    apply(query)
    sessionStorage.setItem(filterKey, JSON.stringify(query))
    sessionStorage.setItem(ns + 'queue', JSON.stringify(rows.map((w) => w.id)))
  }
  useEffect(() => {
    void run(async () => {
      setRooms(await api.classes())
      setTasks(await api.allTasks())
      await load(f)
    })
  }, [])
  return (
    <section>
      <div className="bar">
        <h1>作品批改</h1>
        <Button
          disabled={busy || !works.length}
          onClick={() => run(async () => download(await api.csv(applied)))}
        >
          导出 CSV
        </Button>
      </div>
      <form
        className="paper actions"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => load(f))
        }}
      >
        <Select
          allowClear
          placeholder="全部班级"
          value={f.class_id}
          onChange={(class_id) => filter({ ...f, class_id })}
          options={rooms.map((r) => ({ value: r.id, label: r.name }))}
        />
        <Select
          allowClear
          placeholder="全部任务"
          value={f.assignment_id}
          onChange={(assignment_id) => filter({ ...f, assignment_id })}
          options={tasks.map((t) => ({ value: t.id, label: t.title }))}
        />
        <Select
          allowClear
          placeholder="全部状态"
          value={f.status}
          onChange={(status) => filter({ ...f, status })}
          options={Object.entries(statusText).map(([value, label]) => ({ value, label }))}
        />
        <Input
          allowClear
          placeholder="学生姓名"
          maxLength={32}
          value={f.name}
          onChange={(e) => filter({ ...f, name: e.target.value })}
        />
        <Button type="primary" htmlType="submit" loading={busy}>
          筛选
        </Button>
        <Button
          onClick={() => {
            filter({})
            void run(() => load({}))
          }}
        >
          重置
        </Button>
      </form>
      <div className="paper queue">
        <b>共 {works.length} 份作品</b>
        {!works.length && !busy && <Empty description="当前筛选下还没有作品" />}
        {works.map((w) => (
          <article className="row" key={w.id}>
            <div>
              <b>{w.student_name}</b>
              <p>{w.class_name}</p>
            </div>
            <div>
              {w.title}
              <p>
                {dateText(w.submitted_at)} · 第 {w.submit_count} 次
              </p>
            </div>
            <span className={w.status}>
              {statusText[w.status]} {w.grade}
            </span>
            <Link to={'/teacher/submission/' + w.id}>查看作品</Link>
          </article>
        ))}
      </div>
    </section>
  )
}
export function Review() {
  const id = Number(useParams().id)
  return <ReviewItem key={id} id={id} />
}
function ReviewItem({ id }: { id: number }) {
  const [w, set] = useState<Work>(),
    [grade, g] = useState(''),
    [text, t] = useState(''),
    [pics, setPics] = useState<Picture[]>([])
  const { run, busy, message } = useAction(),
    nav = useNavigate()
  const ids: number[] = JSON.parse(sessionStorage.getItem(ns + 'queue') || '[]'),
    index = ids.indexOf(id)
  useEffect(() => {
    void run(async () => {
      const item = await api.detail(id)
      set(item)
      g(item.grade)
      t(item.comment || item.return_reason)
      setPics(await pictures(item.assets))
    })
  }, [id])
  if (!w) return busy ? <Spin /> : <Link to="/teacher/submissions">返回批改列表</Link>
  const decide = (back: boolean) =>
    run(async () => {
      if (back && !text.trim()) throw Error('请填写退回原因')
      if (!back && !grade) throw Error('请选择等级')
      await api.review(
        id,
        { grade: back ? '' : grade, comment: back ? '' : text, return_reason: back ? text.trim() : '' },
        w.submit_count,
      )
      message.success(back ? '作品已退回' : '评分已保存')
      nav('/teacher/submissions')
    })
  return (
    <section>
      <div className="bar">
        <h1>
          {w.student_name} · {w.title}
        </h1>
        <div className="actions">
          <Button disabled={index <= 0} onClick={() => nav('/teacher/submission/' + ids[index - 1])}>
            上一份
          </Button>
          <Link to="/teacher/submissions">批改列表</Link>
          <Button
            disabled={index < 0 || index >= ids.length - 1}
            onClick={() => nav('/teacher/submission/' + ids[index + 1])}
          >
            下一份
          </Button>
        </div>
      </div>
      <p className="meta">
        {w.class_name} · {dateText(w.submitted_at)} · 第 {w.submit_count} 次 · {statusText[w.status]}
      </p>
      <Workspace code={w.html_content} pics={pics} />
      <div className="grading">
        <Checks items={w.check_result} version={w.checker_version} />
        <section className="paper stack">
          <h2>评分与反馈</h2>
          <Radio.Group value={grade} onChange={(e) => g(e.target.value)} options={grades} />
          <Input.TextArea
            rows={3}
            maxLength={2000}
            placeholder="评语或退回原因"
            value={text}
            onChange={(e) => t(e.target.value)}
          />
          <div className="actions">
            <Button type="primary" loading={busy} onClick={() => decide(false)}>
              保存评分
            </Button>
            <Button danger disabled={busy} onClick={() => decide(true)}>
              退回修改
            </Button>
          </div>
        </section>
      </div>
    </section>
  )
}
