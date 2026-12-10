import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Bell, Flag, MapPin, MessageCircle, Share2, ThumbsUp, Trash2 } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { LazyMap } from '../components/LazyMap'
import { Empty, ErrorState, ReportCard, Spinner, StatusBadge } from '../components/UI'
import { useToast } from '../components/Toast'
import { useResource } from '../hooks/useResource'
import { categoryName, commentContent, historyNote, language, originalLanguage, reportContent } from '../lib/content'
import { date, getReports, number, reportSelect } from '../lib/data'
import { photoCredit } from '../lib/demo'
import { discloseDemo, hideDemoNotices } from '../lib/preview'
import { configured, db, publicImage } from '../lib/supabase'
import { Configuration } from './Home'
import type { Report, Status } from '../types'

type Comment = {id:string;content:string;user_id:string;created_at:string}
type History = {id:string;old_status:Status|null;new_status:Status;changed_by:string|null;public_note:string|null;created_at:string}
type Details = {report:Report;comments:Comment[];history:History[];images:{id:string;storage_path:string}[];vote:string|null;follow:string|null}

export default function ReportDetail() {
  const {id} = useParams()
  const {user} = useAuth()
  const resource = useResource(async ():Promise<Details> => {
    const [report,comments,history,images,vote,follow] = await Promise.all([
      db().from('reports').select(reportSelect).eq('id',id!).single(),
      db().from('comments').select('id,content,user_id,created_at').eq('report_id',id!).is('deleted_at',null)
        .order('created_at',{ascending:false}).limit(20),
      db().from('report_status_history').select('id,old_status,new_status,changed_by,public_note,created_at')
        .eq('report_id',id!).order('created_at').limit(100),
      db().from('report_images').select('id,storage_path').eq('report_id',id!).order('created_at').limit(10),
      user ? db().from('votes').select('id').eq('report_id',id!).eq('user_id',user.id).maybeSingle() : Promise.resolve({data:null,error:null}),
      user ? db().from('report_follows').select('id').eq('report_id',id!).eq('user_id',user.id).maybeSingle() : Promise.resolve({data:null,error:null})
    ])
    const error = report.error || comments.error || history.error || images.error || vote.error || follow.error
    if (error) throw error
    return {report:report.data as unknown as Report,comments:comments.data || [],history:history.data || [],
      images:images.data || [],vote:vote.data?.id || null,follow:follow.data?.id || null}
  },[id,user?.id],configured && !!id)
  if (!configured) return <div className="page container"><Configuration/></div>
  if (resource.loading) return <div className="page container"><Spinner/></div>
  if (resource.error || !resource.data) return <div className="page container"><ErrorState retry={resource.reload}/></div>
  return <ReportContent key={`${id}:${user?.id || 'guest'}`} initial={resource.data} userId={user?.id || null}/>
}

