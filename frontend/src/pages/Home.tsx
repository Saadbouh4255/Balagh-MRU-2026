import { useTranslation } from 'react-i18next'
import { useNearViewport } from '../hooks/useNearViewport'
import { Link } from 'react-router-dom'
import { ArrowUpLeft, Building2, CheckCircle2, ClipboardList, Construction, Droplets, Lightbulb, MapPin, Megaphone, ShieldCheck, Trash2, Users, Waves, CircleHelp, Footprints } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { getCategories, getCategoryCounts, getCounts, getReports, number } from '../lib/data'
import { configured } from '../lib/supabase'
import { Empty, ErrorState, ReportCard, SectionHeading, Spinner } from '../components/UI'

export const icons: Record<string,LucideIcon> = { Construction, Trash2, Droplets, Lightbulb, Waves, Building2, CircleHelp, Footprints }
export function Configuration() { const { t } = useTranslation(); return <div className="config-banner"><CircleHelp size={22}/><div><strong>{t('configTitle')}</strong><p>{t('configText')}</p></div></div> }
export default function Home() {
  const { t, i18n } = useTranslation()
  const stats = useResource(getCounts, [])
  const cats = useResource(() => getCategories(), [])
  const categoryNear = useNearViewport('home-categories')
  const latestNear = useNearViewport('home-latest')
  const trendingNear = useNearViewport('home-trending')
  const resolvedNear = useNearViewport('home-resolved')
  const progressNear = useNearViewport('home-progress')
  const latest = useResource(() => getReports({ size: 4 }), [], latestNear)
  const resolved = useResource(() => getReports({ size: 3, status:'resolved' }), [], resolvedNear)
  const trending = useResource(() => getReports({ size: 4, order:'mostVoted' }), [], trendingNear)
  const progressing = useResource(() => getReports({ size: 3, status:'in_progress' }), [], progressNear)
  const breakdown = useResource(() => getCategoryCounts(cats.data || []), [cats.data], categoryNear && !!cats.data?.length)
  return <>
    <section className="hero"><div className="hero-art"><div className="sun-disc"/><div className="skyline"><i/><i/><i/><i/><i/><i/><i/></div><div className="monument"><i/><i/></div></div>
      <div className="container hero-inner"><div className="hero-copy"><span className="hero-kicker"><MapPin size={15}/>{t('locationCountry')}</span><h1>{t('tagline')}</h1><p>{t('heroDescription')}</p><div className="hero-actions"><Link className="btn" to="/report/new"><Megaphone size={18}/>{t('reportIssue')}</Link><Link className="btn white" to="/reports">{t('explore')}<ArrowUpLeft size={18}/></Link></div></div><div className="hero-stamp"><span className="stamp-pin"><MapPin size={58}/></span><strong>Balagh MRU</strong><small>{t('tagline')}</small></div></div>
    </section>
    <div className="container stat-overlap">{!configured ? <Configuration/> : stats.loading ? <div className="stat-grid">{[1,2,3,4].map(n=><div key={n} className="stat-card skeleton"/>)}</div> : stats.error ? <ErrorState retry={stats.reload}/> : <div className="stat-grid">{[ClipboardList,CheckCircle2,ShieldCheck,Users].map((Icon,i) => <div className="stat-card" key={i}><span className={`stat-icon stat-${i}`}><Icon size={26}/></span><div><strong>{number(stats.data?.[i] || 0,i18n.language)}</strong><small>{t(['totalReports','resolvedReports','progressReports','contributors'][i])}</small></div></div>)}</div>}</div>
    <section id="home-categories" className="section container"><SectionHeading title={t('categoryStats')} to="/reports"/>{cats.error && configured && <div className="filter-error">{t('categoryLoadFailed')} <button type="button" className="text-link" onClick={cats.reload}>{t('retry')}</button></div>}<div className="category-grid">{cats.data?.map(c => { const Icon = icons[c.icon] || CircleHelp; return <Link to={`/reports?category=${c.id}`} className="category-card" key={c.id}><span><Icon size={27}/></span><strong>{i18n.language === 'ar' ? c.name_ar : c.name_fr}</strong><small className="muted">{breakdown.data && !breakdown.error ? `${number(breakdown.data[c.id]||0,i18n.language)} ${t('reports')}` : ''}</small><ArrowUpLeft size={17}/></Link> })}{cats.loading && configured && <Spinner/>}{!cats.loading && !cats.error && !cats.data?.length && configured && <Empty title={t('noCategories')}/>}</div>{breakdown.error && <small role="status">{t('categoryCountsUnavailable')}</small>}</section>
    <section id="home-latest" className="section section-tint"><div className="container"><SectionHeading title={t('latest')} to="/reports"/>{latest.loading && configured ? <Spinner/> : latest.error && configured ? <ErrorState retry={latest.reload}/> : latest.data?.reports.length ? <div className="reports-grid">{latest.data.reports.map(r => <ReportCard key={r.id} report={r} compact/>)}</div> : configured && latestNear && <Empty/>}</div></section>
    <section id="home-trending" className="section container"><SectionHeading title={t('trending')} to="/reports?sort=mostVoted"/>{trending.loading && configured?<Spinner/>:trending.error&&configured?<ErrorState retry={trending.reload}/>:trending.data?.reports.length?<div className="reports-grid">{trending.data.reports.map(r=><ReportCard report={r} compact key={r.id}/>)}</div>:configured && trendingNear && <Empty/>}</section>
    <section className="section container"><SectionHeading title={t('how')}/><div className="steps">{[MapPin,Megaphone,CheckCircle2].map((Icon,i) => <div className="step" key={i}><span className="step-number">0{i+1}</span><div className="step-icon"><Icon size={28}/></div><h3>{t(`step${i+1}`)}</h3><p>{t(`step${i+1}Desc`)}</p></div>)}</div></section>
    <section className="section community-band"><div className="container community-inner"><div><span className="eyebrow">BALAGH MRU · NOUAKCHOTT</span><h2>{t('community')}</h2><p>{t('communityDesc')}</p><Link className="btn white" to="/report/new">{t('reportIssue')}<ArrowUpLeft size={17}/></Link></div><div className="community-symbol"><MapPin size={116} strokeWidth={1.2}/><span><Users size={52}/></span></div></div></section>
    <section id="home-resolved" className="section container"><SectionHeading title={t('resolvedRecent')} to="/reports?status=resolved"/>{resolved.loading && configured ? <Spinner/> : resolved.error ? <ErrorState retry={resolved.reload}/> : resolved.data?.reports.length ? <div className="reports-grid three">{resolved.data.reports.map(r=><ReportCard report={r} compact key={r.id}/>)}</div> : configured && resolvedNear && <Empty title={t('noData')}/>}</section>
    <section id="home-progress" className="section section-tint"><div className="container"><SectionHeading title={t('currentlyProgress')} to="/reports?status=in_progress"/>{progressing.loading && configured?<Spinner/>:progressing.error&&configured?<ErrorState retry={progressing.reload}/>:progressing.data?.reports.length?<div className="reports-grid three">{progressing.data.reports.map(r=><ReportCard report={r} compact key={r.id}/>)}</div>:configured && progressNear && <Empty/>}</div></section>
    <section className="section section-tint"><div className="container"><SectionHeading title={t('faq')} to="/faq"/><div className="faq-preview">{[1,2,3].map(n=><details key={n} className="panel"><summary>{t(`faq${n}`)}</summary><p>{t(`faqA${n}`)}</p></details>)}</div></div></section>
  </>
}
