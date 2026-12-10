import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MapPin } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { LazyMap } from '../components/LazyMap'
import { ErrorState, Spinner } from '../components/UI'
import { useResource } from '../hooks/useResource'
import { db } from '../lib/supabase'
import { reportSchema } from './NewReport'
import { coordinateLabel, validCoordinates } from '../lib/map'
const editSchema=reportSchema.omit({confirm:true,category_id:true,contact:true})
export default function EditReport(){
  const {id}=useParams()
  const {t}=useTranslation()
  const {user}=useAuth()
  const navigate=useNavigate()
  const resource=useResource(async()=>{const {data,error}=await db().from('reports').select('id,user_id,title,description,location_name,neighborhood,latitude,longitude,status').eq('id',id!).single();if(error)throw error;return data},[id])
  const [values,setValues]=useState<Record<string,string>>({})
  const [picked,setPicked]=useState<[number,number]|null>(null)
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  if(resource.loading)return <div className="page container"><Spinner/></div>
  if(resource.error||!resource.data)return <div className="page container"><ErrorState retry={resource.reload}/></div>
  const r=resource.data
  if(user?.id!==r.user_id||!['new','under_review'].includes(r.status))return <div className="page container"><ErrorState/></div>
  const v=(key:string)=>values[key]??String(r[key as keyof typeof r]??'')
  function pick(lat:number,lng:number) {
    if (!validCoordinates(lat,lng)) {setError(t('invalidCoordinates'));return}
    setError('')
    setPicked([lat,lng])
    setValues(previous=>({...previous,location_name:coordinateLabel(lat,lng)}))
  }
  async function save(e:React.FormEvent){e.preventDefault();setError('');const parsed=editSchema.safeParse({title:v('title'),description:v('description'),location_name:v('location_name'),neighborhood:v('neighborhood'),latitude:picked?.[0]??r.latitude,longitude:picked?.[1]??r.longitude});if(!parsed.success){setError(t('error'));return}setBusy(true);const {error}=await db().from('reports').update(parsed.data).eq('id',id!);if(error)setError(t('error'));else navigate(`/reports/${id}`);setBusy(false)}
  return <div className="page container"><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('edit')} · {t('reports')}</h1></div><Link className="btn outline" to={`/reports/${id}`}>{t('cancel')}</Link></div><form className="submission-layout" onSubmit={save}><div className="panel submission-map"><h3><MapPin size={19}/>{t('location')}</h3><p>{t('mapHint')}</p><LazyMap picked={picked || (r.latitude !== null && r.longitude !== null ? [r.latitude,r.longitude] : null)} onPick={pick} height="400px"/>{picked && <div className="location-preview" role="status"><MapPin size={18}/><div><strong>{t('selectedCoordinates')}</strong><span dir="ltr">{coordinateLabel(...picked)}</span><small>{t('coordinatesNotAddress')}</small></div></div>}</div><div className="panel submission-form"><label className="field">{t('title')}<input value={v('title')} minLength={8} maxLength={120} required onChange={e=>setValues({...values,title:e.target.value})}/></label><label className="field">{t('description')}<textarea value={v('description')} minLength={20} maxLength={3000} required rows={6} onChange={e=>setValues({...values,description:e.target.value})}/></label><label className="field">{t('location')}<input value={v('location_name')} minLength={2} maxLength={150} required onChange={e=>setValues({...values,location_name:e.target.value})}/></label><label className="field">{t('neighborhood')}<input value={v('neighborhood')} maxLength={120} onChange={e=>setValues({...values,neighborhood:e.target.value})}/></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn full" disabled={busy}>{busy?t('saving'):t('save')}</button></div></form></div>
}
