import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { reportSchema } from '../pages/NewReport'
import { registerSchema } from '../pages/AuthPages'
import { StatusBadge } from '../components/UI'
import { Guard } from '../app/Guard'
import i18n from '../i18n'
import { useAuth } from '../app/Auth'
import { toggleVote } from '../lib/interactions'
import * as supabaseModule from '../lib/supabase'

vi.mock('../app/Auth',()=>({useAuth:vi.fn()}))
const mockAuth=vi.mocked(useAuth)
const valid={title:'A broken road',category_id:'a10adcca-b230-498a-a964-350237cb5853',description:'Large pothole near the main road junction',location_name:'Tevragh Zeina',latitude:18.1,longitude:-15.9,confirm:true as const}
describe('validation',()=>{
  it('requires valid coordinates, category, consent, and description',()=>{
    expect(reportSchema.safeParse(valid).success).toBe(true)
    expect(reportSchema.safeParse({...valid,latitude:91}).success).toBe(false)
    expect(reportSchema.safeParse({...valid,description:'short'}).success).toBe(false)
    expect(reportSchema.safeParse({...valid,confirm:false}).success).toBe(false)
  })
  it('rejects weak and mismatched registration passwords',()=>{
    const data={full_name:'Amadou',email:'amadou@example.com',password:'mypassword',confirmPassword:'mypassword',terms:true}
    expect(registerSchema.safeParse(data).success).toBe(true)
    expect(registerSchema.safeParse({...data,password:'123'}).success).toBe(false)
    expect(registerSchema.safeParse({...data,confirmPassword:'another'}).success).toBe(false)
  })
})
describe('translation and access',()=>{
  it('displays translated report statuses',async()=>{
    await i18n.changeLanguage('fr')
    render(<StatusBadge status="in_progress"/>)
    expect(screen.getByText('En cours')).toBeTruthy()
    await i18n.changeLanguage('ar')
    expect(i18n.dir()).toBe('rtl')
  })
  it('redirects unauthenticated visitors to login',()=>{
    mockAuth.mockReturnValue({user:null,profile:null,role:'citizen',loading:false,refresh:async()=>{}})
    render(<MemoryRouter initialEntries={['/admin']}><Routes><Route path="/admin" element={<Guard admin><div>secret</div></Guard>}/><Route path="/login" element={<div>login destination</div>}/></Routes></MemoryRouter>)
    expect(screen.getByText('login destination')).toBeTruthy()
  })
  it('blocks a citizen from administration',()=>{
    mockAuth.mockReturnValue({user:{id:'citizen'} as ReturnType<typeof useAuth>['user'],profile:null,role:'citizen',loading:false,refresh:async()=>{}})
    render(<MemoryRouter initialEntries={['/admin']}><Routes><Route path="/admin" element={<Guard admin><div>secret</div></Guard>}/><Route path="/" element={<div>public destination</div>}/></Routes></MemoryRouter>)
    expect(screen.getByText('public destination')).toBeTruthy()
  })
})
describe('voting',()=>{
  it('inserts a self-owned vote and removes an existing vote',async()=>{
    const insert=vi.fn().mockResolvedValue({error:null})
    const finalEq=vi.fn().mockResolvedValue({error:null})
    const eq=vi.fn().mockReturnValue({eq:finalEq})
    const remove=vi.fn().mockReturnValue({eq})
    const from=vi.fn().mockReturnValue({insert,delete:remove})
    const spy=vi.spyOn(supabaseModule,'db').mockReturnValue({from} as unknown as ReturnType<typeof supabaseModule.db>)
    await toggleVote('report-1','user-1')
    expect(insert).toHaveBeenCalledWith({report_id:'report-1',user_id:'user-1'})
    await toggleVote('report-1','user-1','vote-1')
    expect(eq).toHaveBeenCalledWith('id','vote-1')
    expect(finalEq).toHaveBeenCalledWith('user_id','user-1')
    spy.mockRestore()
  })
})
