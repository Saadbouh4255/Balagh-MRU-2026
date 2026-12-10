import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ClipboardList, CheckCircle2, Clock3, Users } from 'lucide-react'
import { Empty, ErrorState, Panel, Spinner } from '../components/UI'
import { useResource } from '../hooks/useResource'
import { getCounts, number } from '../lib/data'
import { configured, db } from '../lib/supabase'
import { categoryName } from '../lib/content'
import { Configuration } from './Home'
import type { Category } from '../types'
type SummaryRow = {created_at:string;category_id:string;neighborhood:string|null;location_name:string;categories:Category|null}
export default function Statistics() {
  const {t,i18n}=useTranslation()
  const [from,setFrom]=useState(''),[to,setTo]=useState('')
  const counts=useResource(getCounts,[])
  const resource=useResource(async()=>{
    const {data,error}=await db().from('reports')
      .select('created_at,category_id,neighborhood,location_name,categories(name_ar,name_fr)')
      .is('deleted_at',null).neq('status','rejected').order('created_at',{ascending:false}).limit(200)
    if(error)throw error
    return data as unknown as SummaryRow[]
  },[],configured)
  const rows=(resource.data||[]).filter(r=>(!from||r.created_at>=from)&&(!to||r.created_at<=to+'T23:59:59'))
  const category=Object.entries(rows.reduce<Record<string,number>>((acc,r)=>{const name=categoryName(r.categories,i18n.language,t('category'));acc[name]=(acc[name]||0)+1;return acc},{})).map(([name,value])=>({name,value}))
  const area=Object.entries(rows.reduce<Record<string,number>>((acc,r)=>{const name=r.neighborhood||r.location_name;acc[name]=(acc[name]||0)+1;return acc},{})).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,value])=>({name,value}))
  return <div className="page container"><div className="page-heading"><div><span className="eyebrow">BALAGH MRU · NOUAKCHOTT</span><h1>{t('statistics')}</h1><p>{t('independent')}</p></div></div>{!configured?<Configuration/>:counts.loading||resource.loading?<Spinner/>:counts.error||resource.error?<ErrorState retry={()=>{counts.reload();resource.reload()}}/>:<><div className="stat-grid">{[ClipboardList,CheckCircle2,Clock3,Users].map((Icon,i)=><Panel className="stat-card" key={i}><span className={`stat-icon stat-${i}`}><Icon size={25}/></span><div><strong>{number(counts.data?.[i]||0,i18n.language)}</strong><small>{t(['totalReports','resolvedReports','progressReports','contributors'][i])}</small></div></Panel>)}</div><div className="date-filter panel stats-filter"><label>{t('from')} <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{t('to')} <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div><p className="muted">{t('sampleOf',{count:number(resource.data?.length||0,i18n.language)})}</p>{rows.length?<div className="chart-grid"><Panel><h3>{t('byCategory')}</h3><ResponsiveContainer width="100%" height={300}><BarChart data={category}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" fill="#087f5b" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></Panel><Panel><h3>{t('affectedAreas')}</h3><ResponsiveContainer width="100%" height={300}><BarChart layout="vertical" data={area}><CartesianGrid strokeDasharray="3 3"/><XAxis type="number" allowDecimals={false}/><YAxis dataKey="name" type="category" width={100} tick={{fontSize:11}}/><Tooltip/><Bar dataKey="value" fill="#f5a623" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></Panel></div>:<Empty title={t('noData')}/>}</>}</div>
}
