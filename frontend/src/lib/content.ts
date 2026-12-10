import demoTranslations from './demo-translations.json'
import type { Category, Report } from '../types'

export type Language = 'ar' | 'fr'
export const language = (value: string): Language => value.startsWith('fr') ? 'fr' : 'ar'
const translations: Record<string, {topic:string;title_ar:string;title_fr:string;
  seed_location_ar:string;seed_location_fr:string;location_ar:string;location_fr:string}> = demoTranslations.reports
const topics: Record<string,{description_ar:string;description_fr:string;seed_description_ar:string;seed_description_fr:string}> =
  demoTranslations.topics
export function matchingSeedIds(search: string) {
  const query = search.trim().toLocaleLowerCase()
  if (!query) return []
  return Object.entries(translations).filter(([,item]) =>
    [item.title_ar,item.title_fr,topics[item.topic].description_ar,topics[item.topic].description_fr,item.location_ar,item.location_fr]
      .some(value=>value.toLocaleLowerCase().includes(query))).map(([id])=>id)
}

/** Only our authored fictional seed content has reviewed parallel translations.
 * Other people's reports and comments are always shown unchanged.
 */
export function reportContent(report: Pick<Report,'id'|'title'|'description'|'location_name'|'demo_batch'>, lang: string) {
  const preferred = language(lang)
  const translated = report.demo_batch === 'balagh-demo-v1' ? translations[report.id] : undefined
  const unmodifiedSeed = translated &&
    [translated.title_ar, translated.title_fr].includes(report.title) &&
    [topics[translated.topic].seed_description_ar,topics[translated.topic].seed_description_fr].includes(report.description) &&
    [translated.seed_location_ar,translated.seed_location_fr].includes(report.location_name)
  if (!unmodifiedSeed) return { title: report.title, description: report.description,
    location: report.location_name, original: true }
  return {
    title: translated[`title_${preferred}`],
    description: topics[translated.topic][`description_${preferred}`],
    location: translated[`location_${preferred}`],
    original: false
  }
}

export function categoryName(category: Category | null | undefined, lang: string, fallback: string) {
  return (language(lang)==='ar' ? category?.name_ar || category?.name_fr : category?.name_fr || category?.name_ar) || fallback
}

export function originalLanguage(text: string) {
  return /[\u0600-\u06ff]/.test(text) ? 'ar' : 'fr'
}

export function commentContent(text: string, lang: string, report: Report) {
  if (report.demo_batch === 'balagh-demo-v1' &&
    [ `Merci pour ce signalement de démonstration. Dans ce scénario, un suivi dans ${report.neighborhood} serait utile.`,
      `شكراً على البلاغ التوضيحي. في هذا السيناريو، ستكون متابعة الحالة في ${report.neighborhood} مفيدة للسكان.` ].includes(text)) {
    return language(lang) === 'ar'
      ? `شكراً على البلاغ. ستكون متابعة الحالة في ${report.neighborhood || report.location_name} مفيدة للسكان.`
      : `Merci pour ce signalement. Un suivi de la situation à ${report.neighborhood || report.location_name} serait utile.`
  }
  return text
}

export function historyNote(note: string, status: string, lang: string, demo: boolean) {
  if (!demo || !/توضيحي|العرض|démonstration|fictif|scénario/i.test(note)) return note
  if (language(lang) === 'ar') {
    return status === 'rejected' ? 'المعلومات المتاحة غير كافية لتأكيد المشكلة.'
      : status === 'resolved' ? 'تم تسجيل تحديث معالجة الحالة.' : 'تم تحديث حالة البلاغ.'
  }
  return status === 'rejected' ? 'Les informations disponibles ne permettent pas de confirmer le problème.'
    : status === 'resolved' ? 'La prise en charge du signalement a été mise à jour.'
      : 'Le statut du signalement a été mis à jour.'
}
