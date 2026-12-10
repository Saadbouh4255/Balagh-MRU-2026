#!/usr/bin/env node
/**
 * Trusted, local-only demo import. Never bundle this file into Vite.
 * Usage: npm run demo:plan | demo:seed | demo:verify | demo:cleanup
 * SUPABASE_SERVICE_ROLE_KEY must be in the calling process environment only.
 */
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { matchCategory } from './category-safety.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const BATCH = 'balagh-demo-v1'
export const TOTAL = 60
const users = [
  ['Mariam Ould Ahmed', 'Tevragh Zeina', 'ar'], ['Aïcha Mint Mohamed', 'Ksar', 'fr'],
  ['Sidi Mohamed Ould Ali', 'Sebkha', 'ar'], ['Fatimata Ba', 'El Mina', 'fr'],
  ['Abdoulaye Diallo', 'Arafat', 'fr'], ['Khadija Mint Sidi', 'Riyadh', 'ar'],
  ['Mohamed Lemine', 'Dar Naim', 'ar'], ['Hawa Sy', 'Toujounine', 'fr'],
  ['Ahmedou Ould Brahim', 'Teyarett', 'ar'], ['Nana Mint Cheikh', 'Nouadhibou', 'fr']
]
export const locations = JSON.parse(readFileSync(resolve(root, 'locations.json'), 'utf8'))
const categories = [
  ['roads', 'الطرق والحفر', 'Routes et nids-de-poule', 'Construction'],
  ['waste', 'النفايات والنظافة', 'Déchets et propreté', 'Trash2'],
  ['leaks', 'تسرب المياه', 'Fuites d’eau', 'Droplets'],
  ['supply', 'انقطاع المياه', 'Approvisionnement en eau', 'Droplets'],
  ['lighting', 'الإنارة العمومية', 'Éclairage public', 'Lightbulb'],
  ['drainage', 'تصريف المياه', 'Drainage', 'Waves'],
  ['sidewalks', 'الأرصفة والممرات', 'Trottoirs et passages', 'Footprints'],
  ['infrastructure', 'البنية التحتية', 'Infrastructures', 'Building2'],
  ['other', 'مشاكل أخرى', 'Autres problèmes', 'CircleHelp']
]
export const topics = {
  roads: {
    ar: ['حفرة كبيرة في الطريق الرئيسي', 'تآكل طبقة الإسفلت بالقرب من الحي', 'طريق متضرر يعيق المرور', 'هبوط واضح في سطح الطريق'],
    fr: ['Un nid-de-poule sur la voie principale', 'Revêtement de chaussée dégradé', 'Une route abîmée gêne la circulation', 'Affaissement visible de la chaussée'],
    detailAr: 'تظهر مشكلة في سطح الطريق تؤثر على حركة المركبات والمشاة، خصوصاً عند ازدحام المرور. يهدف هذا المثال إلى توضيح كيفية متابعة بلاغات صيانة الطرق.',
    detailFr: 'Une dégradation visible de la chaussée complique les déplacements et peut présenter un risque pour les passants. Cet exemple illustre le suivi des réparations de voirie.',
    noteAr: 'تحديث توضيحي: تمت معاينة حالة الطريق في سيناريو العرض.', noteFr: 'Mise à jour de démonstration : état de la chaussée examiné.'
  },
  waste: {
    ar: ['تراكم النفايات قرب المنازل', 'نقطة رمي عشوائي للنفايات', 'حاويات ممتلئة منذ عدة أيام', 'مخلفات مبعثرة بجانب الطريق'],
    fr: ['Accumulation de déchets près des habitations', 'Dépôt sauvage dans le quartier', 'Conteneurs non vidés depuis plusieurs jours', 'Déchets éparpillés le long de la voie'],
    detailAr: 'تراكمت مخلفات في منطقة سكنية، ما يستدعي التنظيف والمتابعة الدورية للحفاظ على صحة السكان ونظافة الحي. هذا بلاغ توضيحي لا يصف حادثة مؤكدة.',
    detailFr: 'Des déchets dans une zone habitée nécessiteraient une collecte et un suivi réguliers pour préserver la propreté du quartier. Ce signalement est fictif.',
    noteAr: 'تحديث توضيحي: أضيفت ملاحظة بشأن جمع النفايات.', noteFr: 'Mise à jour de démonstration : collecte des déchets signalée.'
  },
  leaks: {
    ar: ['تسرب مياه مستمر في الشارع', 'أنبوب مياه متضرر قرب الطريق', 'تجمع مياه عند وصلة الشبكة', 'تسرب مياه بجوار المساكن'],
    fr: ['Fuite d’eau sur la voie publique', 'Canalisation abîmée près de la route', 'Eau stagnante autour d’une conduite', 'Fuite proche des habitations'],
    detailAr: 'تظهر آثار تسرب مياه محتمل قد يؤدي إلى هدر المياه وإتلاف الطريق، ولذلك يحتاج إلى فحص تقني. هذه بيانات عرض وليست تأكيداً لواقعة فعلية.',
    detailFr: 'Une fuite présumée pourrait entraîner une perte d’eau et une détérioration de la route ; un examen technique serait nécessaire. Données fictives.',
    noteAr: 'تحديث توضيحي: رصد تسرب المياه في سيناريو العرض.', noteFr: 'Mise à jour de démonstration : fuite examinée dans le scénario.'
  },
  supply: {
    ar: ['انقطاع المياه عن منازل الحي', 'ضعف تدفق مياه الشرب', 'تأخر عودة التزويد بالمياه', 'تذبذب خدمة المياه في المنطقة'],
    fr: ['Coupure d’eau dans plusieurs foyers', 'Faible pression du réseau d’eau', 'Retard dans le retour de l’eau', 'Approvisionnement en eau irrégulier'],
    detailAr: 'تشير الحالة التوضيحية إلى ضعف أو انقطاع خدمة التزويد بالمياه في عدد من المنازل، مع الحاجة إلى متابعة مدة الانقطاع. ليست هذه شكوى حقيقية موثقة.',
    detailFr: 'Ce scénario fictif décrit une baisse de pression ou une interruption de l’approvisionnement touchant plusieurs foyers. Aucune panne réelle n’est confirmée.',
    noteAr: 'تحديث توضيحي: استعادة التزويد في سيناريو العرض.', noteFr: 'Mise à jour de démonstration : service rétabli dans le scénario.'
  },
  lighting: {
    ar: ['انقطاع الإنارة العمومية ليلاً', 'عمود إنارة لا يعمل', 'شارع مظلم يحتاج إلى صيانة المصابيح', 'تعطل عدة مصابيح في الحي'],
    fr: ['Éclairage public absent la nuit', 'Lampadaire hors service', 'Rue sombre nécessitant un entretien', 'Plusieurs luminaires en panne'],
    detailAr: 'تتناول الحالة التوضيحية ضعف الإضاءة في منطقة سكنية وأثره على راحة مستخدمي الطريق ليلاً. الصورة المصاحبة توضيحية من مكان آخر.',
    detailFr: 'Ce scénario de démonstration concerne un éclairage insuffisant dans une zone habitée, avec des conséquences possibles pour les déplacements nocturnes.',
    noteAr: 'تحديث توضيحي: صيانة المصباح ضمن سيناريو العرض.', noteFr: 'Mise à jour de démonstration : luminaire entretenu dans le scénario.'
  },
  drainage: {
    ar: ['انسداد مجرى تصريف مياه الأمطار', 'تجمع مياه الأمطار في الشارع', 'مصرف مياه يحتاج إلى تنظيف', 'صعوبة مرور المشاة بعد هطول المطر'],
    fr: ['Caniveau obstrué après la pluie', 'Accumulation d’eau sur la chaussée', 'Évacuation des eaux à nettoyer', 'Passage difficile après les précipitations'],
    detailAr: 'يتناول هذا المثال تجمع مياه الأمطار أو انسداد قنوات التصريف وما قد ينتج عنه من صعوبة في التنقل. الإحداثيات إن وجدت تقريبية للحي فقط.',
    detailFr: 'Cet exemple évoque une accumulation d’eau de pluie ou un drain bouché pouvant gêner la circulation. Les coordonnées indiquent uniquement le centre approximatif du quartier.',
    noteAr: 'تحديث توضيحي: تنظيف مجرى التصريف في سيناريو العرض.', noteFr: 'Mise à jour de démonstration : drain nettoyé dans le scénario.'
  },
  sidewalks: {
    ar: ['رصيف متضرر يصعب عبوره', 'بلاطات مكسورة على ممر المشاة', 'حافة رصيف تشكل عائقاً', 'ممر مشاة يحتاج إلى إصلاح'],
    fr: ['Trottoir dégradé et difficile à emprunter', 'Dalles cassées sur le passage piéton', 'Bordure de trottoir endommagée', 'Cheminement piéton à réparer'],
    detailAr: 'توضح الحالة آثار تلف رصيف على سهولة مرور المشاة، ولا سيما الأطفال والأشخاص ذوي الإعاقة. هذه واقعة افتراضية للعرض فقط.',
    detailFr: 'Un trottoir abîmé pourrait gêner les piétons, notamment les personnes à mobilité réduite. Ce cas est un exemple fictif.',
    noteAr: 'تحديث توضيحي: إصلاح الممر ضمن سيناريو العرض.', noteFr: 'Mise à jour de démonstration : passage réparé dans le scénario.'
  },
  infrastructure: {
    ar: ['تدهور مرفق عام في المنطقة', 'جدار خارجي يحتاج إلى صيانة', 'بوابة مرفق عمومي متضررة', 'تلف في محيط منشأة عامة'],
    fr: ['Équipement public en mauvais état', 'Mur extérieur nécessitant un entretien', 'Portail d’un équipement collectif abîmé', 'Dégradation près d’un bâtiment public'],
    detailAr: 'يصور هذا المثال الحاجة المحتملة إلى صيانة أحد مرافق الحي العامة من دون الإشارة إلى جهة رسمية بعينها. الصورة توضيحية ولا توثق هذا المكان.',
    detailFr: 'Cet exemple illustre un besoin potentiel d’entretien d’un équipement collectif sans impliquer d’autorité particulière. La photo est illustrative.',
    noteAr: 'تحديث توضيحي: معالجة الخلل في سيناريو العرض.', noteFr: 'Mise à jour de démonstration : défaut pris en charge dans le scénario.'
  },
  other: {
    ar: ['حاجة المنطقة إلى تحسين النظافة', 'مخلفات تؤثر على استخدام الممر', 'تلف بسيط في تجهيزات الحي', 'مشكلة خدمية قرب الطريق'],
    fr: ['Propreté du quartier à améliorer', 'Débris gênant le passage', 'Petit équipement de quartier abîmé', 'Problème de service près de la route'],
    detailAr: 'مثال افتراضي لمشكلة عامة تتطلب اهتمام المجتمع ومتابعة متدرجة. لا تمثل البيانات حادثة موثقة أو بلاغاً صادراً عن سكان فعليين.',
    detailFr: 'Exemple fictif d’un problème de quartier nécessitant un suivi communautaire. Il ne s’agit ni d’un incident vérifié ni d’un témoignage réel.',
    noteAr: 'تحديث توضيحي: تمت متابعة الحالة.', noteFr: 'Mise à jour de démonstration : situation suivie.'
  }
}
export const topicKeys = Object.keys(topics)
const statuses = [...Array(18).fill('resolved'), ...Array(4).fill('rejected'),
  ...Array(19).fill('in_progress'), ...Array(7).fill('under_review'), ...Array(12).fill('new')]
