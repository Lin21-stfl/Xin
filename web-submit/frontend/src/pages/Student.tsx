// 学生首页和入班表单，浏览器身份与教师会话各自独立。
import {useEffect,useState} from 'react'
import {useNavigate,Link} from 'react-router-dom'
import {Button,Input,Select} from 'antd'
import {ArrowRightOutlined,UserOutlined,KeyOutlined,SwapOutlined,CodeOutlined,PictureOutlined,SendOutlined} from '@ant-design/icons'
import {student,ns,demo,identity,dateText,Work,Task,statusText} from '../lib/model'
import {api} from '../lib/api'
import {useAction} from '../lib/ui'
export function Switch(){
 const nav=useNavigate()
 return <Button type="text" icon={<SwapOutlined/>} onClick={()=>{localStorage.removeItem(ns+'student');nav('/join')}}>切换身份</Button>
}
export function Home(){
 const [code,setCode]=useState(''),[name,setName]=useState(''),[room,setRoom]=useState<{id:number,name:string}>()
 const me=student(),nav=useNavigate(),{run,busy}=useAction()
 const join=()=>run(async()=>{
   if(!/^[A-Za-z0-9]{8}$/.test(code))throw Error('请输入 8 位邀请码，注意大小写')
   if(!room){setRoom(await api.lookup(code));return}
   if(!name.trim())throw Error('请填写姓名')
   const s=await api.join(code,name.trim(),identity(name.trim(),room.id))
   localStorage.setItem(ns+'student',JSON.stringify(s));nav('/submit')
 })
 return <div className="home">
 <section className="hero">
 <div className="cover">
 <div className="coverText"><span className="subject">信息科技课堂</span>
 <h1>我的网页作品</h1>
 <p>粘贴 HTML，预览网页，把作品交给老师。</p></div>
 <img src="/campus.svg" alt="纸飞机飞过校园钟楼的钢笔画"/>
 </div>
 <form className="join" onSubmit={e=>{e.preventDefault();void join()}}>
 {me?<><h2>欢迎回来，{me.name}</h2><p>{me.class_name}</p><Button type="primary" size="large" block onClick={()=>nav('/submit')}>继续创作 <ArrowRightOutlined/></Button><Switch/></>:
 <><h2>{room?'确认班级':'加入班级'}</h2>
 {room?<><p>{room.name} <Button size="small" type="link" onClick={()=>setRoom(undefined)}>重新选择</Button></p>
 <label htmlFor="name">你的姓名</label><Input id="name" prefix={<UserOutlined/>} size="large" autoFocus maxLength={32} value={name} onChange={e=>setName(e.target.value)} placeholder="请输入真实姓名"/></>:
 <><p>使用老师提供的 8 位邀请码进入课堂。</p>
 <label htmlFor="code">班级邀请码</label><Input id="code" size="large" prefix={<KeyOutlined/>} value={code} autoCapitalize="off" spellCheck={false} onChange={e=>setCode(e.target.value.trim())} placeholder="区分大小写" maxLength={8}/></>}
 <Button type="primary" size="large" block htmlType="submit" loading={busy}>{room?'进入工作台':'下一步'} <ArrowRightOutlined/></Button>
 {demo&&!room&&<div className="demoTip">演示邀请码 <Button type="link" size="small" onClick={()=>setCode('WebClass')}>WebClass</Button></div>}</>}
 </form></section>
 <section className="guide">
 <div><CodeOutlined/><div><b>粘贴代码</b><p>把写好的 HTML 放进编辑器</p></div></div>
 <div><PictureOutlined/><div><b>补图与预览</b><p>添加同名图片，查看页面效果</p></div></div>
 <div><SendOutlined/><div><b>检查与提交</b><p>提交后在「我的提交」查看反馈</p></div></div>
 </section></div>
}
export function Submit(){
 const [tasks,setTasks]=useState<Task[]>([]),[id,setId]=useState(0),[code,setCode]=useState('')
 const {run,busy}=useAction(),nav=useNavigate()
 useEffect(()=>{void run(async()=>{const all=await api.tasks();setTasks(all);setId(all[0].id)})},[])
 return <section className="paper"><div className="bar"><h1>{student()?.name} 的工作台</h1><Switch/></div>
 <Select value={id} onChange={setId} options={tasks.map(t=>({value:t.id,label:t.title}))}/>
 <Input.TextArea rows={12} value={code} onChange={e=>setCode(e.target.value)} placeholder="在此粘贴 HTML"/>
 <Button type="primary" loading={busy} onClick={()=>run(async()=>{await api.submit({assignment_id:id,html_content:code,check_result:[],checker_version:'1.0'},[],[]);nav('/me')})}>提交作品</Button></section>
}
export function MyWorks(){
 const [works,set]=useState<Work[]>([]),{run}=useAction()
 useEffect(()=>{void run(async()=>set(await api.me()))},[])
 return <section><div className="bar"><h1>我的提交</h1><Switch/></div>
 {!works.length&&<div className="paper">还没有提交。 <Link to="/submit">开始创作</Link></div>}
 {works.map(w=><article className="paper" key={w.id}><h2>{w.title}</h2>
 <p>{dateText(w.submitted_at)} · 第 {w.submit_count} 次提交 · {statusText[w.status]} {w.grade}</p>
 <p>{w.return_reason||w.comment}</p>
 {w.status!=='graded'&&<Link to={'/submit?task='+w.assignment_id}>修改作品</Link>}</article>)}</section>
}
