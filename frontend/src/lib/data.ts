import { db } from './supabase'
import type { Category, Report } from '../types'
import { matchingSeedIds, reportContent } from './content'

export const reportSelect = 'id,user_id,category_id,title,description,location_name,neighborhood,latitude,longitude,status,priority,primary_image_path,created_at,updated_at,deleted_at,demo_batch,categories(*),votes(count),comments(count)'
export async function getReports({ page = 0, size = 12, search = '', category = '', status = '', order = 'newest', neighborhood = '', admin = false, lang = '' }: {
  page?: number; size?: number; search?: string; category?: string; status?: string; order?: string; neighborhood?: string; admin?: boolean; lang?: string
} = {}) {
  const translatedIds = matchingSeedIds(search)
  if (order === 'mostVoted' && !admin && !translatedIds.length) {
    const ranked = await db().rpc('ranked_reports', {
      p_search: search || null,p_category: category || null,p_status: status || null,p_area: neighborhood || null,
      p_offset: page * size,p_limit: size
    })
    if (ranked.error) throw ranked.error
    const ids = (ranked.data || []).map((r: {report_id:string}) => r.report_id)
    if (!ids.length) return { reports: [] as Report[], count: 0 }
    const { data,error } = await db().from('reports').select(reportSelect).in('id',ids)
    if (error) throw error
    const orderMap = new Map<string,number>(ids.map((id:string,index:number)=>[id,index] as const))
    return { reports:(data as unknown as Report[]).sort((a,b)=>(orderMap.get(a.id)||0)-(orderMap.get(b.id)||0)),count:Number(ranked.data[0].total_count) }
  }
  let query = db().from('reports').select(reportSelect, { count: 'exact' })
  if (!admin) query = query.is('deleted_at', null).neq('status', 'rejected')
  if (category) query = query.eq('category_id', category)
  if (status) query = query.eq('status', status)
  if (neighborhood) query = query.ilike('neighborhood', `%${neighborhood.replace(/[%_,()]/g, '')}%`)
  if (search) {
    const safe=search.replace(/[%_,()]/g,'').slice(0,100)
    query = query.or(`title.ilike.%${safe}%,description.ilike.%${safe}%${translatedIds.length?`,id.in.(${translatedIds.join(',')})`:''}`)
  }
  query = query.order(order === 'oldest' ? 'created_at' : 'created_at', { ascending: order === 'oldest' }).range(page * size, page * size + size - 1)
  const { data, count, error } = await query
  if (error) throw error
  const reports = (data as unknown as Report[]).map(report=>{
    if(!admin || !lang)return report
    const content=reportContent(report,lang)
    return {...report,title:content.title,description:content.description,location_name:content.location}
  })
  return { reports, count: count || 0 }
}
export async function getCategories(admin = false) {
  let query = db().from('categories').select('id,name_ar,name_fr,description_ar,description_fr,icon,is_active').order('created_at')
  if (!admin) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return data
}
export async function getCategoryCounts(categories: Category[]) {
  const counts = await Promise.all(categories.map(async category => {
    const {count,error} = await db().from('reports').select('id',{head:true,count:'exact'})
      .eq('category_id',category.id).is('deleted_at',null).neq('status','rejected')
    if (error) throw error
    return [category.id,count || 0] as const
  }))
  return Object.fromEntries(counts) as Record<string,number>
}
export async function getCounts() {
  const [all, resolved, progress, users] = await Promise.all([
    db().from('reports').select('id', { count: 'exact', head: true }).is('deleted_at',null).neq('status','rejected'),
    db().from('reports').select('id', { count: 'exact', head: true }).eq('status','resolved').is('deleted_at',null),
    db().from('reports').select('id', { count: 'exact', head: true }).eq('status','in_progress').is('deleted_at',null),
    db().rpc('public_registration_count')
  ])
  if (all.error || resolved.error || progress.error || users.error) throw all.error || resolved.error || progress.error || users.error
  return [all.count || 0, resolved.count || 0, progress.count || 0, users.data || 0]
}
export function date(value: string, lang: string) { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MR' : 'fr-MR', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value)) }
export function number(value: number, lang: string) { return new Intl.NumberFormat(lang === 'ar' ? 'ar-MR' : 'fr-MR').format(value) }