export const uuid = value => {
  const bytes = createHash('sha1').update(`balagh-mru:${BATCH}:${value}`).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 15) | 80
  bytes[8] = (bytes[8] & 63) | 128
  const hex = bytes.toString('hex')
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
}
const check = (result, label) => {
  if (result.error) throw new Error(`${label}: ${result.error.message}`)
  return result.data
}
const stamp = (iso, hours) => new Date(new Date(iso).getTime() + hours * 3600000).toISOString()

export function reportPlan(index, accounts, categoryIds, photos, now = new Date()) {
  const topic = topicKeys[index % topicKeys.length]
  const template = topics[topic]
  const location = locations[(index * 5) % locations.length]
  const locale = index % 2 ? 'fr' : 'ar'
  const title = template[locale][Math.floor(index / topicKeys.length) % 4]
  const ageDays = 60 - index
  const createdAt = new Date(now.getTime() - ageDays * 86400000 + (index % 8) * 3600000).toISOString()
  const mapped = index % 5 === 0
  const imageTopic = topic === 'other'
    ? (Math.floor(index / topicKeys.length) % 4 < 2 ? 'waste' : 'infrastructure')
    : topic
  const images = photos.filter(photo => photo.category === imageTopic)
  if (!images.length) throw new Error(`No licensed photo for ${topic}; download photos before seeding`)
  const photo = images[Math.floor(index / topicKeys.length) % images.length]
  const id = uuid(`report:${index}`)
  const author = accounts[index % accounts.length]
  const path = `${author.id}/demo/${BATCH}/${id}-${photo.file.replace(/\\.jpg$/i, '.jpg')}`
  const locationName = mapped
    ? `${location.name}, ${location.city} — ${locale === 'ar' ? 'مركز الحي التقريبي (عرض)' : 'centre approximatif (démo)'}`
    : `${location.name}, ${location.city} — ${locale === 'ar' ? 'موقع غير محدد (عرض)' : 'emplacement non précisé (démo)'}`
  return { id, index, topic, locale, photo, path, author, createdAt, status: statuses[index],
    row: { id, user_id: author.id, category_id: categoryIds[topic], title,
      description: `${locale === 'ar' ? '[بلاغ توضيحي غير موثق]' : '[Signalement fictif non vérifié]'} ${template[locale === 'ar' ? 'detailAr' : 'detailFr']} ${locale === 'ar' ? 'الصور تمثيلية وليست من الموقع المذكور.' : 'La photographie illustre le thème et ne représente pas ce lieu.'}`,
      location_name: locationName, neighborhood: location.name,
      latitude: mapped ? location.lat : null, longitude: mapped ? location.lng : null,
      status: statuses[index], priority: index % 19 === 0 ? 'urgent' : index % 7 === 0 ? 'high' : index % 10 === 0 ? 'low' : 'normal',
      primary_image_path: path, created_at: createdAt, updated_at: stamp(createdAt, Math.min(ageDays * 15, 350)),
      demo_batch: BATCH } }
}

