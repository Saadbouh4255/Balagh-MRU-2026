import { Link } from 'react-router-dom'
import { AlertCircle, ArrowUpLeft, ImageOff, LoaderCircle, MapPin, MessageCircle, ThumbsUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import type { Report, Status } from '../types'
import { date, number } from '../lib/data'
import { publicImage } from '../lib/supabase'
import { cardImage, photoCredit } from '../lib/demo'
import { categoryName, language, originalLanguage, reportContent } from '../lib/content'
import { discloseDemo } from '../lib/preview'

export function StatusBadge({ status }: { status: Status }) { const { t } = useTranslation(); return <span className={`badge status-${status}`}>{t(status)}</span> }
export function Spinner() { const { t } = useTranslation(); return <div className="state"><LoaderCircle className="animate-spin" size={28} /><span>{t('loading')}</span></div> }
export function Empty({ title, hint }: { title?: string; hint?: string }) { const { t } = useTranslation(); return <div className="state"><ImageOff size={34} /><strong>{title || t('empty')}</strong><span>{hint || t('emptyHint')}</span></div> }
export function ErrorState({ retry }: { retry?: () => void }) { const { t } = useTranslation(); return <div className="state"><AlertCircle size={34} /><strong>{t('error')}</strong>{retry && <button className="btn outline" onClick={retry}>{t('retry')}</button>}</div> }
export function SectionHeading({ title, to }: { title: string; to?: string }) { const { t } = useTranslation(); return <div className="section-heading"><h2>{title}</h2>{to && <Link className="text-link" to={to}>{t('viewAll')} <ArrowUpLeft size={17}/></Link>}</div> }
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) { return <div className={`panel ${className}`}>{children}</div> }
export function ReportCard({ report, compact = false, followed = false }: { report: Report; compact?: boolean; followed?: boolean }) {
  const { t, i18n } = useTranslation()
  const credit = photoCredit(report.primary_image_path)
  const content = reportContent(report,i18n.language)
  const thumb = cardImage(report.primary_image_path)
  const isOriginal = content.original && originalLanguage(content.title) !== language(i18n.language)
  return <article className={`report-card ${compact ? 'compact' : ''}`}>
    <Link to={`/reports/${report.id}`} className="report-image">{report.primary_image_path ? <img loading="lazy" decoding="async" width="560" height="420" src={thumb || publicImage(report.primary_image_path)} onError={event=>{const original=publicImage(report.primary_image_path);if(original && event.currentTarget.src !== original)event.currentTarget.src=original}} alt={credit ? t('illustrativePhoto') : content.title} /> : <div className="image-fallback"><MapPin size={36}/></div>}<StatusBadge status={report.status}/></Link>
    <div className="report-body">
      <span className="eyebrow">{categoryName(report.categories,i18n.language,t('category'))}</span>{discloseDemo(report.demo_batch) && <span className="demo-badge">{t('demoBadge')}</span>}
      <h3 dir="auto"><Link to={`/reports/${report.id}`}>{content.title}</Link></h3>
      {isOriginal && <small className="original-hint">{t('originalLanguage')}</small>}
      <p className="excerpt" dir="auto">{content.description}</p>
      <div className="muted meta"><span><MapPin size={15}/>{content.location}</span><span>{date(report.created_at, i18n.language)}</span></div>
      <div className="report-foot"><span><ThumbsUp size={16}/>{number(report.votes?.[0]?.count || 0, i18n.language)}</span><span><MessageCircle size={16}/>{number(report.comments?.[0]?.count || 0, i18n.language)}</span><Link to={`/reports/${report.id}`} className="text-link">{t('viewDetails')} <ArrowUpLeft size={15}/></Link></div>
      {followed && <small className="follow-state">{t('following')}</small>}
      {credit && <a className="photo-credit" href={credit.source} target="_blank" rel="noopener noreferrer">{t('photoSource')} · {credit.artist || credit.title} · {credit.license}</a>}
    </div>
  </article>
}
