// 学生首页和入班表单，浏览器身份与教师会话各自独立。
import { useEffect, useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { checkHtml, VERSION } from '../lib/checker'
import { Checks } from '../components/Checks'
import { Picture, pictures } from '../lib/assets'
import { Workspace, Preview } from '../components/Workspace'
import { Composer } from '../components/Composer'
import '../styles/studio.css'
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
import { student, ns, identity, dateText, Work, Task, statusText } from '../lib/model'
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
            <p>描述你的想法，上传图片，边看网页边学代码。</p>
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
              {!room && (
                <Link className="tryLink" to="/studio">
                  先试做一个网页
                </Link>
              )}
            </>
          )}
        </form>
      </section>
      <section className="guide">
        <div>
          <CodeOutlined />
          <div>
            <b>描述或写代码</b>
            <p>写下想法，或粘贴自己的 HTML</p>
          </div>
        </div>
        <div>
          <PictureOutlined />
          <div>
            <b>生成与讲解</b>
            <p>上传图片，点击代码逐行学习</p>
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
        <h1>网页创作</h1>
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
// 试做作品只在本标签页内传递，入班后由学生确认导入目标任务。
let trial: { code: string; pics: Picture[] } | undefined
export function Studio() {
  return (
    <section>
      <div className="studioTitle">
        <h1>网页创作</h1>
        <p>试做区 · 可以先创作，加入班级后再提交。</p>
      </div>
      <Desk guest id={0} />
    </section>
  )
}
function Desk({ id, old, guest = false }: { id: number; old?: Work; guest?: boolean }) {
  const key = ns + (guest ? 'trial' : 'draft:' + student()!.id + ':' + id)
  const [pending, showPending] = useState(!!trial?.code.trim() && !guest)
  const [jump, setJump] = useState<{ line: number }>()
  const [insert, setInsert] = useState<{ line: number }>()
  function apply(code: string, line: number) {
    setCode(code)
    setSource(code)
    setInsert({ line })
  }
  const locked = old?.status === 'graded'
  const [code, setCode] = useState(
    () =>
      (guest ? trial?.code : undefined) ??
      (!locked ? localStorage.getItem(key) : null) ??
      old?.html_content ??
      '',
  )
  const [saved, mark] = useState(''),
    [pics, setPics] = useState<Picture[]>(guest && trial ? trial.pics : []),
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
  useEffect(() => {
    if (guest) trial = { code, pics }
  }, [guest, code, pics])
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
      {pending && trial && (
        <Alert
          type="info"
          message="试做区作品尚未导入"
          description="选择任务后可导入提示词、代码和图片，会替换当前编辑内容，提交前不会改变已交作品。"
          action={
            <div className="actions">
              <Button
                disabled={!ready || locked}
                onClick={() => {
                  if (trial) {
                    apply(trial.code, 1)
                    setPics(trial.pics)
                    // 将描述和提示词一并转交目标任务，随后重建创作面板，避免沿用另一份草稿。
                    try {
                      for (const suffix of [':idea', ':idea:prompt']) {
                        const from = ns + 'trial' + suffix
                        const value = localStorage.getItem(from)
                        if (value !== null) localStorage.setItem(key + suffix, value)
                        else localStorage.removeItem(key + suffix)
                        localStorage.removeItem(from)
                      }
                    } catch {
                      message.warning('提示词未能保存，请检查浏览器存储空间。')
                    }
                    trial = undefined
                    showPending(false)
                    localStorage.removeItem(ns + 'trial')
                  }
                }}
              >
                导入试做作品
              </Button>
              <Button
                type="text"
                onClick={() => {
                  trial = undefined
                  showPending(false)
                }}
              >
                放弃导入
              </Button>
            </div>
          }
        />
      )}
      {!locked && ready && (
        <Composer
          key={String(pending)}
          draftKey={key}
          code={code}
          source={source}
          pics={pics}
          setPics={setPics}
          apply={apply}
        />
      )}
      <Workspace
        jump={jump}
        insert={insert}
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

      {code.trim() && (
        <Checks
          onLine={(line) => setJump({ line })}
          items={locked ? old!.check_result : results}
          version={locked ? old!.checker_version : VERSION}
        />
      )}
      <div className="bar submitbar">
        <small>
          {old ? '上次提交 ' + dateText(old.submitted_at) + '　' : ''}
          {locked ? '只读' : saved}
        </small>
        {guest ? (
          <Button
            size="large"
            disabled={!code.trim()}
            type="primary"
            onClick={() => {
              trial = { code, pics }
              nav('/join')
            }}
          >
            加入班级并带入作品
          </Button>
        ) : (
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
        )}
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