async function loadClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY locally (never VITE_* for the secret).')
  const project = new URL(url).hostname.split('.')[0]
  if (process.env.BALAGH_DEMO_CONFIRM_PROJECT !== project)
    throw new Error(`Set BALAGH_DEMO_CONFIRM_PROJECT=${project} to confirm the intended project.`)
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
async function listDemoUsers(client) {
  const found = new Map()
  let page = 1
  while (true) {
    const data = check(await client.auth.admin.listUsers({ page, perPage: 100 }), 'List auth users')
    for (const user of data.users) {
      if (user.email?.endsWith('@example.invalid') && user.email.startsWith('balagh-demo-')) found.set(user.email, user)
    }
    if (data.users.length < 100) break
    page++
  }
  return found
}
async function ensureUsers(client) {
  const existing = await listDemoUsers(client)
  const loginPassword = process.env.BALAGH_DEMO_LOGIN_PASSWORD
  if (loginPassword && loginPassword.length < 12)
    throw new Error('BALAGH_DEMO_LOGIN_PASSWORD must contain at least 12 characters.')
  for (let i = 0; i < users.length; i++) {
    const email = `balagh-demo-${String(i + 1).padStart(2, '0')}@example.invalid`
    const account = existing.get(email)
    if (!account) continue
    if (account.user_metadata?.demo_batch !== BATCH)
      throw new Error(`Refusing to modify an existing, untagged auth user: ${email}`)
    const role = check(await client.from('user_roles').select('role')
      .eq('user_id', account.id).single(), 'Check existing demo role before writes')
    if (role.role !== 'citizen')
      throw new Error(`Demo user ${email} must have citizen role; refusing to continue`)
  }
  const accounts = []
  for (let i = 0; i < users.length; i++) {
    const [full_name, neighborhood, preferred_language] = users[i]
    const email = `balagh-demo-${String(i + 1).padStart(2, '0')}@example.invalid`
    let account = existing.get(email)
    if (!account) account = check(await client.auth.admin.createUser({
      email, password: i === 0 && loginPassword ? loginPassword : randomBytes(32).toString('hex'), email_confirm: true,
      user_metadata: { full_name, neighborhood, preferred_language, demo_batch: BATCH }
    }), `Create demo account ${i + 1}`).user
    else if (i === 0 && loginPassword)
      check(await client.auth.admin.updateUserById(account.id, { password: loginPassword }), 'Set demo login password')
    if (!account?.id) throw new Error(`No auth UUID for ${email}`)
    accounts.push({ id: account.id, email, full_name, neighborhood, preferred_language })
  }
  for (const user of accounts) {
    const role = check(await client.from('user_roles').select('role').eq('user_id', user.id).single(), 'Check demo role')
    if (role.role !== 'citizen') throw new Error(`Demo user ${user.email} must have citizen role; refusing to continue`)
    const profile = check(await client.from('profiles').select('id,demo_batch')
      .eq('id', user.id).single(), 'Check demo profile')
    if (profile.demo_batch && profile.demo_batch !== BATCH)
      throw new Error(`Demo user ${user.email} has a conflicting profile marker`)
    // The Auth trigger creates profile fields; on reruns, preserve any profile
    // edits rather than overwriting them with the original fictional defaults.
    if (!profile.demo_batch) check(await client.from('profiles')
      .update({demo_batch: BATCH}).eq('id', user.id), 'Tag demo profile')
  }
  return accounts
}
async function inspectCategories(client) {
  const existing = check(await client.from('categories').select('id,name_ar,name_fr,is_active'), 'Read categories')
  const planned = categories.map(([key, name_ar, name_fr, icon]) =>
    ({key, id:uuid(`category:${key}`), name_ar, name_fr, icon}))
  const matches = new Map(planned.map(category => [category.key, matchCategory(existing, category)]))
  return {planned, matches}
}
async function ensureCategories(client, {planned, matches}) {
  const categoryIds = {}
  for (const category of planned) {
    const {key,id,name_ar,name_fr,icon} = category
    let resolvedId = matches.get(key)
    if (!resolvedId) {
      // Check again before writing in case a prior interrupted run inserted it.
      const latest = check(await client.from('categories').select('id,name_ar,name_fr,is_active'),
        `Recheck category ${key}`)
      resolvedId = matchCategory(latest, category)
    }
    if (!resolvedId) {
      check(await client.from('categories').insert({
        id, name_ar, name_fr, icon, is_active: true,
        description_ar: `فئة بلاغات ${name_ar}`, description_fr: `Signalements : ${name_fr}`
      }), `Add category ${key}`)
      resolvedId = id
    }
    categoryIds[key] = resolvedId
  }
  return categoryIds
}
function getPhotos() {
  const file = resolve(root, 'photos.json')
  if (!existsSync(file)) throw new Error('No licensed photographs. Run npm run demo:photos first.')
  const photos = JSON.parse(readFileSync(file, 'utf8'))
  if (photos.length < 14) throw new Error(`Only ${photos.length} licensed photos; at least 14 required before seeding`)
  for (const photo of photos) {
    const path = resolve(root, 'photos', photo.file)
    if (!existsSync(path)) throw new Error(`Missing downloaded photo: ${photo.file}`)
    const buffer = readFileSync(path)
    if (buffer.length > 5 * 1024 * 1024 || buffer[0] !== 255 || buffer[1] !== 216 ||
        createHash('sha256').update(buffer).digest('hex') !== photo.sha256)
      throw new Error(`Photo integrity failed: ${photo.file}`)
  }
  return photos
}
async function upload(client, plans) {
  const seen = new Set()
  for (const plan of plans) {
    const buffer = readFileSync(resolve(root, 'photos', plan.photo.file))
    const result = await client.storage.from('report-images').upload(plan.path, buffer,
      { contentType: 'image/jpeg', cacheControl: '86400', upsert: false })
    if (result.error) {
      if (!/already exists|duplicate/i.test(result.error.message)) throw new Error(`Upload ${plan.path}: ${result.error.message}`)
      const downloaded = check(await client.storage.from('report-images').download(plan.path), `Verify existing ${plan.path}`)
      if (createHash('sha256').update(Buffer.from(await downloaded.arrayBuffer())).digest('hex') !== plan.photo.sha256)
        throw new Error(`An existing demo image has different content: ${plan.path}`)
    }
    seen.add(plan.photo.file)
  }
  return seen.size
}
async function seed(client) {
  const photos = getPhotos()
  check(await client.from('reports').select('demo_batch').limit(1), 'Missing follow-up migration 202612090002_demo_readiness.sql')
  // Validate both existing multilingual categories and report-ID ownership
  // before creating even the first fictional auth account.
  await inspectCategories(client)
  const plannedIds = Array.from({length:TOTAL}, (_, i) => uuid(`report:${i}`))
  const prior = check(await client.from('reports').select('id,demo_batch')
    .in('id', plannedIds), 'Check planned report IDs before writes')
  if (prior.some(row => row.demo_batch !== BATCH))
    throw new Error('Deterministic report ID collides with non-demo data; aborted')
  const accounts = await ensureUsers(client)
  const categoryIds = await ensureCategories(client, await inspectCategories(client))
  const plans = Array.from({length: TOTAL}, (_, i) => reportPlan(i, accounts, categoryIds, photos))
  const existing = check(await client.from('reports').select('id,demo_batch,created_at').in('id', plans.map(p => p.id)), 'Check existing report IDs')
  if (existing.some(row => row.demo_batch !== BATCH)) throw new Error('Deterministic report ID collides with non-demo data; aborted')
  const createdAt = new Map(existing.map(row => [row.id, row.created_at]))
  for (const plan of plans) if (createdAt.has(plan.id)) plan.createdAt = createdAt.get(plan.id)
  const distinctPhotos = await upload(client, plans)
  for (const plan of plans) {
    if (createdAt.has(plan.id)) continue
    check(await client.from('reports').insert(plan.row), `Insert report ${plan.index + 1}`)
  }
  for (const plan of plans) {
    check(await client.from('report_images').upsert({
      id: uuid(`image:${plan.index}`), report_id: plan.id, storage_path: plan.path, created_at: plan.createdAt
    }, { onConflict: 'id', ignoreDuplicates: true }), `Link image ${plan.index + 1}`)
    if (plan.index % 9 === 0) check(await client.from('report_contacts').upsert({
      report_id: plan.id, user_id: plan.author.id, contact: `balagh-demo-contact-${plan.index}@example.invalid`,
      created_at: plan.createdAt
    }, { onConflict: 'report_id', ignoreDuplicates: true }), 'Insert fictional contact')
  }
  await seedHistory(client, plans)
  await seedActivity(client, plans, accounts)
  console.log(`Seeded ${plans.length} tagged reports, ${accounts.length} citizen accounts, ${distinctPhotos} distinct licensed photographs (${plans.length} storage objects).`)
  if (process.env.BALAGH_DEMO_LOGIN_PASSWORD)
    console.log('Demo profile can be inspected by signing in as balagh-demo-01@example.invalid with the password set in your local shell.')
}
async function seedHistory(client, plans) {
  const history = check(await client.from('report_status_history')
    .select('id,report_id,old_status,new_status,created_at')
    .in('report_id', plans.map(p => p.id)), 'Read demo status history')
  for (const plan of plans) {
    const first = history.find(row => row.report_id === plan.id && row.old_status === null)
    if (!first) throw new Error(`Missing trigger-created initial history for ${plan.id}`)
    if (first.new_status !== 'new' || first.created_at !== plan.createdAt)
      check(await client.from('report_status_history').update({
        new_status: 'new', created_at: plan.createdAt
      }).eq('id', first.id), 'Normalize initial demo history')
    const steps = plan.status === 'new' ? [] : plan.status === 'under_review' ? ['under_review']
      : plan.status === 'rejected' ? ['under_review','rejected']
      : plan.status === 'in_progress' ? ['under_review','in_progress']
      : ['under_review','in_progress','resolved']
    let previous = 'new'
    for (let j = 0; j < steps.length; j++) {
      const status = steps[j]
      const template = topics[plan.topic]
      const note = status === 'resolved' ? template[plan.locale === 'ar' ? 'noteAr' : 'noteFr']
        : status === 'rejected' ? (plan.locale === 'ar'
          ? 'سيناريو توضيحي: معلومات غير كافية لتأكيد المشكلة.' : 'Scénario fictif : informations insuffisantes pour confirmer le problème.')
        : (plan.locale === 'ar' ? 'تحديث حالة توضيحي، وليس إجراءً رسمياً.' : 'Changement fictif, sans intervention officielle.')
      check(await client.from('report_status_history').upsert({
        id: uuid(`history:${plan.index}:${j}`), report_id: plan.id, old_status: previous, new_status: status,
        changed_by: null, public_note: note, created_at: stamp(plan.createdAt, (j + 1) * (plan.status === 'resolved' ? 72 : 25))
      }, {onConflict: 'id', ignoreDuplicates: true}), `Insert history ${plan.index}:${j}`)
      previous = status
    }
  }
}
async function seedActivity(client, plans, accounts) {
  const comments = [], votes = [], follows = [], flags = [], notifications = []
  for (const plan of plans) {
    const eligible = plan.status !== 'rejected'
    if (!eligible) continue
    const count = plan.status === 'new' ? 1 : plan.status === 'under_review' ? 2 : 3
    for (let j = 0; j < count; j++) {
      const author = accounts[(plan.index + j + 2) % accounts.length]
      comments.push({
        id: uuid(`comment:${plan.index}:${j}`), report_id: plan.id, user_id: author.id,
        content: (plan.index + j) % 2 ? `Merci pour ce signalement de démonstration. Dans ce scénario, un suivi dans ${plan.row.neighborhood} serait utile.`
          : `شكراً على البلاغ التوضيحي. في هذا السيناريو، ستكون متابعة الحالة في ${plan.row.neighborhood} مفيدة للسكان.`,
        created_at: stamp(plan.createdAt, 10 + j * 18)
      })
    }
    const voteCount = 2 + (plan.index * 3) % 7
    for (let j = 0; j < voteCount; j++) {
      const account = accounts[(plan.index + j + 1) % accounts.length]
      votes.push({ id: uuid(`vote:${plan.index}:${j}`), report_id: plan.id, user_id: account.id,
        created_at: stamp(plan.createdAt, 5 + j * 3) })
    }
    for (let j = 0; j < 2 + plan.index % 3; j++) {
      const account = accounts[(plan.index + j + 3) % accounts.length]
      follows.push({ id: uuid(`follow:${plan.index}:${j}`), report_id: plan.id, user_id: account.id,
        created_at: stamp(plan.createdAt, 6 + j * 4) })
    }
    if (plan.status === 'resolved' || plan.status === 'in_progress') {
      notifications.push({
        id: uuid(`notification:${plan.index}`), report_id: plan.id, user_id: plan.author.id,
        type: 'status_changed', title: 'Demo status update',
        body: `The report status is now ${plan.status}`, is_read: plan.index % 3 === 0,
        created_at: stamp(plan.createdAt, plan.status === 'resolved' ? 217 : 54)
      })
    }
    if (plan.index % 17 === 0) flags.push({
      id: uuid(`flag:${plan.index}`), report_id: plan.id,
      reporter_id: accounts[(plan.index + 1) % accounts.length].id,
      reason: 'Demo: review illustrative photograph', details: 'Illustrative image from another location; not evidence of a real incident.',
      status: 'pending', created_at: stamp(plan.createdAt, 20)
    })
  }
  for (const [table, rows] of Object.entries({report_follows:follows,votes,comments,notifications,report_flags:flags})) {
    for (let i = 0; i < rows.length; i += 50)
      check(await client.from(table).upsert(rows.slice(i,i+50),
        {onConflict: 'id', ignoreDuplicates: true}), `Seed ${table} batch ${i / 50 + 1}`)
  }
  console.log(`Activity plan: ${comments.length} comments, ${votes.length} votes, ${follows.length} follows, ${notifications.length} explicit status notifications, ${flags.length} flags.`)
}
async function verify(client) {
  const accounts = await listDemoUsers(client)
  const demo = [...accounts.values()].filter(account => account.user_metadata?.demo_batch === BATCH)
  const reports = check(await client.from('reports').select('id,user_id,category_id,status,latitude,longitude,primary_image_path,demo_batch')
    .eq('demo_batch', BATCH).order('id'), 'Read demo reports')
  const ids = reports.map(r => r.id)
  const result = { profiles: demo.length, reports: reports.length, photos: 0, categories: 0 }
  const profiles = check(await client.from('profiles').select('id').eq('demo_batch', BATCH), 'Verify tagged profiles')
  if (profiles.length !== demo.length || profiles.some(profile => !demo.some(user => user.id === profile.id)))
    throw new Error('Demo profile and tagged auth-user identifiers do not match')
  const cats = check(await client.from('categories').select('id').eq('is_active',true), 'Read categories')
  result.categories = cats.length
  const settings = check(await client.from('platform_settings').select('key'), 'Verify platform settings')
  result.platform_settings = settings.length
  if (['platform_name','contact_email','default_language','default_theme','public_info']
    .some(key => !settings.some(setting => setting.key === key)))
    throw new Error('Missing default platform settings')
  const categoryIds = categories.map(([key]) => uuid(`category:${key}`))
  const { count:auditCount,error:auditError } = await client.from('audit_logs')
    .select('id',{head:true,count:'exact'}).eq('entity_type','categories').in('entity_id', categoryIds)
  if (auditError) throw new Error(`Verify category audit: ${auditError.message}`)
  result.demo_category_audit_logs = auditCount
  for (const report of reports) {
    if (!demo.some(u => u.id === report.user_id)) throw new Error(`Non-demo author for ${report.id}`)
    if (!cats.some(c => c.id === report.category_id)) throw new Error(`Missing category for ${report.id}`)
    if ((report.latitude === null) !== (report.longitude === null)) throw new Error(`Partial coordinates for ${report.id}`)
    if (!report.primary_image_path?.includes(`/demo/${BATCH}/${report.id}-`)) throw new Error(`Incorrect image path for ${report.id}`)
    const url = client.storage.from('report-images').getPublicUrl(report.primary_image_path).data.publicUrl
    const response = await fetch(url, { method:'HEAD' })
    if (!response.ok) throw new Error(`Broken public image for ${report.id}: HTTP ${response.status}`)
    result.photos++
  }
  const reportImages = check(await client.from('report_images').select('report_id,storage_path').in('report_id', ids), 'Verify linked images')
  if (reportImages.length !== reports.length || reports.some(report =>
    reportImages.filter(image => image.report_id === report.id && image.storage_path === report.primary_image_path).length !== 1))
    throw new Error('Every demo report must have exactly one linked primary photograph')
  const history = check(await client.from('report_status_history')
    .select('report_id,old_status,new_status,changed_by,created_at').in('report_id', ids), 'Verify status history')
  for (const report of reports) {
    const sequence = history.filter(row => row.report_id === report.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
    if (!sequence.length || sequence[0].old_status !== null || sequence[0].new_status !== 'new' ||
        sequence.some((entry, index) => index && entry.old_status !== sequence[index - 1].new_status) ||
        sequence.at(-1).new_status !== report.status ||
        sequence.slice(1).some(entry => entry.changed_by !== null))
      throw new Error(`Inconsistent demo history for ${report.id}`)
  }
  const demoIds = new Set(demo.map(user => user.id))
  for (const [table, column] of [['votes','user_id'], ['comments','user_id'], ['report_follows','user_id'],
    ['report_flags','reporter_id'], ['notifications','user_id'], ['report_contacts','user_id']]) {
    const rows = check(await client.from(table).select(`report_id,${column}`).in('report_id', ids), `Verify ${table} ownership`)
    result[`${table}_from_other_users`] = rows.filter(row => !demoIds.has(row[column])).length
  }
  for (const table of ['report_images','report_contacts','votes','comments','report_follows','report_status_history','notifications','report_flags']) {
    if (!ids.length) { result[table] = 0; continue }
    const {count,error} = await client.from(table).select(table === 'report_contacts' ? 'report_id' : 'id',
      {head:true,count:'exact'}).in('report_id',ids)
    if (error) throw new Error(`${table}: ${error.message}`)
    result[table] = count
  }
  const roles = check(await client.from('user_roles').select('user_id,role').in('user_id',demo.map(u=>u.id)), 'Verify demo roles')
  if (roles.length !== demo.length || roles.some(role => role.role !== 'citizen'))
    throw new Error('Every demo user must have citizen privileges only')
  console.log(JSON.stringify(result,null,2))
  if (reports.length !== TOTAL || demo.length !== users.length) throw new Error('Demo import incomplete; rerun demo:seed.')
}
async function cleanup(client) {
  if (!process.argv.includes('--confirm-demo-cleanup')) throw new Error('Cleanup requires --confirm-demo-cleanup.')
  const expectedEmails = new Set(users.map((_, i) => `balagh-demo-${String(i + 1).padStart(2, '0')}@example.invalid`))
  const accounts = [...(await listDemoUsers(client)).values()]
    .filter(user => user.user_metadata?.demo_batch === BATCH && expectedEmails.has(user.email))
  const ids = accounts.map(user=>user.id)
  if (!ids.length) { console.log('No expected, tagged demo accounts to remove.'); return }
  const photoManifest = getPhotos()
  const accountByEmail = new Map(accounts.map(account => [account.email, account]))
  const plannedAccounts = users.map((_, index) => {
    const email = `balagh-demo-${String(index + 1).padStart(2, '0')}@example.invalid`
    return { id: accountByEmail.get(email)?.id || uuid(`missing-account:${index}`) }
  })
  const expectedPaths = new Set(Array.from({ length: TOTAL }, (_, index) =>
    reportPlan(index, plannedAccounts, Object.fromEntries(topicKeys.map(key => [key, key])), photoManifest).path))
  const all = check(await client.from('reports').select('id,user_id,demo_batch,primary_image_path').in('user_id',ids), 'Check demo-owned reports')
  if (all.some(row => row.demo_batch !== BATCH)) throw new Error('A demo account owns genuine reports; refusing cleanup.')
  const demoReports = check(await client.from('reports').select('id,user_id').eq('demo_batch', BATCH), 'Check every tagged report')
  if (demoReports.some(row => !ids.includes(row.user_id)))
    throw new Error('A tagged report has a non-demo owner; refusing cleanup.')
  const reportIds = new Set(all.map(row => row.id))
  const demoUsers = new Set(ids)
  // Both directions matter: removing a report would erase genuine citizens'
  // interactions, while removing a demo account could cascade genuine activity.
  for (const [table, column] of [['comments','user_id'], ['votes','user_id'], ['report_follows','user_id'],
    ['report_flags','reporter_id'], ['report_contacts','user_id'], ['notifications','user_id']]) {
    const byAuthor = check(await client.from(table).select(`report_id,${column}`).in(column, ids), `Check ${table} by demo user`)
    if (byAuthor.some(row => !reportIds.has(row.report_id)))
      throw new Error(`A demo user has ${table} on non-demo content; refusing cleanup.`)
    if (reportIds.size) {
      const byReport = check(await client.from(table).select(`report_id,${column}`)
        .in('report_id', [...reportIds]), `Check ${table} on demo reports`)
      if (byReport.some(row => !demoUsers.has(row[column])))
        throw new Error(`A genuine user has ${table} on demo content; refusing cleanup.`)
    }
  }
  const authoredHistory = check(await client.from('report_status_history').select('report_id')
    .in('changed_by', ids), 'Check history references')
  if (authoredHistory.some(row => !reportIds.has(row.report_id)))
    throw new Error('A demo user changed genuine report history; refusing cleanup.')
  if (reportIds.size) {
    const history = check(await client.from('report_status_history').select('changed_by')
      .in('report_id', [...reportIds]), 'Check outside moderation of demo reports')
    if (history.some(row => row.changed_by && !demoUsers.has(row.changed_by)))
      throw new Error('A genuine user moderated demo history; refusing cleanup.')
    const audit = check(await client.from('audit_logs').select('actor_id')
      .eq('entity_type', 'report').in('entity_id', [...reportIds]), 'Check genuine report audit activity')
    if (audit.some(row => row.actor_id && !demoUsers.has(row.actor_id)))
      throw new Error('A genuine user audited or moderated a demo report; refusing cleanup.')
  }
  for (const [table, column] of [['audit_logs','actor_id'], ['platform_settings','updated_by']]) {
    const references = check(await client.from(table).select(column).in(column, ids), `Check ${table} references`)
    if (references.length) throw new Error(`A demo user is referenced in ${table}; inspect before cleanup.`)
  }
  if (all.some(row => !expectedPaths.has(row.primary_image_path)))
    throw new Error('Unexpected report image path; refusing cleanup.')
  if (reportIds.size) {
    const linked = check(await client.from('report_images').select('report_id,storage_path')
      .in('report_id', [...reportIds]), 'Check demo report attachments')
    if (linked.length !== all.length || linked.some(image =>
      !all.some(report => report.id === image.report_id && report.primary_image_path === image.storage_path)))
      throw new Error('A demo report has non-demo or missing attachments; refusing cleanup.')
  }
  const paths = []
  for (const account of accounts) {
    const folder = `${account.id}/demo/${BATCH}`
    for (let offset = 0; ; offset += 100) {
      const items = check(await client.storage.from('report-images').list(folder, {limit:100,offset}),
        `List tagged images in ${folder}`)
      for (const item of items) {
        const path = `${folder}/${item.name}`
        if (!expectedPaths.has(path) || !item.id) throw new Error(`Unexpected object in demo image folder: ${path}`)
        paths.push(path)
      }
      if (items.length < 100) break
    }
  }
  console.log(`Removing only ${all.length} tagged reports, ${paths.length} demo images, ${accounts.length} tagged auth accounts.`)
  // Delete database rows first: a storage error must not leave live reports
  // with broken image links. The tagged accounts survive until images are gone,
  // so an interrupted cleanup can be retried safely.
  check(await client.from('reports').delete().eq('demo_batch',BATCH), 'Remove tagged demo reports')
  for (let i=0;i<paths.length;i+=50) check(await client.storage.from('report-images').remove(paths.slice(i,i+50)), 'Remove demo images')
  for (const account of accounts) check(await client.auth.admin.deleteUser(account.id), `Remove demo account ${account.id}`)
  console.log('Demo records removed. Shared categories and platform settings were intentionally preserved.')
}

async function main() { try {
  const command = process.argv[2]
  if (command === '--plan') {
    console.log(`Plan: ${TOTAL} reports / ${users.length} fictional citizens / ${categories.length} active categories / ${locations.length} OSM-verified area centers (one mapped report per five).`)
    console.log(`Statuses: ${JSON.stringify(Object.groupBy(statuses, s=>s),(_,v)=>Array.isArray(v)?v.length:v)}`)
    const activity = statuses.reduce((acc, status, index) => {
      if (status !== 'rejected') {
        acc.comments += status === 'new' ? 1 : status === 'under_review' ? 2 : 3
        acc.votes += 2 + (index * 3) % 7
        acc.follows += 2 + index % 3
        acc.flags += Number(index % 17 === 0)
        acc.notifications += Number(status === 'resolved' || status === 'in_progress')
      }
      return acc
    }, { comments:0, votes:0, follows:0, notifications:0, flags:0 })
    console.log(`Planned interactions (not inserted): ${JSON.stringify(activity)}`)
    console.log(`Licensed images available: ${existsSync(resolve(root,'photos.json')) ? getPhotos().length : 0}; no database write performed.`)
  } else if (['--seed','--verify','--cleanup'].includes(command)) {
    const client = await loadClient()
    if (command === '--seed') await seed(client)
    else if (command === '--verify') await verify(client)
    else await cleanup(client)
  } else throw new Error('Use --plan, --seed, --verify or --cleanup --confirm-demo-cleanup.')
} catch (error) {
  console.error(`Demo import failed: ${error instanceof Error ? error.message : 'unknown error'}`)
  process.exitCode = 1
} }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
