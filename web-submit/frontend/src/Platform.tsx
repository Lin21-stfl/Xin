// 共用导航与角色路由。真正的读写权限由后端逐次检查。
import { useEffect } from 'react'
import {
  Link,
  NavLink,
  Navigate,
  Routes,
  Route,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { Button } from 'antd'
import {
  BookOutlined,
  ReadOutlined,
  DisconnectOutlined,
  UserOutlined,
  LogoutOutlined,
} from '@ant-design/icons'
import { demo, student, teacher, ns } from './lib/model'
import { api } from './lib/api'
import { Home, MyWorks, Submit, Studio } from './pages/Student'
import { Classes, Assignments } from './pages/Manage'
import { Login, Review, Inbox } from './pages/Teacher'

export default function Platform() {
  const navigate = useNavigate(),
    location = useLocation()
  const teacherPage = location.pathname.startsWith('/teacher')
  const staff = teacherPage && teacher(),
    me = student()
  // 教师把电脑交还给学生时同时退出，避免下一位使用者直接返回批改页。
  async function leave(to: string) {
    try {
      if (staff) await api.logout()
    } catch {
      /* 服务器不可用或令牌失效时也应清除本地会话。 */
    } finally {
      sessionStorage.removeItem(ns + 'teacher')
      navigate(to)
    }
  }
  useEffect(() => {
    // 同源另一标签页切换了身份时，禁止旧页面以新学生身份意外提交。
    const sync = (e: StorageEvent) => {
      if (e.key === ns + 'student' || e.key === null) window.location.reload()
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return (
    <>
      <header>
        <div className={'top wrap ' + (teacherPage ? 'teacherTop' : '')}>
          <Link className="brand" to={teacherPage ? '/teacher' : '/'}>
            <span className="logo">&lt;/&gt;</span>网页作品提交平台
          </Link>
          <nav>
            {staff ? (
              <>
                <NavLink to="/teacher/submissions">作品批改</NavLink>
                <NavLink to="/teacher/classes">班级管理</NavLink>
                <NavLink to="/teacher/assignments">任务管理</NavLink>
              </>
            ) : teacherPage ? (
              <span className="teacherTitle">教师工作台</span>
            ) : (
              <>
                <NavLink to="/" end>
                  首页
                </NavLink>
                <NavLink to={me ? '/submit' : '/studio'}>网页创作</NavLink>
                <NavLink to="/me">我的提交</NavLink>
              </>
            )}
          </nav>
          <div className="tools">
            {demo && (
              <span className="mode">
                <DisconnectOutlined /> 离线演示
              </span>
            )}
            <div className="roleSwitch" role="group" aria-label="选择使用身份">
              <Button
                type={!teacherPage ? 'primary' : 'text'}
                aria-pressed={!teacherPage}
                icon={<UserOutlined />}
                onClick={() => {
                  if (teacherPage) void leave(me ? '/submit' : '/')
                }}
              >
                学生端
              </Button>
              <Button
                type={teacherPage ? 'primary' : 'text'}
                aria-pressed={teacherPage}
                icon={<ReadOutlined />}
                onClick={() => {
                  if (!teacherPage) navigate('/teacher/submissions')
                }}
              >
                教师端
              </Button>
            </div>
            {staff && (
              <Button
                className="leaveStaff"
                icon={<LogoutOutlined />}
                title="退出教师端"
                aria-label="退出教师端"
                onClick={() => leave('/')}
              >
                退出教师端
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/join" element={<Home />} />
          <Route path="/studio" element={me ? <Navigate to="/submit" replace /> : <Studio />} />
          <Route element={me ? <Outlet /> : <Navigate to="/join" replace />}>
            <Route path="/submit" element={<Submit />} />
            <Route path="/me" element={<MyWorks />} />
          </Route>
          <Route path="/teacher/login" element={<Login key="sign-in" />} />
          <Route path="/teacher/register" element={<Login key="register" registering />} />
          <Route
            path="/teacher"
            element={teacher() ? <Outlet /> : <Navigate to="/teacher/login" replace />}
          >
            <Route index element={<Navigate to="submissions" replace />} />
            <Route path="submissions" element={<Inbox />} />
            <Route path="submission/:id" element={<Review />} />
            <Route path="classes" element={<Classes />} />
            <Route path="assignments" element={<Assignments />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="wrap">
        <BookOutlined /> 信息科技课堂 <span>网页设计与制作</span>
      </footer>
    </>
  )
}
