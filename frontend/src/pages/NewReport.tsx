import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Camera, CheckCircle2, LocateFixed, MapPin, Send, X } from 'lucide-react'
import { LazyMap } from '../components/LazyMap'
import { Empty, ErrorState, Spinner } from '../components/UI'
import { useAuth } from '../app/Auth'
import { useResource } from '../hooks/useResource'
import { getCategories } from '../lib/data'
import { db } from '../lib/supabase'
import { Configuration } from './Home'
import { configured } from '../lib/supabase'
import { coordinateLabel, validCoordinates } from '../lib/map'

export const reportSchema = z.object({
  title:z.string().trim().min(8).max(120), category_id:z.string().uuid(),
  description:z.string().trim().min(20).max(3000), location_name:z.string().trim().min(2).max(150),
  neighborhood:z.string().trim().max(120).optional(), contact:z.string().trim().max(200).optional(), latitude:z.number().min(-90).max(90), longitude:z.number().min(-180).max(180),
  confirm:z.literal(true)
})
type Form = z.infer<typeof reportSchema>
export default function NewReport() {
  const { t,i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const cats = useResource(()=>getCategories(),[])
  const [picked,setPicked] = useState<[number,number] | null>(null)
  const [file,setFile] = useState<File | null>(null)
  const [preview,setPreview] = useState('')
  const [error,setError] = useState('')
  const [progress,setProgress] = useState(0)
  const [geoError,setGeoError] = useState('')
  const { register,handleSubmit,setValue,formState:{errors,isSubmitting} } = useForm<Form>({resolver:zodResolver(reportSchema)})
  function pick(lat:number,lng:number) {
    if (!validCoordinates(lat,lng)) { setGeoError(t('invalidCoordinates')); return }
    setGeoError('')
    setPicked([lat,lng])
    setValue('latitude',lat,{shouldValidate:true,shouldDirty:true})
    setValue('longitude',lng,{shouldValidate:true,shouldDirty:true})
    setValue('location_name',coordinateLabel(lat,lng),{shouldValidate:true,shouldDirty:true})
  }
  function image(f?:File) {
    if (!f) return
    if (!['image/jpeg','image/png','image/webp'].includes(f.type) || f.size > 5*1024*1024) { setError(i18n.language==='ar'?'اختر صورة JPG أو PNG أو WebP أقل من 5 ميغابايت.':'Choisissez une image JPG, PNG ou WebP de moins de 5 Mo.'); return }
    if (preview) URL.revokeObjectURL(preview)
    setFile(f); setPreview(URL.createObjectURL(f)); setError('')
  }
  async function submit(form:Form) {
    if (!user) return
    setError('')
    let path: string | null = null
    try {
      if (file) {
        path = `${user.id}/${crypto.randomUUID()}.${file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1]}`
        setProgress(10)
        const upload = await db().storage.from('report-images').upload(path,file,{contentType:file.type,upsert:false})
        if (upload.error) throw upload.error
        setProgress(80)
      }
      const { data,error:insertError } = await db().rpc('create_report',{
        p_title:form.title,p_category:form.category_id,p_description:form.description,
        p_location:form.location_name,p_neighborhood:form.neighborhood || '',
        p_lat:form.latitude,p_lng:form.longitude,p_image:path,p_contact:form.contact || ''
      })
      if (insertError) throw insertError
      setProgress(100); navigate(`/reports/${data}`,{state:{created:true}})
    } catch {
      if (path) await db().storage.from('report-images').remove([path])
      setProgress(0); setError(t('error'))
    }
  }
  return <div className="page container"><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('reportIssue')}</h1><p>{t('step2Desc')}</p></div><Link className="btn outline" to="/map"><ArrowRight size={17}/>{t('back')}</Link></div>
    {!configured ? <Configuration/> : <div className="submission-layout"><div className="submission-map panel"><h3><MapPin size={19}/>{t('location')}</h3><p>{t('mapHint')}</p><LazyMap picked={picked} onPick={pick} height="460px"/><button type="button" className="btn outline geo-btn" onClick={() => { setGeoError(''); if (!navigator.geolocation) {setGeoError(t('geolocationUnavailable'));return} navigator.geolocation.getCurrentPosition(p=>pick(p.coords.latitude,p.coords.longitude),()=>setGeoError(t('geolocationUnavailable')),{timeout:10000}) }}><LocateFixed size={18}/>{t('useLocation')}</button>{geoError && <p className="field-error" role="alert">{geoError}</p>}{picked && <div className="location-preview" role="status" aria-live="polite"><MapPin size={18}/><div><strong>{t('selectedCoordinates')}</strong><span dir="ltr">{coordinateLabel(...picked)}</span><small>{t('coordinatesNotAddress')}</small></div></div>}</div>
      <form className="submission-form panel" onSubmit={handleSubmit(submit)}><h2>{t('reportIssue')}</h2><p className="muted">{t('step1Desc')}</p>
        <label className="field">{t('title')}<input {...register('title')} placeholder={t('title')} maxLength={120}/>{errors.title && <small className="field-error">{i18n.language==='ar'?'العنوان يجب أن يتكون من 8 إلى 120 حرفاً.':'Le titre doit contenir entre 8 et 120 caractères.'}</small>}</label>
        <label className="field">{t('category')}<select defaultValue="" disabled={cats.loading || cats.error || !cats.data?.length} {...register('category_id')}><option value="" disabled>{cats.loading?t('loading'):t('category')}</option>{cats.data?.map(c=><option value={c.id} key={c.id}>{i18n.language==='ar'?c.name_ar:c.name_fr}</option>)}</select>{errors.category_id && <small className="field-error">{t('category')} *</small>}</label>
        {cats.loading ? <Spinner/> : cats.error ? <><p className="field-error" role="alert">{t('categoryLoadFailed')}</p><ErrorState retry={cats.reload}/></> : !cats.data?.length && <Empty title={t('noCategories')}/>}
        <label className="field">{t('description')}<textarea {...register('description')} rows={5} maxLength={3000} placeholder={t('description')}/>{errors.description && <small className="field-error">{i18n.language==='ar'?'الوصف يجب أن يتكون من 20 إلى 3000 حرف.':'La description doit contenir entre 20 et 3000 caractères.'}</small>}</label>
        <div className="form-row"><label className="field">{t('location')}<input {...register('location_name')} placeholder={t('selectOnMap')} readOnly dir="ltr" maxLength={150} aria-describedby="location-explanation"/><small id="location-explanation" className="muted">{t('coordinatesNotAddress')}</small>{errors.location_name && <small className="field-error">{t('selectOnMap')}</small>}</label><label className="field">{t('neighborhood')}<input {...register('neighborhood')} maxLength={120}/></label></div>
        <label className="field">{t('optionalContact')}<input {...register('contact')} maxLength={200} autoComplete="tel"/></label>
        <input type="hidden" {...register('latitude',{valueAsNumber:true})}/><input type="hidden" {...register('longitude',{valueAsNumber:true})}/>{(errors.latitude || errors.longitude) && <p className="field-error" role="alert">{t('selectOnMap')}</p>}
        <label className="field">{t('image')}<span className="upload-box"><Camera size={30}/>{t('upload')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>image(e.target.files?.[0])}/></span></label>
        {preview && <div className="upload-preview"><img src={preview} alt={t('image')}/><button type="button" className="icon-btn" onClick={()=>{ URL.revokeObjectURL(preview);setPreview('');setFile(null) }} aria-label={t('remove')}><X size={18}/></button></div>}
        {progress>0 && <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${progress}%`}}/></div>}
        <label className="check-field"><input type="checkbox" {...register('confirm')}/>{t('confirm')}</label>{errors.confirm && <small className="field-error">{t('confirm')} *</small>}
        {error && <p className="form-error" role="alert">{error}</p>}<button className="btn full" disabled={isSubmitting || cats.loading || cats.error || !cats.data?.length} type="submit">{isSubmitting?<>{t('sending')}</>:<><Send size={18}/>{t('submit')}</>}</button><p className="privacy-note"><CheckCircle2 size={16}/>{t('independent')}</p>
      </form></div>}
  </div>
}
