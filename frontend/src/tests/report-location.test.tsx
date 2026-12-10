import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../i18n'
import NewReport, { reportSchema } from '../pages/NewReport'
import { coordinateLabel, mappedReports, validCoordinates } from '../lib/map'
import type { Report } from '../types'
import { db } from '../lib/supabase'

vi.mock('../app/Auth',()=>({useAuth:()=>({user:{id:'test-user'}})}))
vi.mock('../lib/supabase',async()=>({
  ...await vi.importActual<typeof import('../lib/supabase')>('../lib/supabase'),
  configured:true,db:vi.fn()
}))
vi.mock('../hooks/useResource',()=>({useResource:()=>({
  data:[{id:'a10adcca-b230-498a-a964-350237cb5853',name_ar:'الطرق',name_fr:'Routes'}],
  loading:false,error:false,reload:vi.fn()
})}))
vi.mock('../components/LazyMap',()=>({LazyMap:({picked,onPick}:{
  picked:[number,number]|null;onPick:(lat:number,lng:number)=>void
})=><div><button type="button" onClick={()=>onPick(18.073512,-15.958234)}>Select first map point</button>
  <button type="button" onClick={()=>onPick(20.907812,-17.052631)}>Select second map point</button>
  <button type="button" onClick={()=>onPick(91,-15)}>Select invalid map point</button>
  <span data-testid="selected-marker">{picked?coordinateLabel(...picked):'none'}</span></div>}))

afterEach(()=>{cleanup();vi.clearAllMocks()})
describe('map coordinates and report draft',()=>{
  it('rejects missing, nonfinite and out-of-range coordinates while retaining valid mapped reports',()=>{
    expect(validCoordinates(18.0735,-15.9582)).toBe(true)
    expect(validCoordinates(91,-15)).toBe(false)
    expect(validCoordinates(Number.NaN,0)).toBe(false)
    const sample={id:'1',latitude:18.0735,longitude:-15.9582} as Report
    const missing={...sample,id:'2',latitude:null,longitude:null}
    const invalid={...sample,id:'3',latitude:18,longitude:181}
    expect(mappedReports([sample,missing,invalid])).toEqual([sample])
    expect(reportSchema.safeParse({
      title:'Damaged road',category_id:'a10adcca-b230-498a-a964-350237cb5853',
      description:'There is a damaged road near this area.',
      location_name:coordinateLabel(18.073512,-15.958234),
      latitude:18.073512,longitude:-15.958234,confirm:true
    }).success).toBe(true)
  })
  it.each(['ar','fr'] as const)('keeps map marker, visible field, hidden values and locale synchronized in %s',async lang=>{
    await act(()=>i18n.changeLanguage(lang))
    const {container}=render(<MemoryRouter><NewReport/></MemoryRouter>)
    const location=container.querySelector<HTMLInputElement>('input[name="location_name"]')!
    const latitude=container.querySelector<HTMLInputElement>('input[name="latitude"]')!
    const longitude=container.querySelector<HTMLInputElement>('input[name="longitude"]')!
    expect(location.readOnly).toBe(true)
    fireEvent.click(screen.getByRole('button',{name:'Select first map point'}))
    expect(location.value).toBe('18.07351, -15.95823')
    expect(screen.getByTestId('selected-marker').textContent).toBe(location.value)
    expect(Number(latitude.value)).toBe(18.073512)
    expect(Number(longitude.value)).toBe(-15.958234)
    fireEvent.click(screen.getByRole('button',{name:'Select second map point'}))
    expect(location.value).toBe('20.90781, -17.05263')
    expect(screen.getByTestId('selected-marker').textContent).toBe(location.value)
    fireEvent.click(screen.getByRole('button',{name:'Select invalid map point'}))
    expect(location.value).toBe('20.90781, -17.05263')
    expect(Number(latitude.value)).toBe(20.907812)
    expect(screen.getByRole('alert').textContent).toMatch(lang==='ar'?/غير صالحة/:/invalides/)
    await act(()=>i18n.changeLanguage(lang==='ar'?'fr':'ar'))
    expect(location.value).toBe('20.90781, -17.05263')
    expect(screen.getByTestId('selected-marker').textContent).toBe(location.value)
    expect(db).not.toHaveBeenCalled()
  })
  it('blocks an unlocated draft and passes the selected full-precision coordinates to a mocked submission',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    const rpc=vi.fn().mockResolvedValue({data:'report-id',error:null})
    vi.mocked(db).mockReturnValue({rpc} as unknown as ReturnType<typeof db>)
    const {container}=render(<MemoryRouter><NewReport/></MemoryRouter>)
    fireEvent.change(container.querySelector<HTMLInputElement>('input[name="title"]')!,{
      target:{value:'Large road hazard near bridge'}
    })
    fireEvent.change(container.querySelector<HTMLTextAreaElement>('textarea[name="description"]')!,{
      target:{value:'A dangerous road hazard close to the bridge entrance.'}
    })
    fireEvent.change(container.querySelector<HTMLSelectElement>('select[name="category_id"]')!,{
      target:{value:'a10adcca-b230-498a-a964-350237cb5853'}
    })
    fireEvent.click(container.querySelector<HTMLInputElement>('input[name="confirm"]')!)
    const form=container.querySelector('form')!
    fireEvent.submit(form)
    await waitFor(()=>expect(screen.getAllByRole('alert').length).toBeGreaterThan(0))
    expect(rpc).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Select first map point'}))
    fireEvent.submit(form)
    await waitFor(()=>expect(rpc).toHaveBeenCalledOnce())
    expect(rpc).toHaveBeenCalledWith('create_report',expect.objectContaining({
      p_location:'18.07351, -15.95823',
      p_lat:18.073512,p_lng:-15.958234
    }))
    await act(()=>i18n.changeLanguage('ar'))
  })
})
