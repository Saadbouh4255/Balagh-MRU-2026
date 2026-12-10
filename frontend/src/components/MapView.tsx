import { useEffect, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Report, Status } from '../types'
import { publicImage } from '../lib/supabase'
import { cardImage } from '../lib/demo'
import { reportContent } from '../lib/content'
import { discloseDemo } from '../lib/preview'
import { mappedReports } from '../lib/map'
import 'leaflet/dist/leaflet.css'

const center: [number,number] = [18.0735,-15.9582]
const tiles = import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const colors: Record<Status,string> = { new:'#228be6', under_review:'#8460c9', in_progress:'#f59e0b', resolved:'#087f5b', rejected:'#e03131' }
function icon(status: Status) {
  return L.divIcon({ className:'map-marker-wrap', html:`<span class="map-marker" style="background:${colors[status]}"><span></span></span>`, iconSize:[32,42], iconAnchor:[16,40], popupAnchor:[0,-35] })
}
function ClickHandler({ onPick }: { onPick?: (lat: number,lng: number) => void }) {
  useMapEvents({ click: event => onPick?.(event.latlng.lat,event.latlng.lng) })
  return null
}
function Recenter({ position }: { position: [number,number] }) {
  const map = useMap()
  const [lat,lng] = position
  useEffect(() => { map.setView([lat,lng],Math.max(map.getZoom(),13)) }, [map,lat,lng])
  return null
}
function FitReports({ reports }: { reports: Report[] }) {
  const map = useMap()
  const points = mappedReports(reports)
    .map(r => `${r.latitude},${r.longitude}`).join('|')
  useEffect(() => {
    if (!points) return
    const positions = points.split('|').map(point => point.split(',').map(Number) as [number,number])
    if (positions.length === 1) map.setView(positions[0], 12)
    else map.fitBounds(L.latLngBounds(positions), {padding:[42,42], maxZoom:12})
  }, [map, points])
  return null
}
export function MapView({ reports = [], picked, onPick, height = '490px' }: { reports?: Report[]; picked?: [number,number] | null; onPick?: (lat:number,lng:number) => void; height?: string }) {
  const { t, i18n } = useTranslation()
  const [tileError,setTileError] = useState(false)
  return <div className="map-frame" style={{height}}>
    <MapContainer center={picked || center} zoom={12} scrollWheelZoom={!onPick}
      zoomControl keyboard dragging touchZoom doubleClickZoom style={{height:'100%',width:'100%'}}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url={tiles} eventHandlers={{tileerror: () => setTileError(true),tileload:()=>setTileError(false)}}/>
      {picked && <><Recenter position={picked}/><Marker position={picked} icon={icon('new')} /></>}
      {!picked && <FitReports reports={reports}/>}
      {mappedReports(reports).map(r => <Marker key={r.id} position={[r.latitude,r.longitude]} icon={icon(r.status)}>
        <Popup><div className="map-popup" dir={i18n.dir()}>{r.primary_image_path && <img loading="lazy" decoding="async"
          src={cardImage(r.primary_image_path)||publicImage(r.primary_image_path)}
          alt={r.demo_batch?t('illustrativePhoto'):''} />}{discloseDemo(r.demo_batch)&&<small>{t('demoBadge')}</small>}
          <b dir="auto">{reportContent(r,i18n.language).title}</b>
          <small>{reportContent(r,i18n.language).location} · {t(r.status)}</small>
          <Link to={`/reports/${r.id}`}>{t('viewDetails')}</Link></div></Popup>
      </Marker>)}
      <ClickHandler onPick={onPick}/>
    </MapContainer>
    {tileError && <div className="map-tile-warning" role="status">{t('mapUnavailable')}</div>}
  </div>
}
