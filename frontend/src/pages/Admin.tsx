import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AreaChart, Area, BarChart, Bar, CartesianGrid, Cell, Legend, PieChart, Pie, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ArrowUpLeft, Bell, ChartNoAxesCombined, ClipboardList, FolderTree, LayoutDashboard, LogOut, Search, Settings, Users } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { Empty, ErrorState, Panel, Spinner, StatusBadge } from '../components/UI'
import { useResource } from '../hooks/useResource'
import { date, getCategories, getReports } from '../lib/data'
import { reportContent, categoryName } from '../lib/content'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { db } from '../lib/supabase'
import type { Category, Priority, Status } from '../types'

const nav = [['/admin','admin',LayoutDashboard],['/admin/reports','manageReports',ClipboardList],['/admin/users','users',Users],['/admin/categories','categories',FolderTree],['/admin/analytics','analytics',ChartNoAxesCombined],['/admin/settings','settings',Settings],['/admin/audit-logs','audit',Activity]] as const
export function AdminLayout() {
  const {t}=useTranslation()
  const {profile,role}=useAuth()
  const navigate=useNavigate()
  return <div className="admin-shell"><aside className="admin-sidebar"><Link to="/" className="admin-brand"><span>◉</span> Balagh MRU <small>{t('admin')}</small></Link><nav aria-label={t('admin')}>{nav.filter(([path])=>role==='admin'||!['/admin/users','/admin/categories','/admin/settings'].includes(path)).map(([path,key,Icon])=><NavLink to={path} key={path} end={path==='/admin'} title={t(key)}><Icon size={18}/><span>{t(key)}</span></NavLink>)}</nav><button type="button" onClick={async()=>{await db().auth.signOut();navigate('/')}} title={t('logout')}><LogOut size={18}/><span>{t('logout')}</span></button></aside><div className="admin-workspace"><header className="admin-topbar"><Link to="/" className="text-link">{t('home')} <ArrowUpLeft size={16}/></Link><div><Link to="/notifications" aria-label={t('notifications')} className="icon-btn"><Bell size={18}/></Link><b>{profile?.full_name || t('admin')}</b></div></header><div className="admin-content"><Outlet/></div></div></div>
}
const chartColors=['#087f5b','#1e90ff','#f5a623','#9b51e0','#e03131','#56b8a2','#64748b']
function csv(rows:Record<string,unknown>[],name:string) {
  if(!rows.length)return
  const fields=Object.keys(rows[0])
  const escape=(v:unknown)=>`"${String(v??'').replaceAll('"','""')}"`
  const text='\uFEFF'+[fields.join(','),...rows.map(r=>fields.map(k=>escape(r[k])).join(','))].join('\r\n')
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)
}
function useAdminReports() {
  const {i18n}=useTranslation()
  return useResource(async()=>{const batch=await getReports({size:200,admin:true,lang:i18n.language});return batch.reports},[i18n.language])
}
function AdminStats({ detailed = false }: {detailed?:boolean}) {
  const {t,i18n}=useTranslation()
  const resource=useAdminReports()
  const statuses=['new','under_review','in_progress','resolved','rejected'] as Status[]
  const activity=useResource(async()=>{const {data,error}=await db().from('audit_logs').select('id,action,entity_type,entity_id,created_at').order('created_at',{ascending:false}).limit(5);if(error)throw error;return data},[])
  const resolutions=useResource(async()=>{const {data,error}=await db().from('report_status_history').select('report_id,created_at').eq('new_status','resolved').order('created_at',{ascending:false}).limit(1000);if(error)throw error;return data},[])
  const users=useResource(async()=>{const {count,error}=await db().from('profiles').select('id',{head:true,count:'exact'});if(error)throw error;return count||0},[])
  const categoryOptions=useResource(()=>getCategories(true),[])
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [category,setCategory]=useState('')
  const counts=useResource(async()=>{
    const results=await Promise.all(([null,...statuses] as (Status|null)[]).map(status=>{
      let query=db().from('reports').select('id',{count:'exact',head:true})
      if(status)query=query.eq('status',status)
      if(from)query=query.gte('created_at',`${from}T00:00:00Z`)
      if(to)query=query.lte('created_at',`${to}T23:59:59.999Z`)
      if(category)query=query.eq('category_id',category)
      return query
    }))
    const failure=results.find(result=>result.error)
    if(failure?.error)throw failure.error
    return results.map(result=>result.count||0)
  },[from,to,category])
  const rows=(resource.data||[]).filter(r=>(!from||r.created_at>=from)&&(!to||r.created_at<=to+'T23:59:59')&&(!category||r.category_id===category))
  const cards=[['totalReports',counts.data?.[0]||0],...statuses.map((s,index)=>[s==='new'?'new':s==='under_review'?'under_review':s==='in_progress'?'progressReports':s==='resolved'?'resolvedReports':'rejectedReports',counts.data?.[index+1]||0]),['totalUsers',users.data||0]] as [string,number][]
  const byDay=Object.entries(rows.reduce<Record<string,number>>((acc,r)=>{const day=r.created_at.slice(0,10);acc[day]=(acc[day]||0)+1;return acc},{})).sort(([a],[b])=>a.localeCompare(b)).map(([day,count])=>({day,count}))
  const byCategory=Object.entries(rows.reduce<Record<string,number>>((acc,r)=>{const key=categoryName(r.categories,i18n.language,t('category'));acc[key]=(acc[key]||0)+1;return acc},{})).map(([name,value])=>({name,value}))
  const byStatus=statuses.map(s=>({name:t(s),value:rows.filter(r=>r.status===s).length}))
  const byArea=Object.entries(rows.reduce<Record<string,number>>((acc,r)=>{const key=reportContent(r,i18n.language).location;acc[key]=(acc[key]||0)+1;return acc},{})).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,value])=>({name,value}))
  const durations=(resolutions.data||[]).map(h=>{const report=rows.find(r=>r.id===h.report_id);return report?(new Date(h.created_at).getTime()-new Date(report.created_at).getTime())/86400000:null}).filter((n):n is number=>n!==null&&n>=0)
  return <div><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t(detailed?'analytics':'admin')}</h1><p>{t('recentActivity')}</p></div>{detailed && <button type="button" className="btn outline" onClick={()=>csv(rows.map(r=>({id:r.id,title:r.title,status:r.status,category:categoryName(r.categories,i18n.language,t('category')),area:r.location_name,created_at:r.created_at})), 'balagh-reports-recent-200.csv')}>{t('export')} · {t('sampleOf',{count:resource.data?.length||0})}</button>}</div>
    {detailed && <div className="date-filter panel"><label>{t('from')} <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{t('to')} <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><select aria-label={t('category')} disabled={categoryOptions.loading||categoryOptions.error} value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t('allCategories')}</option>{categoryOptions.data?.map(c=><option value={c.id} key={c.id}>{i18n.language==='ar'?c.name_ar:c.name_fr}</option>)}</select>{categoryOptions.error&&<button className="text-link" onClick={categoryOptions.reload}>{t('categoryLoadFailed')} · {t('retry')}</button>}</div>}
    {resource.loading||counts.loading||users.loading?<Spinner/>:resource.error||counts.error||users.error?<ErrorState retry={()=>{resource.reload();counts.reload();users.reload()}}/>:<><div className="admin-stat-grid">{cards.map(([key,value],i)=><Panel className="admin-stat" key={key}><span className={`admin-stat-icon stat-${i%4}`}><Activity size={23}/></span><b>{new Intl.NumberFormat(i18n.language==='ar'?'ar-MR':'fr-MR').format(value)}</b><small>{t(key)}</small></Panel>)}</div>
      <p className="muted">{t('sampleOf',{count:resource.data?.length||0})}</p>
      {rows.length?<><div className="chart-grid"><Panel><h3>{t('reportsOverTime')}</h3><ResponsiveContainer width="100%" height={255}><AreaChart data={byDay}><CartesianGrid strokeDasharray="3 3" stroke="#e5ede9"/><XAxis dataKey="day" tick={{fontSize:11}}/><YAxis allowDecimals={false}/><Tooltip/><Area dataKey="count" stroke="#087f5b" fill="#dcfce7" strokeWidth={3}/></AreaChart></ResponsiveContainer></Panel><Panel><h3>{t('byCategory')}</h3><ResponsiveContainer width="100%" height={255}><PieChart><Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={66} outerRadius={96}>{byCategory.map((_,i)=><Cell key={i} fill={chartColors[i%chartColors.length]}/>)}</Pie><Tooltip/><Legend wrapperStyle={{fontSize:12}}/></PieChart></ResponsiveContainer></Panel><Panel><h3>{t('byStatus')}</h3><ResponsiveContainer width="100%" height={255}><BarChart data={byStatus}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" fill="#087f5b" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></Panel><Panel><h3>{t('affectedAreas')}</h3><ResponsiveContainer width="100%" height={255}><BarChart data={byArea} layout="vertical"><CartesianGrid strokeDasharray="3 3"/><XAxis type="number" allowDecimals={false}/><YAxis dataKey="name" type="category" width={85} tick={{fontSize:11}}/><Tooltip/><Bar dataKey="value" fill="#f5a623" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></Panel></div><Panel><h3>{t('resolutionRate')}: {Math.round(100*rows.filter(r=>r.status==='resolved').length/rows.length)}% · {t('resolutionTime')}: {durations.length?(durations.reduce((a,b)=>a+b,0)/durations.length).toFixed(1)+' '+t('days'):'—'}</h3></Panel><div className="admin-two-column"><Panel><h3>{t('latest')}</h3>{rows.slice(0,5).map(r=><div className="admin-row" key={r.id}><Link to={`/admin/reports/${r.id}`}>{r.title}</Link><StatusBadge status={r.status}/><small>{date(r.created_at,i18n.language)}</small></div>)}</Panel><Panel><h3>{t('recentActivity')}</h3>{activity.data?.length?activity.data.map(a=><div className="admin-row" key={a.id}><span>{t(a.action)} · {t(a.entity_type==='categories'?'categoriesTable':a.entity_type)}</span><small>{date(a.created_at,i18n.language)}</small></div>):<Empty title={t('noData')}/>}</Panel></div></>:<Empty title={t('noData')}/>}</>}
  </div>
}
export function Dashboard(){return <AdminStats/>}
export function Analytics(){return <AdminStats detailed/>}
export function AdminReports() {
  const {t,i18n}=useTranslation()
  const [search,setSearch]=useState(''),[status,setStatus]=useState(''),[category,setCategory]=useState(''),[page,setPage]=useState(0)
  const delayedSearch=useDebouncedValue(search)
  const categories=useResource(()=>getCategories(true),[])
  const resource=useResource(()=>getReports({page,size:15,search:delayedSearch,status,category,admin:true,lang:i18n.language}),[page,delayedSearch,status,category,i18n.language])
  return <div><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('manageReports')}</h1></div></div><div className="filter-bar panel"><label className="search-box"><Search size={18}/><input value={search} placeholder={t('search')} onChange={e=>{setSearch(e.target.value);setPage(0)}}/></label><select value={status} aria-label={t('status')} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">{t('allStatuses')}</option>{['new','under_review','in_progress','resolved','rejected'].map(s=><option key={s} value={s}>{t(s)}</option>)}</select><select aria-label={t('category')} disabled={categories.loading||categories.error} value={category} onChange={e=>{setCategory(e.target.value);setPage(0)}}><option value="">{t('allCategories')}</option>{categories.data?.map(c=><option value={c.id} key={c.id}>{i18n.language==='ar'?c.name_ar:c.name_fr}</option>)}</select>{categories.error&&<button onClick={categories.reload} className="text-link">{t('categoryLoadFailed')} · {t('retry')}</button>}</div>{resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:resource.data?.reports.length?<><Panel className="table-wrap"><table><thead><tr><th>{t('title')}</th><th>{t('category')}</th><th>{t('area')}</th><th>{t('status')}</th><th>{t('date')}</th><th>{t('actions')}</th></tr></thead><tbody>{resource.data.reports.map(r=><tr key={r.id}><td><b>{r.title}</b>{r.demo_batch&&<span className="demo-badge">{t('demoBadge')}</span>}</td><td>{i18n.language==='ar'?r.categories?.name_ar:r.categories?.name_fr}</td><td>{r.neighborhood||r.location_name}</td><td><StatusBadge status={r.status}/></td><td>{date(r.created_at,i18n.language)}</td><td><Link className="text-link" to={`/admin/reports/${r.id}`}>{t('viewDetails')} <ArrowUpLeft size={16}/></Link></td></tr>)}</tbody></table></Panel><div className="pagination"><button className="btn outline" disabled={!page} onClick={()=>setPage(page-1)}>{t('back')}</button><span>{page+1}</span><button className="btn outline" disabled={(page+1)*15>=(resource.data?.count||0)} onClick={()=>setPage(page+1)}>{t('viewAll')}</button></div></>:<Empty/>}</div>
}
export function AdminReportDetail() {
  const {id}=useParams()
  const {t,i18n}=useTranslation()
  const resource=useResource(async()=>{const [report,privateData,contact,flags]=await Promise.all([db().from('reports').select('id,title,description,status,priority,location_name,demo_batch,created_at').eq('id',id!).single(),db().rpc('report_private',{p_id:id!}),db().from('report_contacts').select('contact').eq('report_id',id!).maybeSingle(),db().from('report_flags').select('id,reason,details,status,created_at').eq('report_id',id!)]);if(report.error||privateData.error||contact.error||flags.error)throw report.error||privateData.error||contact.error||flags.error;const content=reportContent(report.data!,i18n.language);return {...report.data,title:content.title,description:content.description,location_name:content.location,internal_note:privateData.data?.[0]?.internal_note,duplicate_of:privateData.data?.[0]?.duplicate_of,contact:contact.data?.contact,flags:flags.data||[]}},[id,i18n.language])
  const [status,setStatus]=useState<Status>('new'),[priority,setPriority]=useState<Priority>('normal'),[note,setNote]=useState(''),[internal,setInternal]=useState(''),[duplicate,setDuplicate]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const r=resource.data
  useEffect(()=>{if(r){setStatus(r.status as Status);setPriority(r.priority as Priority);setInternal(r.internal_note||'');setDuplicate(r.duplicate_of||'')}},[r])
  async function save(e:React.FormEvent){
    e.preventDefault()
    if(busy)return
    setBusy(true);setMessage('')
    const {error}=await db().rpc('moderate_report',{
      p_id:id!,p_status:status,p_priority:priority,p_note:note||null,
      p_internal_note:internal||null,p_duplicate_of:duplicate||null
    })
    setMessage(error?t('error'):t('success'))
    if(!error){
      resource.setData(current=>current?{...current,status,priority,internal_note:internal,duplicate_of:duplicate}:current)
      setNote('')
    }
    setBusy(false)
  }
  return <div><Link to="/admin/reports" className="text-link">{t('manageReports')}</Link>{resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:r && <><div className="page-heading"><div><h1>{r.title}</h1><p>{r.location_name} · {date(r.created_at,i18n.language)}</p></div><Link className="btn outline" to={`/reports/${r.id}`}>{t('viewDetails')}</Link></div><div className="panel moderation-panel"><p>{r.description}</p>{r.contact&&<p><b>{t('optionalContact')}:</b> {r.contact}</p>}<StatusBadge status={r.status}/><form className="form-stack" onSubmit={save}><div className="form-row"><label className="field">{t('status')}<select value={status} onChange={e=>setStatus(e.target.value as Status)}>{['new','under_review','in_progress','resolved','rejected'].map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label><label className="field">{t('priority')}<select value={priority} onChange={e=>setPriority(e.target.value as Priority)}>{['low','normal','high','urgent'].map(p=><option key={p} value={p}>{t(p)}</option>)}</select></label></div><label className="field">{t('publicNote')}<textarea value={note} onChange={e=>setNote(e.target.value)} required={status==='rejected'} minLength={status==='rejected'?5:undefined}/></label><label className="field">{t('internalNote')}<textarea value={internal} onChange={e=>setInternal(e.target.value)}/></label><label className="field">{t('duplicate')} (UUID)<input value={duplicate} onChange={e=>setDuplicate(e.target.value)} pattern="[a-fA-F0-9-]{36}" placeholder="UUID"/></label><button className="btn" disabled={busy}>{busy?t('saving'):t('save')}</button>{message&&<p role="status">{message}</p>}</form></div>{r.flags.length>0&&<Panel className="moderation-panel"><h3>{t('flag')}</h3>{r.flags.map(f=><div className="admin-row" key={f.id}><div><b>{f.reason}</b><p>{f.details}</p><small>{date(f.created_at,i18n.language)}</small></div><span className="badge">{t(f.status)}</span>{f.status==='pending'&&<><button className="btn outline" onClick={async()=>{const {error}=await db().from('report_flags').update({status:'reviewed'}).eq('id',f.id);setMessage(error?t('error'):t('success'));if(!error)resource.reload()}}>{t('reviewed')}</button><button className="btn outline" onClick={async()=>{const {error}=await db().from('report_flags').update({status:'dismissed'}).eq('id',f.id);setMessage(error?t('error'):t('success'));if(!error)resource.reload()}}>{t('dismissed')}</button></>}</div>)}</Panel>}</>}</div>
}
export function AdminUsers(){
  const {t,i18n}=useTranslation()
  const {role}=useAuth()
  const [search,setSearch]=useState(''),[page,setPage]=useState(0)
  const delayed=useDebouncedValue(search)
  const resource=useResource(async()=>{
    let query=db().from('profiles').select('id,full_name,neighborhood,created_at',{count:'exact'})
      .order('created_at',{ascending:false}).range(page*20,page*20+19)
    if(delayed.trim())query=query.ilike('full_name',`%${delayed.trim().replace(/[%_]/g,'').slice(0,100)}%`)
    const {data,count,error}=await query
    if(error)throw error
    const ids=(data||[]).map(p=>p.id)
    if(!ids.length)return {rows:[],count:count||0}
    const roles=await db().from('user_roles').select('user_id,role').in('user_id',ids)
    if(roles.error)throw roles.error
    const byId=new Map((roles.data||[]).map(item=>[item.user_id,item.role]))
    return {rows:(data||[]).map(p=>({...p,role:byId.get(p.id)||'citizen'})),count:count||0}
  },[page,delayed,role],role==='admin')
  if(role!=='admin')return <Empty title={t('noAccess')}/>
  return <div>
    <div className="page-heading"><h1>{t('users')}</h1></div>
    <label className="search-box panel"><Search size={17}/><input value={search}
      onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder={t('search')}/></label>
    {resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:
      resource.data?.rows.length?<Panel className="table-wrap"><table><thead><tr>
        <th>{t('fullName')}</th><th>{t('neighborhood')}</th><th>{t('role')}</th><th>{t('joined')}</th>
      </tr></thead><tbody>{resource.data.rows.map(u=><tr key={u.id}>
        <td><Link className="text-link" to={`/admin/users/${u.id}`}>{u.full_name||u.id.slice(0,8)} <ArrowUpLeft size={15}/></Link></td>
        <td>{u.neighborhood||'—'}</td><td>{t(u.role)}</td><td>{date(u.created_at,i18n.language)}</td>
      </tr>)}</tbody></table></Panel>:<Empty/>}
    {(resource.data?.count||0)>20 && <div className="pagination"><button type="button" className="btn outline"
      disabled={!page} onClick={()=>setPage(n=>n-1)}>{t('back')}</button><span>{page+1} / {Math.ceil((resource.data?.count||0)/20)}</span>
      <button type="button" className="btn outline" disabled={(page+1)*20>=(resource.data?.count||0)}
        onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>}
    <p className="muted">{t('userPrivilegesNote')}</p>
  </div>
}
export function AdminUserDetail(){
  const {id}=useParams()
  const {t,i18n}=useTranslation()
  const resource=useResource(async()=>{const [profile,role,reports]=await Promise.all([db().from('profiles').select('id,full_name,neighborhood,created_at').eq('id',id!).single(),db().from('user_roles').select('role').eq('user_id',id!).maybeSingle(),db().from('reports').select('id,title,description,location_name,demo_batch,status,created_at').eq('user_id',id!).order('created_at',{ascending:false}).limit(100)]);if(profile.error||role.error||reports.error)throw profile.error||role.error||reports.error;return {profile:profile.data,role:role.data?.role,reports:(reports.data||[]).map(r=>({...r,title:reportContent(r,i18n.language).title}))}},[id,i18n.language])
   return <div><Link className="text-link" to="/admin/users">{t('users')}</Link>{resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:resource.data&&<><div className="page-heading"><div><h1>{resource.data.profile.full_name||t('contributor')}</h1><p>{resource.data.profile.neighborhood||'—'} · {t('joined')}: {date(resource.data.profile.created_at,i18n.language)}</p></div><span className="badge status-new">{resource.data.role}</span></div><Panel className="table-wrap"><h3 style={{padding:16}}>{t('myReports')} ({resource.data.reports.length})</h3><table><thead><tr><th>{t('title')}</th><th>{t('status')}</th><th>{t('date')}</th><th>{t('actions')}</th></tr></thead><tbody>{resource.data.reports.map(r=><tr key={r.id}><td>{r.title}</td><td><StatusBadge status={r.status as Status}/></td><td>{date(r.created_at,i18n.language)}</td><td><Link className="text-link" to={`/admin/reports/${r.id}`}>{t('viewDetails')}</Link></td></tr>)}</tbody></table></Panel></>}</div>
}
export function AdminCategories(){
  const {t,i18n}=useTranslation()
  const {role}=useAuth()
  const resource=useResource(()=>getCategories(true),[])
  const [editing,setEditing]=useState<Category|null>(null)
  const [ar,setAr]=useState(''),[fr,setFr]=useState(''),[descriptionAr,setDescriptionAr]=useState(''),[descriptionFr,setDescriptionFr]=useState(''),[icon,setIcon]=useState('CircleHelp'),[active,setActive]=useState(true),[message,setMessage]=useState('')
  if(role!=='admin')return <Empty title={t('noAccess')}/>
  function select(c?:Category){setEditing(c||null);setAr(c?.name_ar||'');setFr(c?.name_fr||'');setDescriptionAr(c?.description_ar||'');setDescriptionFr(c?.description_fr||'');setIcon(c?.icon||'CircleHelp');setActive(c?.is_active??true)}
  async function save(e:React.FormEvent){e.preventDefault();const values={name_ar:ar.trim(),name_fr:fr.trim(),description_ar:descriptionAr,description_fr:descriptionFr,icon,is_active:active};const {error}=editing?await db().from('categories').update(values).eq('id',editing.id):await db().from('categories').insert(values);setMessage(error?t('error'):t('success'));if(!error){resource.reload();select()}}
  return <div><div className="page-heading"><h1>{t('categories')}</h1><button className="btn" onClick={()=>select()}>{t('add')}</button></div><div className="admin-two-column"><Panel>{resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:resource.data?.map(c=><button className="category-admin-row" key={c.id} onClick={()=>select(c)}><span>{i18n.language==='ar'?c.name_ar:c.name_fr}</span><span className={c.is_active?'badge status-resolved':'badge status-rejected'}>{t(c.is_active?'active':'inactive')}</span></button>)}</Panel><Panel><h3>{t(editing?'edit':'add')}</h3><form className="form-stack" onSubmit={save}><label className="field">العربية<input required minLength={2} value={ar} onChange={e=>setAr(e.target.value)}/></label><label className="field">Français<input required minLength={2} value={fr} onChange={e=>setFr(e.target.value)}/></label><label className="field">الوصف<textarea value={descriptionAr} onChange={e=>setDescriptionAr(e.target.value)}/></label><label className="field">Description<textarea value={descriptionFr} onChange={e=>setDescriptionFr(e.target.value)}/></label><label className="field">Icon<select value={icon} onChange={e=>setIcon(e.target.value)}>{['Construction','Trash2','Droplets','Lightbulb','Waves','Building2','CircleHelp','Footprints'].map(i=><option key={i}>{i}</option>)}</select></label><label className="check-field"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>{t('active')}</label><button className="btn">{t('save')}</button>{message&&<p role="status">{message}</p>}</form></Panel></div></div>
}
export function AdminSettings(){
  const {t}=useTranslation(),{role}=useAuth()
  const resource=useResource(async()=>{const {data,error}=await db().from('platform_settings').select('key,value');if(error)throw error;return data},[])
  const [values,setValues]=useState<Record<string,string>>({}),[message,setMessage]=useState('')
  if(role!=='admin')return <Empty title={t('noAccess')}/>
  async function save(e:React.FormEvent){e.preventDefault();for(const [key,value] of Object.entries(values)){const {error}=await db().from('platform_settings').update({value,updated_at:new Date().toISOString()}).eq('key',key);if(error){setMessage(t('error'));return}}setMessage(t('success'));resource.reload()}
  return <div><div className="page-heading"><h1>{t('settings')}</h1></div>{resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:<Panel><form className="form-stack" onSubmit={save}>{resource.data?.filter(s=>['platform_name','contact_email','default_language','default_theme','public_info'].includes(s.key)).map(s=><label className="field" key={s.key}>{s.key}<input value={values[s.key]??String(s.value||'').replace(/^"|"$/g,'')} onChange={e=>setValues({...values,[s.key]:e.target.value})}/></label>)}<button className="btn">{t('save')}</button>{message&&<p role="status">{message}</p>}</form></Panel>}</div>
}
export function AuditLogs(){
  const {t,i18n}=useTranslation()
  const [page,setPage]=useState(0)
  const resource=useResource(async()=>{
    const {data,count,error}=await db().from('audit_logs')
      .select('id,actor_id,action,entity_type,entity_id,created_at',{count:'exact'})
      .order('created_at',{ascending:false}).range(page*20,page*20+19)
    if(error)throw error
    return {rows:data||[],count:count||0}
  },[page])
  return <div><div className="page-heading"><h1>{t('audit')}</h1></div>
    {resource.loading?<Spinner/>:resource.error?<ErrorState retry={resource.reload}/>:
      resource.data?.rows.length?<Panel className="table-wrap"><table><thead><tr><th>{t('actor')}</th><th>{t('action')}</th><th>{t('reports')}</th><th>{t('date')}</th></tr></thead>
        <tbody>{resource.data.rows.map(a=><tr key={a.id}><td>{a.actor_id?.slice(0,8)||'—'}</td><td>{t(a.action)}</td>
          <td>{a.entity_id&&(a.entity_type==='report'?<Link to={`/admin/reports/${a.entity_id}`}>{a.entity_id.slice(0,8)}</Link>:a.entity_id.slice(0,8))}</td>
          <td>{date(a.created_at,i18n.language)}</td></tr>)}</tbody></table></Panel>:<Empty title={t('noData')}/>}
    {(resource.data?.count||0)>20&&<div className="pagination"><button type="button" className="btn outline"
      disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('back')}</button>
      <span>{page+1} / {Math.ceil((resource.data?.count||0)/20)}</span>
      <button type="button" className="btn outline" disabled={(page+1)*20>=(resource.data?.count||0)}
        onClick={()=>setPage(p=>p+1)}>{t('next')}</button></div>}
  </div>
}
