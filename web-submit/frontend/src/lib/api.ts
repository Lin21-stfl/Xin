// 真实部署只请求当前源的 /api，学生凭证不会进入 URL、日志或教师请求。
import axios from 'axios'
import { student, teacher, ns } from './model'
import type { Student, Room, Work, Task, Draft, Decision, Filters } from './model'

const client = axios.create({ baseURL: '/api', timeout: 120000 })
client.interceptors.request.use((config) => {
  const url = config.url || ''
  if (url.startsWith('/teacher/') && teacher()) {
    config.headers.Authorization = 'Bearer ' + teacher()
  }
  if (url === '/me' || url === '/assignments') {
    const me = student()
    if (me) {
      config.headers['X-Student-Token'] = me.token
      config.headers['X-Client-Id'] = me.client_id
    }
  }
  return config
})
client.interceptors.response.use(
  (r) => r,
  (err) => {
    // 退出时仍可能有教师请求在路上。旧令牌的 401 不应打断学生或下一位教师。
    const active = teacher()
    if (
      err.response?.status === 401 &&
      active &&
      err.config?.url?.startsWith('/teacher/') &&
      err.config.headers?.Authorization === 'Bearer ' + active &&
      location.pathname.startsWith('/teacher/')
    ) {
      sessionStorage.removeItem(ns + 'teacher')
      location.replace('/teacher/login?expired=1')
    }
    const msg =
      err.response?.data?.message ||
      (err.response?.status === 413 ? '提交文件过大' : '服务暂时不可用，请检查网络或联系教师')
    return Promise.reject(Error(msg))
  },
)
async function get<T>(url: string, params?: object): Promise<T> {
  return (await client.get(url, { params })).data.data
}
async function post<T>(url: string, data?: unknown): Promise<T> {
  return (await client.post(url, data)).data.data
}
export const api = {
  lookup: (invite_code: string) => post<Pick<Room, 'id' | 'name'>>('/classes/lookup', { invite_code }),
  join: (invite_code: string, name: string, client_id: string) =>
    post<Student>('/join', { invite_code, name, client_id }),
  tasks: () => get<Task[]>('/assignments'),
  me: () => get<Work[]>('/me'),
  submit: (data: Draft, files: File[], assets: string[]) => {
    const s = student()!
    const payload = { ...data, token: s.token, client_id: s.client_id, assets }
    if (!files.length) return post<Work>('/submit', payload)
    const form = new FormData()
    form.set('payload', JSON.stringify(payload))
    files.forEach((f) => form.append('files', f))
    return post<Work>('/submit', form)
  },
  login: async (account: string, password: string) =>
    (await post<{ token: string }>('/auth/login', { account, password })).token,
  logout: async () => {
    const token = teacher()
    sessionStorage.removeItem(ns + 'teacher')
    if (token)
      await client.post('/auth/logout', undefined, {
        headers: { Authorization: 'Bearer ' + token },
        timeout: 5000,
      })
  },
  classes: () => get<Room[]>('/teacher/classes'),
  addRoom: (name: string) => post<void>('/teacher/classes', { name }),
  refresh: (id: number) => post<void>('/teacher/classes/' + id + '/refresh-code'),
  allTasks: () => get<Task[]>('/teacher/assignments'),
  saveTask: async (t: Task) => {
    if (t.id === -1) await post('/teacher/assignments', t)
    else await client.put('/teacher/assignments/' + t.id, t)
  },
  removeTask: async (id: number) => {
    await client.delete('/teacher/assignments/' + id)
  },
  list: (f: Filters) => get<Work[]>('/teacher/submissions', f),
  csv: async (f: Filters) =>
    (await client.get<Blob>('/teacher/export.csv', { params: f, responseType: 'blob' })).data,
  detail: (id: number) => get<Work>('/teacher/submissions/' + id),
  review: (id: number, d: Decision, submit_count: number) =>
    post<Work>('/teacher/submissions/' + id + (d.return_reason ? '/return' : '/grade'), {
      ...d,
      submit_count,
    }),
}
// 教师注册与身份校验统一由后端完成。
export async function registerTeacher(account: string, password: string, invitation: string) {
  await post('/auth/register', { account, password, invitation })
}
