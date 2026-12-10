import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowUpLeft, Mail, MapPin, ShieldCheck } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { db } from '../lib/supabase'
export default function Information({ type }: {type:'about'|'contact'|'faq'}) {
  const {t}=useTranslation()
  const contact=useResource(async()=>{const {data}=await db().from('platform_settings').select('value').eq('key','contact_email').maybeSingle();return String(data?.value || '').replace(/^"|"$/g,'')},[])
  return <div className="page container info-page"><span className="eyebrow">BALAGH MRU · NOUAKCHOTT</span><h1>{t(type)}</h1>{type==='faq'?<div className="faq-preview">{[1,2,3,4].map(n=><details className="panel" key={n}><summary>{t(`faq${n}`)}</summary><p>{t(`faqA${n}`)}</p></details>)}</div>:<div className="panel info-card">{type==='about'?<ShieldCheck size={42}/>:<Mail size={42}/>}<h2>{t(type==='about'?'community':'contact')}</h2><p>{t(type==='about'?'aboutText':'contactText')}</p>{type==='contact' && contact.data && <a className="btn" href={`mailto:${contact.data}`}><Mail size={17}/>{contact.data}</a>}<p className="muted"><MapPin size={17}/> Nouakchott, Mauritanie</p><Link to="/report/new" className="text-link">{t('reportIssue')}<ArrowUpLeft size={17}/></Link></div>}</div>
}
