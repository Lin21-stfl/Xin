// 所有用户操作统一显示异常，避免网络失败时表单无响应。
import { App } from 'antd'
import { useState, useRef } from 'react'
export function useAction() {
  const { message } = App.useApp(),
    [busy, setBusy] = useState(false),
    lock = useRef(false)
  async function run(fn: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      message.error(e instanceof Error ? e.message : '操作失败，请重试')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { run, busy, message }
}
