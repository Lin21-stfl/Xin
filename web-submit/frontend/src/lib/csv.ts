// 模拟与真实导出的列顺序一致；防止用户填写的文本被表格应用当作公式。
import type { Work } from './model'
import { statusText } from './model'
export function toCSV(rows: Work[]) {
  const grid = [
    ['班级', '姓名', '任务', '状态', '等级', '评语', '退回原因', '提交次数', '提交时间'],
    ...rows.map((w) => [
      w.class_name,
      w.student_name,
      w.title,
      statusText[w.status],
      w.grade,
      w.comment,
      w.return_reason,
      String(w.submit_count),
      w.submitted_at,
    ]),
  ]
  const field = (s: string) =>
    '"' + (/^[\s\uFEFF]*[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'
  return new Blob(['\uFEFF', grid.map((row) => row.map(field).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
}
export function download(blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '作品批改.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
