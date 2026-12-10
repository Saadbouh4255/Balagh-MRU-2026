import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { LockKeyhole, Mail, MapPinned, UserRound } from 'lucide-react'
import { useAuth } from '../app/Auth'
import { configured, db } from '../lib/supabase'
import { Configuration } from './Home'

export const registerSchema = z.object({full_name:z.string().trim().min(2).max(100),email:z.email(),password:z.string().min(8).max(72),confirmPassword:z.string(),neighborhood:z.string().max(120).optional(),terms:z.literal(true)}).refine(v=>v.password===v.confirmPassword,{path:['confirmPassword']})
const loginSchema = z.object({email:z.email(),password:z.string().min(1)})
type Register = z.infer<typeof registerSchema>
type Login = z.infer<typeof loginSchema>
export default function AuthPages({ mode }: { mode:'login'|'register'|'forgot-password'|'reset-password' }) {
  const { t,i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error,setError] = useState('')
  const [success,setSuccess] = useState('')
  const [busy,setBusy] = useState(false)
  const {register:field,handleSubmit,formState:{errors}} = useForm<Register>({resolver:zodResolver(registerSchema)})
  const loginForm = useForm<Login>({resolver:zodResolver(loginSchema)})
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  if (user && (mode==='login'||mode==='register')) return <Navigate to="/profile" replace/>
  async function registerUser(v:Register) {
    setBusy(true);setError('')
    const { data,error } = await db().auth.signUp({email:v.email,password:v.password,options:{data:{full_name:v.full_name,neighborhood:v.neighborhood||null,preferred_language:i18n.language,preferred_theme:localStorage.getItem('balagh-theme')==='dark'?'dark':'light'},emailRedirectTo:window.location.origin+'/profile'}})
    if(error) setError(t('error'))
    else if(data.session) { navigate('/profile') }
    else setSuccess(t('verifyEmail'))
    setBusy(false)
  }
  async function login(v:Login) { setBusy(true);setError('');const {error}=await db().auth.signInWithPassword(v);if(error)setError(t('error'));else navigate(location.state?.from || '/profile');setBusy(false) }
  async function recovery(e:React.FormEvent) {e.preventDefault();setBusy(true);setError('');const {error}=mode==='forgot-password'?await db().auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/reset-password'}):await db().auth.updateUser({password});if(error)setError(t('error'));else if(mode==='forgot-password')setSuccess(t('resetSent'));else navigate('/profile');setBusy(false)}
  return <div className="auth-page"><div className="auth-visual"><Link to="/" className="brand"><span className="brand-mark"><MapPinned/></span><b>Balagh MRU</b></Link><div className="auth-visual-center"><MapPinned size={85}/><h2>{t('tagline')}</h2><p>{t('heroDescription')}</p></div><small>{t('independent')}</small></div><div className="auth-form-side"><div className="auth-box"><div className="mobile-auth-brand"><MapPinned/> Balagh MRU</div><span className="eyebrow">BALAGH MRU</span><h1>{t(mode==='forgot-password'||mode==='reset-password'?'reset':mode)}</h1><p className="muted">{mode==='register'?t('communityDesc'):t('tagline')}</p>
    {!configured ? <Configuration/> : mode==='register' ? <form onSubmit={handleSubmit(registerUser)} className="form-stack">
      <label className="field">{t('fullName')}<span className="input-icon"><UserRound size={17}/><input {...field('full_name')} autoComplete="name"/></span>{errors.full_name && <small className="field-error">{t('fullName')} *</small>}</label>
      <label className="field">{t('email')}<span className="input-icon"><Mail size={17}/><input type="email" {...field('email')} autoComplete="email"/></span>{errors.email && <small className="field-error">{t('email')} *</small>}</label>
      <label className="field">{t('neighborhood')}<input {...field('neighborhood')}/></label>
      <label className="field">{t('password')}<span className="input-icon"><LockKeyhole size={17}/><input type="password" {...field('password')} autoComplete="new-password"/></span>{errors.password && <small className="field-error">{i18n.language==='ar'?'8 أحرف على الأقل':'8 caractères minimum'}</small>}</label>
      <label className="field">{t('confirmPassword')}<input type="password" {...field('confirmPassword')} autoComplete="new-password"/>{errors.confirmPassword && <small className="field-error">{t('confirmPassword')} *</small>}</label>
      <label className="check-field"><input type="checkbox" {...field('terms')}/>{t('terms')}</label>{errors.terms && <small className="field-error">{t('terms')} *</small>}
      {error && <p className="form-error" role="alert">{error}</p>}{success && <p className="form-success">{success}</p>}<button disabled={busy} className="btn full">{busy?t('saving'):t('register')}</button></form> :
      mode==='login' ? <form onSubmit={loginForm.handleSubmit(login)} className="form-stack">
        <label className="field">{t('email')}<span className="input-icon"><Mail size={17}/><input type="email" {...loginForm.register('email')} autoComplete="email"/></span>{loginForm.formState.errors.email && <small className="field-error">{t('email')} *</small>}</label>
        <label className="field">{t('password')}<span className="input-icon"><LockKeyhole size={17}/><input type="password" {...loginForm.register('password')} autoComplete="current-password"/></span></label><Link className="text-link forgot-link" to="/forgot-password">{t('forgot')}</Link>
        {error && <p className="form-error" role="alert">{error}</p>}<button disabled={busy} className="btn full">{busy?t('loading'):t('login')}</button></form> :
      <form onSubmit={recovery} className="form-stack"><label className="field">{mode==='forgot-password'?t('email'):t('password')}<input required type={mode==='forgot-password'?'email':'password'} minLength={mode==='reset-password'?8:undefined} value={mode==='forgot-password'?email:password} onChange={e=>mode==='forgot-password'?setEmail(e.target.value):setPassword(e.target.value)}/></label>{error && <p className="form-error" role="alert">{error}</p>}{success && <p className="form-success">{success}</p>}<button disabled={busy} className="btn full">{busy?t('loading'):t('reset')}</button></form>}
    <p className="auth-switch">{mode==='login'?<>{t('register')}? <Link to="/register">{t('register')}</Link></>:<Link to="/login">{t('login')}</Link>}</p></div></div></div>
}
