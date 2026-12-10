import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, ClipboardList, Heart, MapPin, MessageCircle, Settings, UserRound } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { Empty, ErrorState, ReportCard, Spinner } from '../components/UI'
import { useResource } from '../hooks/useResource'
import { date, number, reportSelect } from '../lib/data'
import { db, publicImage } from '../lib/supabase'
import type { Report } from '../types'

type Comment = {id:string;content:string;report_id:string}
const size = 12
export default function Profile() {
  const {t,i18n}=useTranslation()
  const {user,profile,refresh}=useAuth()
  const location=useLocation()
  const tab=location.pathname.endsWith('/saved')?'saved':location.pathname.endsWith('/comments')?'comments':
    location.pathname.endsWith('/settings')?'settings':'reports'
  const [page,setPage]=useState(0)
  const [name,setName]=useState(profile?.full_name||'')
  const [area,setArea]=useState(profile?.neighborhood||'')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{if(profile){setName(profile.full_name);setArea(profile.neighborhood||'')}},[profile])
  const metrics=useResource(async()=>{
    const [mine,resolved,saved]=await Promise.all([
      db().from('reports').select('id',{head:true,count:'exact'}).eq('user_id',user!.id).is('deleted_at',null),
      db().from('reports').select('id',{head:true,count:'exact'}).eq('user_id',user!.id)
        .eq('status','resolved').is('deleted_at',null),
      db().from('report_follows').select('id',{head:true,count:'exact'}).eq('user_id',user!.id)
    ])
    if(mine.error||resolved.error||saved.error)throw mine.error||resolved.error||saved.error
    return [mine.count||0,resolved.count||0,saved.count||0]
  },[user?.id],!!user)
  const data=useResource(async()=>{
    if(tab==='settings')return {reports:[] as Report[],comments:[] as Comment[],count:0}
    if(tab==='reports'){
      const {data,count,error}=await db().from('reports').select(reportSelect,{count:'exact'})
        .eq('user_id',user!.id).is('deleted_at',null).order('created_at',{ascending:false})
        .range(page*size,page*size+size-1)
      if(error)throw error
      return {reports:data as unknown as Report[],comments:[] as Comment[],count:count||0}
    }
    if(tab==='comments'){
      const {data,count,error}=await db().from('comments').select('id,content,report_id',{count:'exact'})
        .eq('user_id',user!.id).is('deleted_at',null).order('created_at',{ascending:false})
        .range(page*size,page*size+size-1)
      if(error)throw error
      return {reports:[] as Report[],comments:data as Comment[],count:count||0}
    }
    const {data,count,error}=await db().from('report_follows').select('report_id',{count:'exact'})
      .eq('user_id',user!.id).order('created_at',{ascending:false}).range(page*size,page*size+size-1)
    if(error)throw error
    const ids=(data||[]).map(f=>f.report_id)
    if(!ids.length)return {reports:[] as Report[],comments:[] as Comment[],count:count||0}
    const reports=await db().from('reports').select(reportSelect).in('id',ids)
    if(reports.error)throw reports.error
    const byId=new Map((reports.data as unknown as Report[]).map(r=>[r.id,r]))
    return {reports:ids.map(id=>byId.get(id)).filter((r):r is Report=>!!r),
      comments:[] as Comment[],count:count||0}
  },[user?.id,tab,page],!!user)
  async function save(e:React.FormEvent) {
    e.preventDefault()
    if(!user||busy)return
    setBusy(true);setMessage('')
    const {error}=await db().from('profiles').update({full_name:name.trim(),neighborhood:area.trim()}).eq('id',user.id)
    setMessage(error?t('error'):t('success'))
    if(!error)await refresh()
    setBusy(false)
  }
  async function avatar(file?:File) {
    if(!file||!user||busy)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){setMessage(t('error'));return}
    setBusy(true)
    const path=`${user.id}/${crypto.randomUUID()}.${file.type.split('/')[1]}`
    const upload=await db().storage.from('avatars').upload(path,file)
    if(upload.error){setMessage(t('error'));setBusy(false);return}
    const {error}=await db().from('profiles').update({avatar_path:path}).eq('id',user.id)
    setMessage(error?t('error'):t('success'))
    if(!error)await refresh()
    setBusy(false)
  }
  return <div className="page container"><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('profile')}</h1></div></div>
    <div className="profile-header panel"><div className="avatar-large">
      {profile?.avatar_path?<img src={publicImage(profile.avatar_path,'avatars')} alt=""/>:<UserRound size={48}/>}
      <label className="avatar-upload" aria-label={t('image')}><Camera size={16}/><input type="file"
        accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>void avatar(e.target.files?.[0])}/></label>
    </div><div className="profile-intro"><h2 dir="auto">{profile?.full_name||user?.email}</h2><p>{user?.email}</p>
      <span><MapPin size={15}/>{profile?.neighborhood||t('locationCountry')}</span> ·
      <span>{t('joined')}: {profile&&date(profile.created_at,i18n.language)}</span></div>
      <div className="profile-metrics">{['myReports','resolved','saved'].map((key,index)=>
        <div key={key}><b>{number(metrics.data?.[index]||0,i18n.language)}</b><small>{t(key)}</small></div>)}</div>
    </div>
    <nav className="tabs" aria-label={t('profile')}>{[
      ['reports','myReports',ClipboardList],['saved','saved',Heart],['comments','comments',MessageCircle],
      ['settings','settings',Settings]
    ].map(([path,key,Icon])=><Link key={path as string} className={tab===path?'active':''}
      onClick={()=>setPage(0)} to={`/profile/${path}`}><Icon size={17}/>{t(key as string)}</Link>)}</nav>
    {tab==='settings'?<form className="panel profile-settings form-stack" onSubmit={save}>
      <h2>{t('settings')}</h2><label className="field">{t('fullName')}<input value={name} minLength={2}
        maxLength={100} required onChange={e=>setName(e.target.value)}/></label>
      <label className="field">{t('neighborhood')}<input value={area} maxLength={120}
        onChange={e=>setArea(e.target.value)}/></label>
      <label className="field">{t('email')}<input value={user?.email||''} disabled/></label>
      <button type="submit" className="btn" disabled={busy}>{t('save')}</button>
      <Link className="text-link" to="/forgot-password">{t('changePassword')}</Link>
      {message&&<p role="status">{message}</p>}</form>:data.loading?<Spinner/>:
      data.error?<ErrorState retry={data.reload}/>:tab==='comments'?
        <div className="panel comment-list">{data.data?.comments.length?data.data.comments.map(c=>
          <Link className="map-list-item" dir="auto" to={`/reports/${c.report_id}`} key={c.id}>{c.content}</Link>):<Empty/>}</div>:
        <div className="reports-grid three">{data.data?.reports.length?data.data.reports.map(r=>
          <ReportCard report={r} key={r.id} followed={tab==='saved'}/>):<div className="panel"><Empty/></div>}</div>}
    {tab!=='settings' && (data.data?.count||0)>size && <div className="pagination">
      <button type="button" className="btn outline" disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('back')}</button>
      <span>{number(page+1,i18n.language)} / {number(Math.ceil((data.data?.count||0)/size),i18n.language)}</span>
      <button type="button" className="btn outline" disabled={(page+1)*size>=(data.data?.count||0)}
        onClick={()=>setPage(p=>p+1)}>{t('next')}</button>
    </div>}
  </div>
}
