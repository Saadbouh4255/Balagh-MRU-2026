import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Report } from '../types'

const MapView = lazy(() => import('./MapView').then(module => ({default:module.MapView})))
export function LazyMap({reports, picked, onPick, height='490px', defer=false}: {
  reports?: Report[]; picked?: [number,number] | null; onPick?: (lat:number,lng:number)=>void;
  height?: string; defer?: boolean
}) {
  const {t} = useTranslation()
  const [open,setOpen] = useState(!defer)
  if (!open) return <button type="button" className="map-placeholder" style={{height}}
    aria-label={t('openMap')} onClick={()=>setOpen(true)}>{t('openMap')}</button>
  return <Suspense fallback={<div className="map-placeholder" style={{height}} role="status">{t('loadingMap')}</div>}>
    <MapView reports={reports} picked={picked} onPick={onPick} height={height}/>
  </Suspense>
}
