// 教师登录、批改队列、单份作品的评级与退回。
import {useState,useEffect} from 'react'
import {Button,Input,Radio} from 'antd'
import {useNavigate,useParams,Link} from 'react-router-dom'
import {Work,ns,demo,grades,statusText} from '../lib/model'
import {api} from '../lib/api'
import {useAction} from '../lib/ui'
export function Login(){
 const {run,busy}=useAction(),nav=useNavigate()
 const [account,setAccount]=useState(''),[password,setPassword]=useState('')
 return <form className="paper small" onSubmit={e=>{e.preventDefault();void run(async()=>{
   const token=await api.login(account,password)
   setPassword('');sessionStorage.setItem(ns+'teacher',token);nav('/teacher/submissions')
 })}}><h1>教师登录</h1>
 {demo?<p>仅演示本浏览器的数据，无需真实教师凭证。</p>:<>
 <label htmlFor="account">教师账号</label><Input id="account" autoComplete="off" value={account} required onChange={e=>setAccount(e.target.value)}/>
 <label htmlFor="password">密码</label><Input.Password id="password" autoComplete="off" required value={password} onChange={e=>setPassword(e.target.value)}/></>}
 <Button type="primary" loading={busy} block size="large" htmlType="submit">{demo?'进入模拟教师端':'登录'}</Button></form>
}
export function Inbox(){
 const [works,set]=useState<Work[]>([]),{run}=useAction()
 useEffect(()=>{void run(async()=>set(await api.list({})))},[])
 return <section><h1>作品批改</h1>{!works.length&&<div className="paper">暂无提交</div>}
 {works.map(w=><article className="paper bar" key={w.id}>{w.class_name} · {w.student_name} · {w.title} · {statusText[w.status]}
 <Link to={'/teacher/submission/'+w.id}>查看作品</Link></article>)}</section>
}
export function Review(){
 const id=Number(useParams().id),[w,set]=useState<Work>(),[grade,g]=useState(''),[text,t]=useState('')
 const {run,busy}=useAction(),nav=useNavigate()
 useEffect(()=>{void run(async()=>set(await api.detail(id)))},[id])
 if(!w)return null
 const decide=(back:boolean)=>run(async()=>{
  if(back&&!text.trim())throw Error('请填写退回原因')
  await api.review(id,{grade:back?'':grade,comment:back?'':text,return_reason:back?text.trim():''},w.submit_count)
  nav('/teacher/submissions')
 })
 return <section className="paper stack"><h1>{w.student_name} · {w.title}</h1>
 <pre>{w.html_content}</pre>
 <Radio.Group value={grade} onChange={e=>g(e.target.value)} options={grades}/>
 <Input.TextArea rows={3} placeholder="评语或退回原因" value={text} onChange={e=>t(e.target.value)}/>
 <div className="actions"><Button type="primary" loading={busy} onClick={()=>decide(false)}>保存评分</Button>
 <Button danger disabled={busy} onClick={()=>decide(true)}>退回修改</Button></div></section>
}
