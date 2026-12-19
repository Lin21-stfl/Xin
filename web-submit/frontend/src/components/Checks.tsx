// 既展示当前编辑反馈，也可只读展示提交时的规则快照。
import { Check } from '../lib/model'
import { CheckCircleOutlined, ExclamationCircleOutlined, InfoCircleOutlined } from '@ant-design/icons'
export function Checks({
  items,
  version,
  onLine,
}: {
  onLine: (line: number) => void
  items: Check[]
  version: string
}) {
  return (
    <section className="paper stack">
      <div className="bar">
        <h2>
          自动检查 <small>v{version}</small>
        </h2>
        <small>仅供参考，不影响提交</small>
      </div>
      {(['需修改', '提醒', '通过'] as const).map((level) => {
        const rows = items.filter((x) => x.level === level)
        return (
          <details key={level} open={level === '需修改' && !!rows.length}>
            <summary className={{ 需修改: 'returned', 提醒: 'pending', 通过: 'graded' }[level]}>
              {
                {
                  需修改: <ExclamationCircleOutlined />,
                  提醒: <InfoCircleOutlined />,
                  通过: <CheckCircleOutlined />,
                }[level]
              }{' '}
              {level}（{rows.length}）
            </summary>
            {rows.map((item, i) => (
              <p key={i}>
                <small>
                  {item.group}{' '}
                  {item.line ? (
                    <button
                      className="checkLine"
                      onClick={() => onLine(item.line!)}
                      title="定位并讲解这行代码"
                    >
                      第 {item.line} 行
                    </button>
                  ) : (
                    ''
                  )}
                  　
                </small>
                {item.text}
              </p>
            ))}
          </details>
        )
      })}
    </section>
  )
}
