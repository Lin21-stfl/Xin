// 班级名单与任务管理。已收到作品的任务只允许停用，避免误删成绩。
import { useState, useEffect } from 'react'
import { Button, Input, Modal, Popconfirm, Switch, Typography, Empty } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { api } from '../lib/api'
import { Room, Task, dateText } from '../lib/model'
import { useAction } from '../lib/ui'
export function Classes() {
  const [rooms, set] = useState<Room[]>([]),
    [name, input] = useState('')
  const { message, busy, run } = useAction()
  async function load() {
    set(await api.classes())
  }
  useEffect(() => {
    void run(load)
  }, [])
  return (
    <section>
      <h1>班级管理</h1>
      <form
        className="paper actions"
        onSubmit={(e) => {
          e.preventDefault()
          void run(async () => {
            await api.addRoom(name.trim())
            input('')
            await load()
            message.success('班级已创建')
          })
        }}
      >
        <Input
          aria-label="班级名称"
          required
          maxLength={60}
          value={name}
          placeholder="班级名称"
          onChange={(e) => input(e.target.value)}
        />
        <Button
          type="primary"
          icon={<PlusOutlined />}
          htmlType="submit"
          loading={busy}
          disabled={!name.trim()}
        >
          新建班级
        </Button>
      </form>
      {!rooms.length && !busy && <Empty description="先创建班级，再把邀请码发给学生" />}
      {rooms.map((r) => (
        <article className="paper stack" key={r.id}>
          <div className="bar">
            <h2>{r.name}</h2>
            <div className="actions">
              班级邀请码
              <Typography.Text className="invite" copyable={{ text: r.invite_code }}>
                {r.invite_code}
              </Typography.Text>
              <Popconfirm
                title="刷新后旧邀请码立即失效，确认刷新？"
                onConfirm={() =>
                  run(async () => {
                    await api.refresh(r.id)
                    await load()
                  })
                }
              >
                <Button icon={<ReloadOutlined />}>刷新邀请码</Button>
              </Popconfirm>
            </div>
          </div>
          <details>
            <summary>学生名单（{r.students.length}）</summary>
            <p>{r.students.map((x) => x.name).join('、') || '暂无学生加入'}</p>
          </details>
        </article>
      ))}
    </section>
  )
}
const blank: Task = { id: -1, title: '', description: '', due_at: null, is_active: true }
export function Assignments() {
  const [tasks, set] = useState<Task[]>([]),
    [item, edit] = useState<Task | null>(null)
  const { run, busy } = useAction()
  async function load() {
    set(await api.allTasks())
  }
  useEffect(() => {
    void run(load)
  }, [])
  const save = (t: Task) =>
    run(async () => {
      await api.saveTask(t)
      edit(null)
      await load()
    })
  return (
    <section>
      <div className="bar">
        <h1>任务管理</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => edit(blank)}>
          新建任务
        </Button>
      </div>
      {tasks.map((t) => (
        <article className="paper stack" key={t.id}>
          <div className="bar">
            <h2>{t.title}</h2>
            <span>{t.count} 份提交</span>
          </div>
          <p>{t.description}</p>
          <div className="bar">
            <small>截止时间　{dateText(t.due_at)}</small>
            {t.id > 0 ? (
              <div className="actions">
                <Switch
                  checked={t.is_active}
                  disabled={busy}
                  checkedChildren="启用"
                  unCheckedChildren="停用"
                  onChange={(is_active) => save({ ...t, is_active })}
                />
                <Button onClick={() => edit(t)}>编辑</Button>
                <Popconfirm
                  title="确定删除此任务？"
                  onConfirm={() =>
                    run(async () => {
                      await api.removeTask(t.id)
                      await load()
                    })
                  }
                >
                  <Button danger disabled={!!t.count} title={t.count ? '已有提交，请改为停用' : '删除'}>
                    删除
                  </Button>
                </Popconfirm>
              </div>
            ) : (
              <small>默认练习，始终开放</small>
            )}
          </div>
        </article>
      ))}
      <Modal
        title={item?.id === -1 ? '新建任务' : '编辑任务'}
        open={!!item}
        onCancel={() => edit(null)}
        onOk={() => item && save(item)}
        okText="保存任务"
        confirmLoading={busy}
        okButtonProps={{ disabled: !item?.title.trim() || !item.description.trim() }}
      >
        {item && (
          <div className="stack">
            <label>
              任务标题
              <Input
                maxLength={100}
                value={item.title}
                onChange={(e) => edit({ ...item, title: e.target.value })}
              />
            </label>
            <label>
              任务要求
              <Input.TextArea
                rows={4}
                maxLength={4000}
                value={item.description}
                onChange={(e) => edit({ ...item, description: e.target.value })}
              />
            </label>
            <label>
              截止时间（选填）
              <Input
                type="datetime-local"
                value={item.due_at || ''}
                onChange={(e) => edit({ ...item, due_at: e.target.value || null })}
              />
            </label>
            <label>
              启用任务　
              <Switch checked={item.is_active} onChange={(is_active) => edit({ ...item, is_active })} />
            </label>
          </div>
        )}
      </Modal>
    </section>
  )
}
