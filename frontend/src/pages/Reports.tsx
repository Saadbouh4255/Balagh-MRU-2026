import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LayoutGrid, List, Search, SlidersHorizontal } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { getCategories, getReports, number } from '../lib/data'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { Empty, ErrorState, ReportCard, Spinner } from '../components/UI'
import { configured } from '../lib/supabase'
import { Configuration } from './Home'

export default function Reports() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const value = (key: string) => params.get(key) || ''
  function set(key: string, val: string) { const next = new URLSearchParams(params); if (val) next.set(key,val); else next.delete(key); if (key !== 'page') next.delete('page'); setParams(next) }
  const page = Math.max(0,Number(value('page')) || 0)
  const search = useDebouncedValue(value('q'))
  const area = useDebouncedValue(value('area'))
  const categories = useResource(() => getCategories(),[])
  const data = useResource(() => getReports({ page, search, category:value('category'), status:value('status'), order:value('sort') || 'newest', neighborhood:area }),[page,search,area,value('category'),value('status'),value('sort')])
  const view = value('view') || 'grid'
  return <div className="page container"><div className="page-heading"><div><span className="eyebrow">BALAGH MRU</span><h1>{t('reports')}</h1><p>{t('heroDescription')}</p></div></div>
    {!configured ? <Configuration/> : <><div className="filter-bar panel"><div className="filter-title"><SlidersHorizontal size={19}/><b>{t('reports')}</b></div><label className="search-box"><Search size={18}/><input value={value('q')} onChange={e => set('q',e.target.value)} placeholder={t('search')}/></label>
      <select aria-label={t('category')} disabled={categories.loading || categories.error} value={value('category')} onChange={e => set('category',e.target.value)}><option value="">{categories.loading ? t('loading') : t('allCategories')}</option>{categories.data?.map(c=><option key={c.id} value={c.id}>{i18n.language === 'ar' ? c.name_ar : c.name_fr}</option>)}</select>
      <select aria-label={t('status')} value={value('status')} onChange={e=>set('status',e.target.value)}><option value="">{t('allStatuses')}</option>{['new','under_review','in_progress','resolved'].map(s=><option key={s} value={s}>{t(s)}</option>)}</select>
      <input aria-label={t('neighborhood')} value={value('area')} onChange={e=>set('area',e.target.value)} placeholder={t('neighborhood')}/>
      <select aria-label={t('date')} value={value('sort')} onChange={e=>set('sort',e.target.value)}><option value="newest">{t('newest')}</option><option value="oldest">{t('oldest')}</option><option value="mostVoted">{t('mostVoted')}</option></select>
       <button type="button" className="text-link" onClick={()=>setParams({})}>{t('clear')}</button></div>
       {categories.error && <div className="filter-error" role="alert">{t('categoryLoadFailed')} <button type="button" className="text-link" onClick={categories.reload}>{t('retry')}</button></div>}
       <div className="results-toolbar"><span>{number(data.data?.count ?? 0,i18n.language)} {t('reports')}</span><div><button type="button" className={`icon-btn ${view==='grid'?'selected':''}`} aria-label={t('grid')} aria-pressed={view==='grid'} onClick={()=>set('view','grid')}><LayoutGrid size={19}/></button><button type="button" className={`icon-btn ${view==='list'?'selected':''}`} aria-label={t('list')} aria-pressed={view==='list'} onClick={()=>set('view','list')}><List size={19}/></button></div></div>
      {data.loading ? <Spinner/> : data.error ? <ErrorState retry={data.reload}/> : data.data?.reports.length ? <div className={`reports-grid ${view==='list'?'list':''}`}>{data.data.reports.map(r=><ReportCard report={r} key={r.id}/>)}</div> : <Empty/>}
       {Boolean(data.data && data.data.count > 12) && <div className="pagination"><button type="button" className="btn outline" disabled={page===0} onClick={()=>set('page',String(page-1))}>{t('back')}</button><span>{number(page+1,i18n.language)} / {number(Math.ceil((data.data?.count || 0)/12),i18n.language)}</span><button type="button" className="btn outline" disabled={(page+1)*12 >= (data.data?.count || 0)} onClick={()=>set('page',String(page+1))}>{t('next')}</button></div>}</>}
  </div>
}