/** Local interaction state stays mounted: voting and following never replace the page. */
export function ReportContent({initial,userId}:{initial:Details;userId:string|null}) {
  const {t,i18n} = useTranslation()
  const notify = useToast()
  const location = useLocation()
  const report = initial.report
  const content = reportContent(report,i18n.language)
  const [photo,setPhoto] = useState(report.primary_image_path)
  const credit = photoCredit(photo)
  const [voted,setVoted] = useState(Boolean(initial.vote))
  const [voteCount,setVoteCount] = useState(report.votes?.[0]?.count || 0)
  const [following,setFollowing] = useState(Boolean(initial.follow))
  const [comments,setComments] = useState(initial.comments)
  const [commentsExpanded,setCommentsExpanded] = useState(false)
  const [commentCount,setCommentCount] = useState(report.comments?.[0]?.count || 0)
  const [offset,setOffset] = useState(initial.comments.length)
  const [more,setMore] = useState(initial.comments.length === 20)
  const [text,setText] = useState('')
  const [editing,setEditing] = useState<string|null>(null)
  const [editText,setEditText] = useState('')
  const [flagReason,setFlagReason] = useState('')
  const [busy,setBusy] = useState('')
  const related = useResource(()=>getReports({category:report.category_id,size:4}),[report.category_id])
  const images = [...new Set([report.primary_image_path,...initial.images.map(image=>image.storage_path)].filter((path):path is string=>!!path))]

  async function vote() {
    if (!userId || busy) {if (!userId) notify(t('authRequired'),true);return}
    const wasVoted = voted
    setBusy('vote');setVoted(!wasVoted);setVoteCount(n=>n+(wasVoted?-1:1))
    try {
      if (wasVoted) {
        const {error}=await db().from('votes').delete().eq('report_id',report.id).eq('user_id',userId)
        if (error) throw error
      } else {
        const {error}=await db().from('votes').insert({report_id:report.id,user_id:userId})
        if (error) throw error
      }
    } catch {
      setVoted(wasVoted);setVoteCount(n=>n+(wasVoted?1:-1));notify(t('failedToast'),true)
    } finally {setBusy('')}
  }
  async function follow() {
    if (!userId || busy) {if (!userId) notify(t('authRequired'),true);return}
    const wasFollowing = following
    setBusy('follow');setFollowing(!wasFollowing)
    try {
      if (wasFollowing) {
        const {error}=await db().from('report_follows').delete().eq('report_id',report.id).eq('user_id',userId)
        if (error) throw error
      } else {
        const {error}=await db().from('report_follows').insert({report_id:report.id,user_id:userId})
        if (error) throw error
      }
    } catch {setFollowing(wasFollowing);notify(t('failedToast'),true)}
    finally {setBusy('')}
  }
  async function submitComment(event:React.FormEvent) {
    event.preventDefault()
    const content = text.trim()
    if (!userId || content.length<2 || busy) return
    const temporary = `pending-${crypto.randomUUID()}`
    const now = new Date().toISOString()
    setBusy('comment');setText('');setCommentCount(n=>n+1)
    setComments(items=>[{id:temporary,user_id:userId,content,created_at:now},...items])
    try {
      const {data,error}=await db().from('comments').insert({report_id:report.id,user_id:userId,content})
        .select('id,user_id,content,created_at').single()
      if (error) throw error
      setComments(items=>items.map(item=>item.id===temporary?data:item))
      setOffset(n=>n+1)
    } catch {
      setComments(items=>items.filter(item=>item.id!==temporary))
      setCommentCount(n=>n-1);setText(content);notify(t('failedToast'),true)
    } finally {setBusy('')}
  }
  async function updateComment(item:Comment,remove=false) {
    if (busy || item.id.startsWith('pending-')) return
    if (userId!==item.user_id) return
    const next=editText.trim()
    if (!remove && (next.length<2 || next.length>1000)) return
    setBusy(item.id)
    const previous=comments
    setComments(items=>remove?items.filter(c=>c.id!==item.id):items.map(c=>c.id===item.id?{...c,content:next}:c))
    if (remove) setCommentCount(n=>n-1)
    try {
      if (remove) {
        const {data,error}=await db().rpc('delete_own_comment',{p_id:item.id})
        if (error || data!==true) throw error || new Error('Comment was not deleted')
        setOffset(n=>Math.max(0,n-1))
      } else {
        const {error}=await db().from('comments').update({content:next}).eq('id',item.id)
        if (error) throw error
      }
      setEditing(null)
    } catch {
      setComments(previous);if(remove)setCommentCount(n=>n+1);notify(t('failedToast'),true)
    } finally {setBusy('')}
  }
  async function loadMore() {
    if (busy) return
    setBusy('more')
    const {data,error}=await db().from('comments').select('id,content,user_id,created_at')
      .eq('report_id',report.id).is('deleted_at',null).order('created_at',{ascending:false}).range(offset,offset+19)
    if (error) notify(t('error'),true)
    else {
      setComments(items=>[...items,...(data||[]).filter(c=>!items.some(item=>item.id===c.id))])
      setOffset(n=>n+(data?.length||0));setMore((data?.length||0)===20)
    }
    setBusy('')
  }
  async function submitFlag(event:React.FormEvent) {
    event.preventDefault()
    if (!userId || !flagReason.trim() || busy) return
    setBusy('flag')
    const {error}=await db().from('report_flags').insert({report_id:report.id,reporter_id:userId,reason:flagReason.trim()})
    notify(error?t('failedToast'):t('success'),!!error)
    if (!error) setFlagReason('')
    setBusy('')
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({title:content.title,url:window.location.href})
      else {await navigator.clipboard.writeText(window.location.href);notify(t('shareCopied'))}
    } catch { /* The share sheet may have been dismissed. */ }
  }
  return <div className="page container detail-page">
    <Link to="/reports" className="text-link"><ArrowRight size={17}/>{t('reports')}</Link>
    {location.state?.created && <p className="form-success" role="status">{t('submitted')}</p>}
    <div className="detail-layout"><article className="detail-main">
      <div className="detail-image">{photo?<img src={publicImage(photo)} alt={credit?t('illustrativePhoto'):content.title}
        decoding="async" width="1000" height="700" onError={event=>{event.currentTarget.style.display='none'}}/>:<div className="image-fallback"><MapPin size={56}/></div>}</div>
      {images.length>1 && <div className="image-gallery" aria-label={t('image')}>{images.map(path=>
        <button type="button" aria-label={t('reportImage')} aria-pressed={photo===path} className={photo===path?'selected':''}
          key={path} onClick={()=>setPhoto(path)}><img src={publicImage(path)} loading="lazy" decoding="async" alt=""/></button>)}</div>}
      {credit && <a href={credit.source} className="photo-credit" target="_blank" rel="noopener noreferrer">
        {t('photoSource')} · {t('photoBy')} {credit.artist||credit.title} · {credit.license}</a>}
      <div className="panel detail-content">
        {discloseDemo(report.demo_batch) && <div className="demo-notice" role="note"><b>{t('demoBadge')}</b> · {t('demoNotice')}</div>}
        <div className="detail-heading"><div>
          <span className="eyebrow">{categoryName(report.categories,i18n.language,t('category'))}</span>
          <h1 dir="auto">{content.title}</h1>{content.original && originalLanguage(content.title)!==language(i18n.language) && <small className="original-hint">{t('originalLanguage')}</small>}
          <span className="muted">{date(report.created_at,i18n.language)} · {content.location}</span>
        </div><StatusBadge status={report.status}/></div>
        {userId===report.user_id && ['new','under_review'].includes(report.status) &&
          <Link className="text-link" to={`/reports/${report.id}/edit`}>{t('edit')}</Link>}
        <p className="detail-description" dir="auto">{content.description}</p>
        <p className="muted">{t('anonymousContributor')} · {t('update')}: {date(report.updated_at,i18n.language)}</p>
        <div className="detail-actions">
          <button type="button" aria-pressed={voted} className={`btn ${voted?'':'outline'}`}
            disabled={!!busy} onClick={()=>void vote()}><ThumbsUp size={17}/>{t('vote')} · <span className="stable-count">{number(voteCount,i18n.language)}</span></button>
          <button type="button" aria-pressed={following} className={`btn ${following?'':'outline'}`}
            disabled={!!busy} onClick={()=>void follow()}><Bell size={17}/>{t(following?'unfollow':'follow')}</button>
          <button type="button" className="btn outline" onClick={()=>void share()}><Share2 size={17}/>{t('share')}</button>
        </div>
        <span className="sr-only" aria-live="polite">{voted?t('vote'):''} {following?t('following'):''}</span>
      </div>
      <div className="panel comments-panel">
        <h2><MessageCircle size={21}/>{t('comments')} ({number(commentCount,i18n.language)})</h2>
        {userId?<form onSubmit={event=>void submitComment(event)}>
          <label className="field">{t('addComment')}<textarea rows={3} maxLength={1000} minLength={2} required
            value={text} onChange={event=>setText(event.target.value)}/></label>
          <button type="submit" className="btn" disabled={!!busy || text.trim().length<2}>{busy==='comment'?t('sending'):t('post')}</button>
        </form>:<Link to="/login" className="text-link">{t('authRequired')}</Link>}
        <div className="comment-list" id="report-comments">{comments.length?(commentsExpanded?comments:comments.slice(0,5)).map(item=><div className="comment-item" key={item.id}>
          <div className="comment-avatar"><UserInitial/></div>
          <div className="comment-body"><small className="muted">{date(item.created_at,i18n.language)}</small>
            {editing===item.id ? <div><textarea aria-label={t('edit')} value={editText} maxLength={1000}
              onChange={event=>setEditText(event.target.value)}/><div className="comment-actions">
              <button type="button" className="text-link" disabled={!!busy || editText.trim().length<2}
                onClick={()=>void updateComment(item)}>{t('save')}</button>
              <button type="button" className="text-link" onClick={()=>setEditing(null)}>{t('cancel')}</button>
              </div></div> : <><p dir="auto">{commentContent(item.content,i18n.language,report)}</p>
              {originalLanguage(commentContent(item.content,i18n.language,report))!==language(i18n.language) &&
                <small className="original-hint">{t('commentsOriginal')}</small>}
              {userId===item.user_id && !item.id.startsWith('pending-') && <div className="comment-actions">
                <button type="button" disabled={!!busy} className="text-link"
                  onClick={()=>{setEditing(item.id);setEditText(item.content)}}>{t('edit')}</button>
                <button type="button" disabled={!!busy} className="text-link danger"
                  onClick={()=>void updateComment(item,true)}><Trash2 size={14}/>{t('delete')}</button>
              </div>}</>}
          </div></div>):<Empty title={t('noData')}/>}</div>
        {comments.length>5 && <button type="button" className="btn outline more-comments"
          aria-controls="report-comments" aria-expanded={commentsExpanded}
          onClick={()=>setCommentsExpanded(expanded=>!expanded)}>
          {t(commentsExpanded?'fewerComments':'moreComments')}</button>}
        {more && (commentsExpanded || comments.length<=5) && <button type="button" className="btn outline more-comments" disabled={!!busy}
          onClick={()=>void loadMore()}>{busy==='more'?t('loading'):t('loadOlderComments')}</button>}
      </div>
    </article><aside className="detail-sidebar">
      <div className="panel"><h3>{t('location')}</h3><p><MapPin size={17}/>{content.location}</p>
        {report.latitude!==null && report.longitude!==null ?
          <LazyMap reports={[report]} height="230px" defer/>:<p className="muted">{t('locationUnmapped')}</p>}</div>
      <div className="panel"><h3>{t('history')}</h3><div className="timeline">{initial.history.map(entry=>
        <div className="timeline-item" key={entry.id}><span className={`timeline-dot status-${entry.new_status}`}/>
          <div><b>{t(entry.new_status)}</b><small>{date(entry.created_at,i18n.language)} · {entry.changed_by===report.user_id?
            t('contributor'):entry.changed_by?t('admin'):hideDemoNotices?t('update'):t('demoImport')}</small>
            {entry.public_note && <p dir="auto">{hideDemoNotices ? historyNote(entry.public_note,entry.new_status,i18n.language,!!report.demo_batch) : entry.public_note}</p>}
          </div></div>)}</div></div>
      {userId && <details className="panel flag-panel"><summary><Flag size={16}/>{t('flag')}</summary>
        <form onSubmit={event=>void submitFlag(event)}><label className="field">{t('flagReason')}
          <textarea required minLength={3} maxLength={500} value={flagReason} onChange={event=>setFlagReason(event.target.value)}/></label>
          <button type="submit" className="btn" disabled={!!busy || flagReason.trim().length<3}>{t('submit')}</button></form>
      </details>}
    </aside></div>
    <section className="section"><h2>{t('relatedReports')}</h2>{related.loading?<Spinner/>:related.error?<ErrorState retry={related.reload}/>:
      related.data?.reports.filter(item=>item.id!==report.id).length?<div className="reports-grid three">
        {related.data.reports.filter(item=>item.id!==report.id).slice(0,3).map(item=><ReportCard key={item.id} report={item} compact/>)}
      </div>:<Empty title={t('noData')}/>}</section>
  </div>
}

function UserInitial() { return <MessageCircle size={17} aria-hidden="true"/> }
