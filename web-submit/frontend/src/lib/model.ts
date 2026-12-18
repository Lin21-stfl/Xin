// 师生接口共用的业务数据。班级名单和教师端不应出现学生令牌。
export type Student = {
  id: number
  class_id: number
  class_name: string
  name: string
  client_id: string
  token: string
}
export type Room = {
  id: number
  name: string
  invite_code: string
  students: { id: number; name: string }[]
}
export type Task = {
  id: number
  title: string
  description: string
  due_at: string | null
  is_active: boolean
  count?: number
}
export type Status = 'pending' | 'returned' | 'graded'
export const statusText = { pending: '待批改', returned: '待修改', graded: '已批改' }
export const grades = ['优秀', '良好', '待改进']
export type Check = { group: string; level: '通过' | '提醒' | '需修改'; text: string; line?: number }
export type Work = {
  id: number
  class_id: number
  class_name: string
  student_id: number
  student_name: string
  assignment_id: number
  title: string
  html_content: string
  assets: Record<string, string>
  status: Status
  return_reason: string
  grade: string
  comment: string
  submit_count: number
  submitted_at: string
  check_result: Check[]
  checker_version: string
}
export type Draft = Pick<Work, 'assignment_id' | 'html_content' | 'check_result' | 'checker_version'>
export type Decision = { grade: string; comment: string; return_reason: string }
export type Filters = { class_id?: number; assignment_id?: number; status?: Status; name?: string }
export const demo = import.meta.env.VITE_DEMO_MODE === '1'
export const ns = demo ? 'xin-demo:' : 'xin-live:'
export const dateText = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('zh-CN', { hour12: false }) : '不限时'
// 局域网普通 HTTP 下可能没有 crypto.randomUUID，使用随机字节构造 UUID v4。
export function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0'),
  ).join('')
}
export function student(): Student | null {
  const raw = localStorage.getItem(ns + 'student')
  return raw ? JSON.parse(raw) : null
}
export const teacher = () => sessionStorage.getItem(ns + 'teacher')
export function identity(name: string, room: number) {
  const key = ns + 'client:' + room + ':' + name
  const id = localStorage.getItem(key) || uuid()
  localStorage.setItem(key, id)
  return id
}
