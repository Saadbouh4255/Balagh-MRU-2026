import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key, { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } }) : null
export function db() {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED')
  return supabase
}
export function message(error: unknown) {
  if (error instanceof Error && error.message === 'SUPABASE_NOT_CONFIGURED') return 'config'
  return error instanceof Error ? error.message : 'unknown'
}
export const publicImage = (path?: string | null, bucket = 'report-images') => path ? db().storage.from(bucket).getPublicUrl(path).data.publicUrl : undefined
