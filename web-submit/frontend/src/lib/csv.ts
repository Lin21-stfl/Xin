// 下载服务端生成的班级批改记录。
export function download(blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '作品批改.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
