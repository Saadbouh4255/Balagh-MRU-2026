import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowUpLeft, Search } from 'lucide-react'
import { LazyMap } from '../components/LazyMap'
import { Empty, ErrorState, Spinner, StatusBadge } from '../components/UI'
import { useResource } from '../hooks/useResource'
import { getCategories, getReports } from '../lib/data'
import { categoryName, reportContent } from '../lib/content'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { configured } from '../lib/supabase'
import { Configuration } from './Home'
export default function MapPage() {
  const { t,i18n } = useTranslation()
  const [category,setCategory] = useState('')
  const [status,setStatus] = useState('')
  const [search,setSearch] = useState('')
  const [page,setPage] = useState(0)
  const delayedSearch = useDebouncedValue(search)
  const cats = useResource(()=>getCategories(),[])
  const data = useResource(()=>getReports({page,size:24,category,status,search:delayedSearch}),[page,category,status,delayedSearch])
  return <div className="page container map-page"><div className="page-heading"><div><span className="eyebrow">{t('mauritania')}</span><h1>{t('map')}</h1><p>{t('mapListingHint')}</p></div><Link className="btn" to="/report/new">{t('reportIssue')}</Link></div>
    {!configured ? <Configuration/> : <div className="map-layout"><aside className="map-sidebar panel"><h3>{t('reports')}</h3><label className="search-box"><Search size={17}/><input value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder={t('search')}/></label><select aria-label={t('category')} disabled={cats.loading || cats.error} value={category} onChange={e=>{setCategory(e.target.value);setPage(0)}}><option value="">{cats.loading?t('loading'):t('allCategories')}</option>{cats.data?.map(c=><option value={c.id} key={c.id}>{categoryName(c,i18n.language,t('category'))}</option>)}</select>{cats.error&&<div className="filter-error">{t('categoryLoadFailed')} <button type="button" onClick={cats.reload} className="text-link">{t('retry')}</button></div>}<select aria-label={t('status')} value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">{t('allStatuses')}</option>{['new','under_review','in_progress','resolved'].map(s=><option value={s} key={s}>{t(s)}</option>)}</select><div className="map-results">{data.loading?<Spinner/>:data.error?<ErrorState retry={data.reload}/>:data.data?.reports.length ? data.data.reports.map(r=>{const content=reportContent(r,i18n.language);return <Link to={`/reports/${r.id}`} className="map-list-item" key={r.id}><div><b dir="auto">{content.title}</b><small>{content.location}</small></div><StatusBadge status={r.status}/><ArrowUpLeft size={16}/></Link>}):<Empty/>}</div>{Boolean(data.data && data.data.count>24) && <div className="map-pagination"><button type="button" disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('back')}</button><span>{page+1} / {Math.ceil((data.data?.count||0)/24)}</span><button type="button" disabled={(page+1)*24>=(data.data?.count||0)} onClick={()=>setPage(p=>p+1)}>{t('viewAll')}</button></div>}</aside><div className="map-main"><LazyMap reports={data.data?.reports || []} height="min(72vh, 740px)"/><p className="map-credit">© OpenStreetMap contributors · {t('independent')}</p></div></div>}
  </div>
}
