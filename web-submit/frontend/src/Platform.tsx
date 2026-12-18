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
import { BookOutlined, ReadOutlined, DisconnectOutlined } from '@ant-design/icons'
import { demo, student, teacher, ns } from './lib/model'
import { api } from './lib/api'
import { Home, MyWorks, Submit } from './pages/Student'
import { Classes, Assignments } from './pages/Manage'
import { Login, Review, Inbox } from './pages/Teacher'

export default function Platform() {
  const navigate = useNavigate(),
    location = useLocation()
  const staff = location.pathname.startsWith('/teacher') && teacher(),
    me = student()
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
        <div className="top wrap">
          <Link className="brand" to="/">
            <span className="logo">&lt;/&gt;</span>网页作品提交平台
          </Link>
          <nav>
            {staff ? (
              <>
                <NavLink to="/teacher/submissions">作品批改</NavLink>
                <NavLink to="/teacher/classes">班级管理</NavLink>
                <NavLink to="/teacher/assignments">任务管理</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/" end>
                  首页
                </NavLink>
                <NavLink to={me ? '/submit' : '/join'}>提交作品</NavLink>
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
            {staff ? (
              <Button
                onClick={async () => {
                  try {
                    await api.logout()
                  } finally {
                    sessionStorage.removeItem(ns + 'teacher')
                    navigate('/')
                  }
                }}
              >
                退出教师端
              </Button>
            ) : (
              <Button icon={<ReadOutlined />} onClick={() => navigate('/teacher/submissions')}>
                教师端
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/join" element={<Home />} />
          <Route element={me ? <Outlet /> : <Navigate to="/join" replace />}>
            <Route path="/submit" element={<Submit />} />
            <Route path="/me" element={<MyWorks />} />
          </Route>
          <Route path="/teacher/login" element={<Login />} />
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
