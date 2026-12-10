import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'
import i18n from '../i18n'

type AuthState = { user: User | null; profile: Profile | null; role: string; loading: boolean; refresh: () => Promise<void> }
const AuthContext = createContext<AuthState>({ user: null, profile: null, role: 'citizen', loading: true, refresh: async () => {} })
export const useAuth = () => useContext(AuthContext)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [role, setRole] = useState('citizen')
  const [loading, setLoading] = useState(true)
  async function refresh() {
    if (!supabase) { setLoading(false); return }
    const { data: { user: current } } = await supabase.auth.getUser()
    setUser(current)
    if (current) {
      const [p, r] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', current.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', current.id).maybeSingle()
      ])
      setProfile(p.data as Profile | null)
      setRole(r.data?.role || 'citizen')
      if (p.data) {
        if (p.data.preferred_language !== i18n.language) {
          void i18n.changeLanguage(p.data.preferred_language)
          localStorage.setItem('balagh-language', p.data.preferred_language)
        }
        if (p.data.preferred_theme !== localStorage.getItem('balagh-theme')) {
          localStorage.setItem('balagh-theme', p.data.preferred_theme)
          window.dispatchEvent(new Event('balagh-theme'))
        }
      }
    } else { setProfile(null); setRole('citizen') }
    setLoading(false)
  }
  useEffect(() => {
    void refresh()
    const { data } = supabase?.auth.onAuthStateChange(() => { setTimeout(() => void refresh(), 0) }) || { data: null }
    return () => data?.subscription.unsubscribe()
  }, [])
  return <AuthContext.Provider value={{ user, profile, role, loading, refresh }}>{children}</AuthContext.Provider>
}
