import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './Auth'
import { Spinner } from '../components/UI'
export function Guard({children,admin=false,strict=false}:{children:ReactNode;admin?:boolean;strict?:boolean}) {
  const {user,role,loading}=useAuth()
  const location=useLocation()
  if(loading)return <Spinner/>
  if(!user)return <Navigate to="/login" state={{from:location.pathname}} replace/>
  if(admin&&role!=='admin'&&(strict||role!=='moderator'))return <Navigate to="/" replace/>
  return <>{children}</>
}
