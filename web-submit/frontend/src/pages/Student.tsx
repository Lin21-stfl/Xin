// 学生首页和入班表单，浏览器身份与教师会话各自独立。
import { useEffect, useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { checkHtml, VERSION } from '../lib/checker'
import { Checks } from '../components/Checks'
import { Picture, pictures } from '../lib/assets'
import { Workspace, Preview } from '../components/Workspace'
import { Images } from '../components/Images'
import { Button, Input, Select, Modal, Alert, Spin } from 'antd'
import {
  ArrowRightOutlined,
  UserOutlined,
  KeyOutlined,
  SwapOutlined,
  CodeOutlined,
  PictureOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { student, ns, demo, identity, dateText, Work, Task, statusText } from '../lib/model'
import { sampleCode } from '../lib/demo'
import { api } from '../lib/api'
import { useAction } from '../lib/ui'
export function Switch() {
  const nav = useNavigate()
  return (
    <Button
      type="text"
      icon={<SwapOutlined />}
      onClick={() => {
        localStorage.removeItem(ns + 'student')
        nav('/join')
      }}
    >
      切换身份
    </Button>
  )
}
export function Home() {
  const [code, setCode] = useState(''),
    [name, setName] = useState(''),
    [room, setRoom] = useState<{ id: number; name: string }>()
  const me = student(),
    nav = useNavigate(),
    { run, busy } = useAction()
  const join = () =>
    run(async () => {
      if (!/^[A-Za-z0-9]{8}$/.test(code)) throw Error('请输入 8 位邀请码，注意大小写')
      if (!room) {
        setRoom(await api.lookup(code))
        return
      }
      if (!name.trim()) throw Error('请填写姓名')
      const s = await api.join(code, name.trim(), identity(name.trim(), room.id))
      localStorage.setItem(ns + 'student', JSON.stringify(s))
      nav('/submit')
    })
  return (
    <div className="home">
      <section className="hero">
        <div className="cover">
          <div className="coverText">
            <span className="subject">信息科技课堂</span>
            <h1>我的网页作品</h1>
            <p>粘贴 HTML，预览网页，把作品交给老师。</p>
          </div>
          <img src="/campus.svg" alt="纸飞机飞过校园钟楼的钢笔画" />
        </div>
        <form
          className="join"
          onSubmit={(e) => {
            e.preventDefault()
            void join()
          }}
        >
          {me ? (
            <>
              <h2>欢迎回来，{me.name}</h2>
              <p>{me.class_name}</p>
              <Button type="primary" size="large" block onClick={() => nav('/submit')}>
                继续创作 <ArrowRightOutlined />
              </Button>
              <Switch />
            </>
          ) : (
            <>
              <h2>{room ? '确认班级' : '加入班级'}</h2>
              {room ? (
                <>
                  <p>
                    {room.name}{' '}
                    <Button size="small" type="link" onClick={() => setRoom(undefined)}>
                      重新选择
                    </Button>
                  </p>
                  <label htmlFor="name">你的姓名</label>
                  <Input
                    id="name"
                    prefix={<UserOutlined />}
                    size="large"
                    autoFocus
                    maxLength={32}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="请输入真实姓名"
                  />
                </>
              ) : (
                <>
                  <p>使用老师提供的 8 位邀请码进入课堂。</p>
                  <label htmlFor="code">班级邀请码</label>
                  <Input
                    id="code"
                    size="large"
                    prefix={<KeyOutlined />}
                    value={code}
                    autoCapitalize="off"
                    spellCheck={false}
                    onChange={(e) => setCode(e.target.value.trim())}
                    placeholder="区分大小写"
                    maxLength={8}
                  />
                </>
              )}
              <Button type="primary" size="large" block htmlType="submit" loading={busy}>
                {room ? '进入工作台' : '下一步'} <ArrowRightOutlined />
              </Button>
              {demo && !room && (
                <div className="demoTip">
                  演示邀请码{' '}
                  <Button type="link" size="small" onClick={() => setCode(sampleCode())}>
                    {sampleCode()}
                  </Button>
                </div>
              )}
            </>
          )}
        </form>
      </section>
      <section className="guide">
        <div>
          <CodeOutlined />
          <div>
            <b>粘贴代码</b>
            <p>把写好的 HTML 放进编辑器</p>
          </div>
        </div>
        <div>
          <PictureOutlined />
          <div>
            <b>补图与预览</b>
            <p>添加同名图片，查看页面效果</p>
          </div>
        </div>
        <div>
          <SendOutlined />
          <div>
            <b>检查与提交</b>
            <p>提交后在「我的提交」查看反馈</p>
          </div>
        </div>
      </section>
    </div>
  )
}
export function Submit() {
  const [data, setData] = useState<{ tasks: Task[]; works: Work[] }>(),
    [id, setId] = useState(0)
  const { run } = useAction(),
    me = student()!
  useEffect(() => {
    void run(async () => {
      const [tasks, works] = await Promise.all([api.tasks(), api.me()])
      const query = new URLSearchParams(location.search).get('task')
      setId(query !== null && tasks.some((t) => t.id === Number(query)) ? Number(query) : tasks[0].id)
      setData({ tasks, works })
    })
  }, [])
  if (!data)
    return (
      <div className="paper">
        正在读取任务。若身份失效，请重新入班。 <Switch />
      </div>
    )
  const task = data.tasks.find((t) => t.id === id)!
  return (
    <section>
      <div className="bar">
        <h1>提交作品</h1>
        <div className="actions">
          {me.class_name} · {me.name}
          <Switch />
        </div>
      </div>
      <div className="paper brief">
        <div className="bar">
          <Select
            aria-label="选择任务"
            value={id}
            onChange={setId}
            options={data.tasks.map((t) => ({ value: t.id, label: t.title }))}
          />
          <small>截止时间　{dateText(task.due_at)}</small>
        </div>
        <p>{task.description}</p>
      </div>
      <Desk key={id} id={id} old={data.works.find((w) => w.assignment_id === id)} />
    </section>
  )
}
function Desk({ id, old }: { id: number; old?: Work }) {
  const key = ns + 'draft:' + student()!.id + ':' + id
  const locked = old?.status === 'graded'
  const [code, setCode] = useState(
    () => (!locked ? localStorage.getItem(key) : null) ?? old?.html_content ?? '',
  )
  const [saved, mark] = useState(''),
    [pics, setPics] = useState<Picture[]>([]),
    [ready, setReady] = useState(!old)
  const { run, busy, message } = useAction(),
    nav = useNavigate()
  useEffect(() => {
    if (old)
      void run(async () => {
        setPics(await pictures(old.assets))
        setReady(true)
      })
  }, [])
  useEffect(() => {
    if (locked) return
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(key, code)
        mark('代码草稿已保存')
      } catch {
        mark('草稿保存失败，请备份代码')
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [code])
  const [source, setSource] = useState(code)
  useEffect(() => {
    const t = setTimeout(() => setSource(code), 450)
    return () => clearTimeout(t)
  }, [code])
  function check(s: string) {
    try {
      return checkHtml(
        s,
        pics.map((p) => p.name),
      )
    } catch {
      return [{ group: '检查', level: '提醒' as const, text: '本次检查未完成，仍可提交' }]
    }
  }
  const results = useMemo(() => check(source), [source, pics])
  function submit() {
    void run(async () => {
      if (!code.trim()) throw Error('请先填写作品代码')
      await api.submit(
        { assignment_id: id, html_content: code, check_result: check(code), checker_version: VERSION },
        pics.flatMap((p) => (p.file ? [p.file] : [])),
        pics.filter((p) => !p.file).map((p) => p.name),
      )
      localStorage.removeItem(key)
      message.success('作品已提交')
      nav('/me')
    })
  }
  return (
    <div className="desk">
      {old && !ready && !busy && <Alert type="warning" message="图片未载入，请刷新后再提交。" />}
      {old?.return_reason && (
        <Alert showIcon type="warning" message={'退回原因　' + old.return_reason} />
      )}
      {locked && (
        <Alert type="info" showIcon message={'已批改，作品已锁定　' + old.grade + '　' + old.comment} />
      )}
      <Workspace
        code={code}
        pics={pics}
        onEdit={
          locked
            ? undefined
            : (v) => {
                setCode(v)
                mark('正在保存…')
              }
        }
      />
      {!locked && ready && <Images pics={pics} set={setPics} code={source} />}
      <Checks
        items={locked ? old!.check_result : results}
        version={locked ? old!.checker_version : VERSION}
      />
      <div className="bar submitbar">
        <small>
          {old ? '上次提交 ' + dateText(old.submitted_at) + '　' : ''}
          {locked ? '只读' : saved}
        </small>
        <Button
          type="primary"
          size="large"
          icon={<SendOutlined />}
          onClick={submit}
          disabled={locked || !ready}
          loading={busy}
        >
          {old ? '重新提交' : '提交作品'}
        </Button>
      </div>
    </div>
  )
}
export function MyWorks() {
  const [works, set] = useState<Work[]>([]),
    { run, busy } = useAction()
  const [view, open] = useState<{ work: Work; pics: Picture[] }>()
  useEffect(() => {
    void run(async () => set(await api.me()))
  }, [])
  return (
    <section>
      <div className="bar">
        <h1>我的提交</h1>
        <div>
          {student()?.name} <Switch />
        </div>
      </div>
      {busy && <Spin />}
      {!busy && !works.length && (
        <div className="paper">
          还没有提交。 <Link to="/submit">开始创作</Link>
        </div>
      )}
      {works.map((w) => (
        <article className="paper stack" key={w.id}>
          <div className="bar">
            <h2>{w.title}</h2>
            <b className={'status ' + w.status}>{statusText[w.status]}</b>
          </div>
          <p>
            {dateText(w.submitted_at)} · 第 {w.submit_count} 次提交
          </p>
          {w.grade && <b>等级　{w.grade}</b>}
          {w.comment && <p>评语　{w.comment}</p>}
          {w.return_reason && <p>退回原因　{w.return_reason}</p>}
          <div className="actions">
            <Button onClick={() => run(async () => open({ work: w, pics: await pictures(w.assets) }))}>
              查看预览
            </Button>
            {w.status !== 'graded' && <Link to={'/submit?task=' + w.assignment_id}>修改作品</Link>}
          </div>
        </article>
      ))}
      <Modal
        title={view?.work.title}
        open={!!view}
        onCancel={() => open(undefined)}
        footer={null}
        width={900}
        destroyOnClose
      >
        {view && <Preview code={view.work.html_content} pics={view.pics} />}
      </Modal>
    </section>
  )
}
