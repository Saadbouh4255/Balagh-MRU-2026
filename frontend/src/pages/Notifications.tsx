import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { Empty, ErrorState, Spinner } from '../components/UI'
import { useToast } from '../components/Toast'
import { useResource } from '../hooks/useResource'
import { date, number } from '../lib/data'
import { language, originalLanguage } from '../lib/content'
import { configured, db } from '../lib/supabase'
import type { Notification, Status } from '../types'

const statuses:Status[] = ['new','under_review','in_progress','resolved','rejected']
export function notificationText(notification:Notification, translate:(key:string)=>string) {
  if (notification.type === 'status_changed') {
    const status = statuses.find(value => notification.body.endsWith(` ${value}`))
    return {title:translate('reportUpdated'),body:status?`${translate('status')}: ${translate(status)}`:notification.body}
  }
  if (notification.type === 'comment') return {title:translate('newComment'),body:translate('comments')}
  if (notification.type === 'admin_update') return {title:translate('notificationUpdate'),body:notification.body}
  return {title:notification.title,body:notification.body}
}
export default function Notifications() {
  const {t,i18n}=useTranslation()
  const {user}=useAuth()
  const notify=useToast()
  const [page,setPage]=useState(0)
  const [busy,setBusy]=useState(false)
  const resource=useResource(async()=>{
    const {data,count,error}=await db().from('notifications')
      .select('id,report_id,title,body,type,is_read,created_at',{count:'exact'})
      .eq('user_id',user!.id).order('created_at',{ascending:false}).range(page*20,page*20+19)
    if(error)throw error
    return {items:data as Notification[],count:count||0}
  },[user?.id,page],configured && !!user)
  async function read(ids:string[]){
    if(busy||!user||!ids.length)return
    const previous=resource.data
    setBusy(true)
    resource.setData(current=>current?{...current,items:current.items.map(item=>
      ids.includes(item.id)?{...item,is_read:true}:item)}:current)
    const {error}=await db().from('notifications').update({is_read:true}).in('id',ids).eq('user_id',user.id)
    if(error){resource.setData(previous);notify(t('failedToast'),true)}
    setBusy(false)
  }
  return <div className="page container narrow-page">
    <div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('notifications')}</h1></div>
      <button type="button" className="btn outline" disabled={busy||!resource.data?.items.some(item=>!item.is_read)}
        onClick={()=>void read((resource.data?.items||[]).filter(item=>!item.is_read).map(item=>item.id))}>
        <CheckCheck size={17}/>{t('markAll')}</button></div>
    {resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:
      resource.data?.items.length?<div className="panel notification-list">
        {resource.data.items.map(item=>{const text=notificationText(item,t);return <div key={item.id}
          className={`notification-item ${item.is_read?'':'unread'}`}>
          <span className="notification-icon"><Bell size={19}/></span>
          <div><b>{text.title}</b><p dir="auto">{text.body} {item.report_id&&<Link to={`/reports/${item.report_id}`}>{t('viewDetails')}</Link>}</p>
            {originalLanguage(text.body)!==language(i18n.language) && item.type==='admin_update' &&
              <small className="original-hint">{t('originalLanguage')}</small>}
            <small>{date(item.created_at,i18n.language)}</small></div>
          {!item.is_read&&<button type="button" disabled={busy} className="text-link"
            onClick={()=>void read([item.id])}>{t('markRead')}</button>}
        </div>})}
      </div>:<Empty title={t('noNotifications')}/>}
    {Boolean(resource.data && resource.data.count>20) && <div className="pagination">
      <button type="button" className="btn outline" disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('back')}</button>
      <span>{number(page+1,i18n.language)} / {number(Math.ceil(resource.data!.count/20),i18n.language)}</span>
      <button type="button" className="btn outline" disabled={(page+1)*20>=resource.data!.count}
        onClick={()=>setPage(p=>p+1)}>{t('viewAll')}</button>
    </div>}
  </div>
}
