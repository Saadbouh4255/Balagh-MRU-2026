import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import './i18n'
import './styles.css'
import { AuthProvider } from './app/Auth'
import { Guard } from './app/Guard'
import { ThemeProvider, Layout } from './components/Layout'
import { Spinner } from './components/UI'
import { ToastProvider } from './components/Toast'
import Home from './pages/Home'

const AuthPages = lazy(()=>import('./pages/AuthPages'))
const Information = lazy(()=>import('./pages/Information'))
const Reports = lazy(()=>import('./pages/Reports'))
const MapPage = lazy(()=>import('./pages/MapPage'))
const NewReport = lazy(()=>import('./pages/NewReport'))
const ReportDetail = lazy(()=>import('./pages/ReportDetail'))
const EditReport = lazy(()=>import('./pages/EditReport'))
const Profile = lazy(()=>import('./pages/Profile'))
const Notifications = lazy(()=>import('./pages/Notifications'))
const Statistics = lazy(()=>import('./pages/Statistics'))
const AdminLayout = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminLayout})))
const Dashboard = lazy(()=>import('./pages/Admin').then(m=>({default:m.Dashboard})))
const Analytics = lazy(()=>import('./pages/Admin').then(m=>({default:m.Analytics})))
const AdminReports = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminReports})))
const AdminReportDetail = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminReportDetail})))
const AdminUsers = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminUsers})))
const AdminUserDetail = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminUserDetail})))
const AdminCategories = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminCategories})))
const AdminSettings = lazy(()=>import('./pages/Admin').then(m=>({default:m.AdminSettings})))
const AuditLogs = lazy(()=>import('./pages/Admin').then(m=>({default:m.AuditLogs})))

function DocumentLanguage(){
  const {i18n,t}=useTranslation()
  const location=useLocation()
  useEffect(()=>{document.documentElement.lang=i18n.language;document.documentElement.dir=i18n.language==='ar'?'rtl':'ltr';document.title=`${t('tagline')} | Balagh MRU`},[i18n.language,location.pathname,t])
  return null
}
function App(){
  return <BrowserRouter><AuthProvider><ThemeProvider><ToastProvider><DocumentLanguage/><Suspense fallback={<Spinner/>}><Routes>
    <Route element={<Layout/>}>
      <Route index element={<Home/>}/>
      <Route path="reports" element={<Reports/>}/>
      <Route path="reports/:id" element={<ReportDetail/>}/>
      <Route path="reports/:id/edit" element={<Guard><EditReport/></Guard>}/>
      <Route path="map" element={<MapPage/>}/>
      <Route path="statistics" element={<Statistics/>}/>
      <Route path="report/new" element={<Guard><NewReport/></Guard>}/>
      <Route path="about" element={<Information type="about"/>}/>
      <Route path="contact" element={<Information type="contact"/>}/>
      <Route path="faq" element={<Information type="faq"/>}/>
      <Route path="login" element={<AuthPages mode="login"/>}/>
      <Route path="register" element={<AuthPages mode="register"/>}/>
      <Route path="forgot-password" element={<AuthPages mode="forgot-password"/>}/>
      <Route path="reset-password" element={<AuthPages mode="reset-password"/>}/>
      <Route path="profile" element={<Guard><Profile/></Guard>}/>
      <Route path="profile/reports" element={<Guard><Profile/></Guard>}/>
      <Route path="profile/saved" element={<Guard><Profile/></Guard>}/>
      <Route path="profile/comments" element={<Guard><Profile/></Guard>}/>
      <Route path="profile/settings" element={<Guard><Profile/></Guard>}/>
      <Route path="notifications" element={<Guard><Notifications/></Guard>}/>
       <Route path="*" element={<div className="page container"><h1>404</h1><Link to="/">{'← '}Balagh MRU</Link></div>}/>
    </Route>
    <Route path="admin" element={<Guard admin><AdminLayout/></Guard>}>
      <Route index element={<Dashboard/>}/>
      <Route path="reports" element={<AdminReports/>}/>
      <Route path="reports/:id" element={<AdminReportDetail/>}/>
      <Route path="users" element={<Guard admin strict><AdminUsers/></Guard>}/>
      <Route path="users/:id" element={<Guard admin strict><AdminUserDetail/></Guard>}/>
      <Route path="categories" element={<Guard admin strict><AdminCategories/></Guard>}/>
      <Route path="analytics" element={<Analytics/>}/>
      <Route path="settings" element={<Guard admin strict><AdminSettings/></Guard>}/>
      <Route path="audit-logs" element={<AuditLogs/>}/>
    </Route>
  </Routes></Suspense></ToastProvider></ThemeProvider></AuthProvider></BrowserRouter>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
