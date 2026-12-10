#!/usr/bin/env node
/** Curated translations of our own fictional seed scenarios, never citizen content. */
import { writeFileSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOTAL, topics, topicKeys, uuid, locations } from './seed.mjs'
const root = dirname(fileURLToPath(import.meta.url))
const descriptions = {
  roads: ['يؤثر تضرر سطح الطريق على حركة المركبات والمشاة، خصوصاً في أوقات الازدحام. تتطلب الحالة معاينة لتحديد الإصلاح المناسب.',
    'Une chaussée dégradée peut gêner les véhicules et les piétons, notamment aux heures de pointe. Une inspection permettrait de déterminer les réparations nécessaires.'],
  waste: ['يستدعي تراكم المخلفات في المنطقة السكنية جمع النفايات ومتابعة النظافة بشكل دوري.',
    'L’accumulation de déchets dans une zone habitée nécessiterait une collecte et un suivi régulier de la propreté.'],
  leaks: ['قد يؤدي تسرب المياه إلى هدرها وإتلاف سطح الطريق. يلزم فحص الشبكة لمعرفة مصدر التسرب.',
    'Une fuite d’eau pourrait provoquer des pertes et endommager la chaussée. Un contrôle du réseau permettrait d’en identifier la source.'],
  supply: ['يتطلب ضعف التزويد بالمياه أو انقطاعه متابعة مدة المشكلة ونطاق المنازل المتأثرة.',
    'Une baisse de pression ou une coupure d’eau demanderait un suivi de sa durée et des foyers concernés.'],
  lighting: ['يؤثر ضعف الإنارة العمومية على استخدام الطريق ليلاً. تحتاج المصابيح المعطلة إلى فحص وصيانة.',
    'Un éclairage public insuffisant peut compliquer les déplacements nocturnes. Les lampadaires concernés nécessiteraient une vérification.'],
  drainage: ['قد يعيق انسداد قنوات التصريف مرور المشاة والمركبات بعد الأمطار. تستدعي الحالة فحص المصرف وتنظيفه.',
    'Un caniveau obstrué peut gêner la circulation après la pluie. Un contrôle et un nettoyage du réseau seraient utiles.'],
  sidewalks: ['يصعب تلف الرصيف مرور المشاة، ولا سيما الأشخاص ذوي الإعاقة. يلزم تقييم الموضع وتحديد الإصلاح المناسب.',
    'Un trottoir endommagé peut gêner les piétons, notamment les personnes à mobilité réduite. Le passage nécessiterait une évaluation.'],
  infrastructure: ['يتطلب تلف تجهيزات الحي أو المرافق العامة معاينة لتحديد أعمال الصيانة المناسبة.',
    'La dégradation d’un équipement de quartier ou d’un espace collectif nécessiterait une inspection avant toute intervention.'],
  other: ['تحتاج هذه المشكلة الخدمية إلى معلومات إضافية ومتابعة لتحديد الجهة المعنية والإجراء المناسب.',
    'Ce problème de quartier demanderait des informations complémentaires et un suivi pour déterminer les mesures appropriées.']
}
const entries = {}
const topicText = Object.fromEntries(topicKeys.map(topic => [topic,{
  description_ar: descriptions[topic][0],description_fr: descriptions[topic][1],
  seed_description_ar: `[بلاغ توضيحي غير موثق] ${topics[topic].detailAr} الصور تمثيلية وليست من الموقع المذكور.`,
  seed_description_fr: `[Signalement fictif non vérifié] ${topics[topic].detailFr} La photographie illustre le thème et ne représente pas ce lieu.`
}]))
for (let index=0;index<TOTAL;index++) {
  const topic = topicKeys[index % topicKeys.length]
  const text = topics[topic]
  const variant = Math.floor(index / topicKeys.length) % 4
  const location = locations[(index * 5) % locations.length]
  const place = `${location.name}, ${location.city}`
  entries[uuid(`report:${index}`)] = {
    topic,
    title_ar: text.ar[variant], title_fr: text.fr[variant],
    seed_location_ar: `${place} — ${index % 5 === 0 ? 'مركز الحي التقريبي (عرض)' : 'موقع غير محدد (عرض)'}`,
    seed_location_fr: `${place} — ${index % 5 === 0 ? 'centre approximatif (démo)' : 'emplacement non précisé (démo)'}`,
    location_ar: `${place} — ${index % 5 === 0 ? 'مركز المنطقة التقريبي' : 'الموقع غير محدد'}`,
    location_fr: `${place} — ${index % 5 === 0 ? 'centre approximatif du secteur' : 'emplacement non précisé'}`
  }
}
// This is a source-controlled catalogue, not hardcoded report cards or DB data.
const target = resolve(root,'../../../frontend/src/lib/demo-translations.json')
const content = JSON.stringify({topics:topicText,reports:entries},null,2)+'\n'
if (process.argv.includes('--check')) {
  if (readFileSync(target,'utf8') !== content) throw new Error('Demo translations are out of sync with the seed plan')
} else {
  writeFileSync(target,content)
  console.log(`Prepared ${TOTAL} curated bilingual demo translations (no database writes).`)
}
