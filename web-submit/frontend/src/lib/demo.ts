// 仅供单机课堂演示。浏览器本地数据与真实 API 完全隔离。
import {writeImages,removeImages} from './assets'
import {ns,student,teacher,uuid,grades} from './model'
import type {Student,Room,Task,Work,Draft,Decision,Filters} from './model'
type State = { rooms:Room[]; tasks:Task[]; students:Student[]; works:Work[] }
const key=ns+'state'
const initial:State={
  rooms:[{id:1,name:'七年级一班',invite_code:'WebClass', students:[]}],
  tasks:[{id:1,title:'我的校园生活',description:'用标题、段落和图片介绍校园，加入一条链接和一张课程表。',due_at:null,is_active:true},
  {id:0,title:'课堂练习',description:'自由练习 HTML，随时预览你的作品。',due_at:null,is_active:true}],
  students:[],works:[]
}
function read():State {return JSON.parse(localStorage.getItem(key)||JSON.stringify(initial))}
function save(s:State){localStorage.setItem(key,JSON.stringify(s))}
function mine(s:State){
  const me=student()
  const found=s.students.find(x=>x.token===me?.token && x.client_id===me.client_id)
  if(!found)throw Error('请重新加入班级')
  return found
}
function staff(){if(teacher()!=='local')throw Error('请先进入模拟教师端');return read()}
function room(s:State,code:string){
  const r=s.rooms.find(x=>x.invite_code===code)
  if(!r)throw Error('邀请码不正确，请向老师确认')
  return r
}
export const mock={
 async lookup(code:string){const {name,id}=room(read(),code);return {name,id}},
 async join(code:string,name:string,client_id:string){
   const s=read(), r=room(s,code)
   const old=s.students.find(x=>x.name===name&&x.class_id===r.id)
   if(old && old.client_id!==client_id)throw Error('该姓名已在其他浏览器加入')
   if(old)return old
   const me={id:s.students.length+1,name,class_id:r.id,class_name:r.name,client_id,token:uuid()}
   s.students.push(me); r.students.push({id:me.id,name});save(s);return me
 },
 async tasks(){const s=read();mine(s);return s.tasks.filter(t=>t.is_active)},
 async me(){const s=read(), me=mine(s);return s.works.filter(w=>w.student_id===me.id)},
 async submit(data:Draft,files:File[],keep:string[]){
   const s=read(),me=mine(s),t=s.tasks.find(x=>x.id===data.assignment_id&&x.is_active)
   if(!t)throw Error('任务已停用')
   const old=s.works.find(w=>w.assignment_id===t.id&&w.student_id===me.id)
   if(old?.status==='graded')throw Error('已批改的作品不可修改')
   const work:Work={...data,id:old?.id??s.works.length+1,title:t.title,class_id:me.class_id,
     class_name:me.class_name,student_name:me.name,student_id:me.id,
     submitted_at:new Date().toISOString(),status:'pending',return_reason:'',grade:'',comment:'',
     submit_count:(old?.submit_count||0)+1,assets:{}}
   s.works=[work,...s.works.filter(w=>w.id!==work.id)]
   const {assets,fresh}=await writeImages(files,old?.assets||{},keep)
   work.assets=assets
   try{save(s)}catch(e){await removeImages(fresh);throw e}
   await removeImages(Object.values(old?.assets||{}).filter(k=>!Object.values(assets).includes(k)))
   return work
 },
 async login(account:string,password:string){return 'local'},
 async logout(){sessionStorage.removeItem(ns+'teacher')},
 async list(filters:Filters){return staff().works},
 async detail(id:number){
   const w=staff().works.find(w=>w.id===id)
   if(!w)throw Error('找不到这份作品')
   return w
 },
 async review(id:number,d:Decision,count:number){
   const s=staff(),w=s.works.find(x=>x.id===id)
   if(!w||w.submit_count!==count)throw Error('作品已更新，请刷新后再批改')
   if(!d.return_reason&&!grades.includes(d.grade))throw Error('请选择等级或填写退回原因')
   Object.assign(w,d,{status:d.return_reason?'returned':'graded'})
   save(s);return w
 }
}
