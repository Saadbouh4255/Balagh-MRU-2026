import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LayoutDashboard, LogOut, MapPinned, Menu, Moon, Plus, Sun, UserRound, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../app/Auth'
import { db, supabase } from '../lib/supabase'
import { publicImage } from '../lib/supabase'
import { number } from '../lib/data'
import { Spinner } from './UI'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState(localStorage.getItem('balagh-theme') === 'dark' ? 'dark' : 'light')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('balagh-theme', theme) }, [theme])
  useEffect(() => {
    const listener = () => setTheme(localStorage.getItem('balagh-theme') === 'dark' ? 'dark' : 'light')
    window.addEventListener('balagh-theme', listener)
    return () => window.removeEventListener('balagh-theme', listener)
  }, [])
  return <ThemeContext.Provider value={{ theme, toggle: () => setTheme(t => t === 'dark' ? 'light' : 'dark') }}>{children}</ThemeContext.Provider>
}
import { createContext, useContext } from 'react'
const ThemeContext = createContext({ theme: 'light', toggle: () => {} })
const useTheme = () => useContext(ThemeContext)

export function Layout() {
  const { t, i18n } = useTranslation()
  const { user, profile, role } = useAuth()
  const { theme, toggle } = useTheme()
  const [menu, setMenu] = useState(false)
  const [account, setAccount] = useState(false)
  const [unread, setUnread] = useState(0)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => { setMenu(false); setAccount(false); window.scrollTo(0,0) }, [location.pathname])
  useEffect(() => {
    if (!user || !supabase) { setUnread(0); return }
    const client = supabase
    const load = async () => { const { count } = await client.from('notifications').select('id', { count:'exact', head:true }).eq('user_id',user.id).eq('is_read',false); setUnread(count || 0) }
    void load()
    const channel = client.channel(`bell-${user.id}`).on('postgres_changes', { event:'*',schema:'public',table:'notifications',filter:`user_id=eq.${user.id}` }, () => void load()).subscribe()
    return () => { void client.removeChannel(channel) }
  }, [user])
  function language() { const next = i18n.language === 'ar' ? 'fr' : 'ar'; void i18n.changeLanguage(next); localStorage.setItem('balagh-language', next); if (user) void db().from('profiles').update({ preferred_language: next }).eq('id',user.id) }
  async function logout() { await db().auth.signOut(); navigate('/') }
  const links = [['/', 'home'], ['/reports','reports'], ['/map','map'], ['/statistics','statistics'], ['/about','about'], ['/contact','contact']] as const
  return <div className="site-shell">
    <header className="site-header"><div className="container header-inner">
       <Link to="/" className="brand"><span className="brand-mark"><MapPinned size={26}/></span><span><b>Balagh MRU</b><small>{t('tagline')}</small></span></Link>
       <nav className={`main-nav ${menu ? 'open' : ''}`} aria-label={t('mainNavigation')}>
        {links.map(([path,key]) => <NavLink key={path} to={path} end={path === '/'}>{t(key)}</NavLink>)}
        {user && <NavLink to="/report/new" className="nav-mobile-cta">{t('reportIssue')}</NavLink>}
        {!user && <><NavLink to="/login" className="nav-mobile-cta">{t('login')}</NavLink><NavLink to="/register" className="nav-mobile-cta">{t('register')}</NavLink></>}
      </nav>
      <div className="header-actions">
        <button className="icon-btn language" onClick={language} aria-label={i18n.language === 'ar' ? 'Français' : 'العربية'}>{i18n.language === 'ar' ? 'FR' : 'AR'}</button>
         <button type="button" className="icon-btn" onClick={()=>{toggle();if(user) void db().from('profiles').update({preferred_theme:theme==='dark'?'light':'dark'}).eq('id',user.id)}} aria-label={t(theme === 'dark' ? 'lightMode' : 'darkMode')}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
        {user ? <>
          <Link className="icon-btn bell" to="/notifications" aria-label={t('notifications')}><Bell size={20}/>{unread > 0 && <em>{number(unread,i18n.language)}</em>}</Link>
           <div className="account-wrap"><button type="button" className="account-trigger" aria-label={t('account')} onClick={() => setAccount(!account)} aria-expanded={account}>{profile?.avatar_path ? <img src={publicImage(profile.avatar_path,'avatars')} alt="" /> : <UserRound size={19}/>}<ChevronDown size={14}/></button>
            {account && <div className="account-menu"><Link to="/profile">{t('profile')}</Link><Link to="/profile/reports">{t('myReports')}</Link><Link to="/profile/saved">{t('saved')}</Link>{(role === 'admin' || role === 'moderator') && <Link to="/admin"><LayoutDashboard size={16}/>{t('admin')}</Link>}<button onClick={() => void logout()}><LogOut size={16}/>{t('logout')}</button></div>}
          </div>
        </> : <><Link className="header-login" to="/login">{t('login')}</Link><Link className="btn small" to="/register">{t('register')}</Link></>}
         <button type="button" className="icon-btn menu-toggle" aria-label={t('mainNavigation')} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      </div>
    </div></header>
    <main><Suspense fallback={<div className="page container"><Spinner/></div>}><Outlet/></Suspense></main>
     <footer className="footer"><div className="container footer-grid"><div><Link to="/" className="brand"><span className="brand-mark"><MapPinned/></span><b>Balagh MRU</b></Link><p>{t('footer')}</p><small>{t('independent')}</small></div><div><strong>{t('explore')}</strong><Link to="/reports">{t('reports')}</Link><Link to="/map">{t('map')}</Link><Link to="/statistics">{t('statistics')}</Link><Link to="/report/new">{t('reportIssue')}</Link></div><div><strong>{t('about')}</strong><Link to="/about">{t('about')}</Link><Link to="/faq">{t('faq')}</Link><Link to="/contact">{t('contact')}</Link></div><div><strong>{t('locationCountry')}</strong><p>Balagh MRU © {new Date().getFullYear()}</p></div></div></footer>
    <Link to="/report/new" className="floating-report" aria-label={t('reportIssue')}><Plus size={24}/></Link>
  </div>
}
