import { act, cleanup, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { MapView } from '../components/MapView'
import '../i18n'
import type { Report } from '../types'

const controls=vi.hoisted(()=>({
  events:null as null | {click:(event:{latlng:{lat:number;lng:number}})=>void},
  setView:vi.fn(),fitBounds:vi.fn(),getZoom:vi.fn(()=>12)
}))
vi.mock('react-leaflet',()=>({
  MapContainer:({children,...props}:React.PropsWithChildren<Record<string,unknown>>)=>
    <div data-testid="leaflet-map" data-scroll={String(props.scrollWheelZoom)}>{children}</div>,
  Marker:({position,children}:React.PropsWithChildren<{position:[number,number]}>)=>
    <div data-testid="map-marker" data-position={position.join(',')}>{children}</div>,
  Popup:({children}:React.PropsWithChildren)=><div>{children}</div>,
  TileLayer:()=>null,
  useMap:()=>controls,
  useMapEvents:(events:typeof controls.events)=>{controls.events=events}
}))
const report=(id:string,lat:number|null,lng:number|null):Report=>({
  id,user_id:'author',category_id:'category',title:'Damaged road',
  description:'A report about a damaged road.',location_name:'Some location',
  neighborhood:null,latitude:lat,longitude:lng,status:'new',priority:'normal',
  primary_image_path:null,created_at:'2026-12-01T00:00:00Z',updated_at:'2026-12-01T00:00:00Z',
  deleted_at:null,demo_batch:null
})
afterEach(()=>{cleanup();vi.clearAllMocks();controls.events=null})
describe('Leaflet map integration',()=>{
  it('renders only valid stored markers, fits distant points and leaves the map pannable',()=>{
    render(<MemoryRouter><MapView reports={[
      report('nouakchott',18.0735,-15.9582),report('nouadhibou',20.93,-17.03),
      report('missing',null,null),report('invalid',90,200)
    ]}/></MemoryRouter>)
    expect(screen.getAllByTestId('map-marker').map(node=>node.getAttribute('data-position')))
      .toEqual(['18.0735,-15.9582','20.93,-17.03'])
    expect(screen.getByTestId('leaflet-map').getAttribute('data-scroll')).toBe('true')
    expect(controls.fitBounds).toHaveBeenCalled()
    const bounds=controls.fitBounds.mock.calls[0][0]
    expect(bounds.getSouthWest().lat).toBeCloseTo(18.0735)
    expect(bounds.getNorthEast().lat).toBeCloseTo(20.93)
  })
  it('moves the selected marker to each clicked map coordinate without restricting panning',()=>{
    function Picker(){
      const [picked,setPicked]=useState<[number,number]|null>(null)
      return <MapView picked={picked} onPick={(lat,lng)=>setPicked([lat,lng])}/>
    }
    render(<MemoryRouter><Picker/></MemoryRouter>)
    expect(screen.getByTestId('leaflet-map').getAttribute('data-scroll')).toBe('false')
    act(()=>controls.events?.click({latlng:{lat:18.073512,lng:-15.958234}}))
    expect(screen.getByTestId('map-marker').getAttribute('data-position')).toBe('18.073512,-15.958234')
    act(()=>controls.events?.click({latlng:{lat:20.907812,lng:-17.052631}}))
    expect(screen.getByTestId('map-marker').getAttribute('data-position')).toBe('20.907812,-17.052631')
    expect(controls.setView).toHaveBeenCalledWith([20.907812,-17.052631],13)
  })
})
