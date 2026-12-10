import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ReportCard } from '../components/UI'
import { ToastProvider } from '../components/Toast'
import { ReportContent } from '../pages/ReportDetail'
import * as supabase from '../lib/supabase'
import i18n from '../i18n'
import { matchingSeedIds, reportContent } from '../lib/content'
import translations from '../lib/demo-translations.json'
import type { Report } from '../types'
import { readFileSync } from 'node:fs'

vi.mock('../hooks/useResource',()=>({useResource:()=>({
  loading:false,error:false,data:{reports:[]},reload:vi.fn()
})}))
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllEnvs();vi.unstubAllGlobals()})

const [demoId,seed]=Object.entries(translations.reports)[0]
const base:Report={
  id:demoId,user_id:'author',category_id:'cat',title:seed.title_ar,
  description:translations.topics[seed.topic as keyof typeof translations.topics].seed_description_ar,
  location_name:seed.seed_location_ar,neighborhood:'Ksar',latitude:null,longitude:null,
  status:'new',priority:'normal',primary_image_path:null,created_at:'2026-12-01T00:00:00Z',
  updated_at:'2026-12-01T00:00:00Z',deleted_at:null,demo_batch:'balagh-demo-v1',
  categories:{id:'cat',name_ar:'الطرق',name_fr:'Routes',description_ar:'',description_fr:'',icon:'Construction',is_active:true},
  votes:[{count:2}],comments:[{count:0}]
}
describe('database-backed bilingual content',()=>{
  it('switches curated seed titles and categories without modifying the source record',async()=>{
    await act(()=>i18n.changeLanguage('ar'))
    const {rerender}=render(<MemoryRouter><ReportCard report={base}/></MemoryRouter>)
    expect(screen.getByText(seed.title_ar)).toBeTruthy()
    expect(screen.getByText('الطرق')).toBeTruthy()
    await act(()=>i18n.changeLanguage('fr'))
    rerender(<MemoryRouter><ReportCard report={base}/></MemoryRouter>)
    expect(screen.getByText(seed.title_fr)).toBeTruthy()
    expect(screen.getByText('Routes')).toBeTruthy()
    expect(base.title).toBe(seed.title_ar)
    expect(matchingSeedIds(seed.title_fr)).toContain(base.id)
    await act(()=>i18n.changeLanguage('ar'))
  })
  it('leaves citizen-authored text unchanged in both directions',()=>{
    const citizen={...base,id:'not-a-seed-id',demo_batch:null,title:'بلاغ من مواطن'}
    expect(reportContent(citizen,'fr').title).toBe(citizen.title)
    expect(reportContent(citizen,'fr').original).toBe(true)
    expect(reportContent({...base,description:base.description+' Added by a person'},'fr').original).toBe(true)
  })
  it('does not hide production demo disclosures even with the preview flag',async()=>{
    vi.stubEnv('DEV',false)
    vi.stubEnv('VITE_PRIVATE_PREVIEW_HIDE_DEMO_NOTICES','true')
    vi.resetModules()
    const {discloseDemo,hideDemoNotices}=await import('../lib/preview')
    expect(hideDemoNotices).toBe(false)
    expect(discloseDemo('balagh-demo-v1')).toBe(true)
  })
  it('allows explicit local development suppression but not a public hostname',async()=>{
    vi.stubEnv('DEV',true)
    vi.stubEnv('VITE_PRIVATE_PREVIEW_HIDE_DEMO_NOTICES','true')
    vi.stubGlobal('window',{location:{hostname:'localhost'}})
    vi.resetModules()
    expect((await import('../lib/preview')).hideDemoNotices).toBe(true)
    vi.stubGlobal('window',{location:{hostname:'public.example'}})
    vi.resetModules()
    expect((await import('../lib/preview')).discloseDemo('balagh-demo-v1')).toBe(true)
  })
})

function deferred() {
  let resolve!:(value:{error:null})=>void
  let reject!:(reason:Error)=>void
  const promise = new Promise<{error:null}>((yes,no)=>{resolve=yes;reject=no})
  return {promise,resolve,reject}
}
const detail={
  report:base,comments:[],history:[],images:[],vote:null,follow:null
}
describe('optimistic report interactions',()=>{
  it('updates vote and follow without navigation, spinner replacement or scroll change',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    const voteRequest=deferred(),followRequest=deferred()
    const insertVote=vi.fn(()=>voteRequest.promise),insertFollow=vi.fn(()=>followRequest.promise)
    const from=vi.fn((table:string)=>table==='votes'?{insert:insertVote}:{insert:insertFollow})
    vi.spyOn(supabase,'db').mockReturnValue({from} as unknown as ReturnType<typeof supabase.db>)
    const scroll=vi.spyOn(window,'scrollTo').mockImplementation(()=>{})
    Object.defineProperty(window,'scrollY',{configurable:true,value:487})
    render(<MemoryRouter><ToastProvider><ReportContent initial={detail} userId="current-user"/></ToastProvider></MemoryRouter>)
    const vote=screen.getByRole('button',{name:/Soutenir/})
    fireEvent.click(vote)
    expect(vote.getAttribute('aria-pressed')).toBe('true')
    expect(vote.textContent).toContain('3')
    expect(vote.hasAttribute('disabled')).toBe(true)
    expect(screen.getByText(seed.title_fr)).toBeTruthy()
    expect(window.scrollY).toBe(487)
    expect(scroll).not.toHaveBeenCalled()
    await act(async()=>voteRequest.resolve({error:null}))
    await waitFor(()=>expect(vote.hasAttribute('disabled')).toBe(false))
    const follow=screen.getByRole('button',{name:/Suivre/})
    fireEvent.click(follow)
    expect(follow.getAttribute('aria-pressed')).toBe('true')
    await act(async()=>followRequest.reject(new Error('network')))
    await waitFor(()=>expect(follow.getAttribute('aria-pressed')).toBe('false'))
    expect(screen.getByText('Modification impossible')).toBeTruthy()
    expect(scroll).not.toHaveBeenCalled()
    await act(()=>i18n.changeLanguage('ar'))
  })
})

const commentItems=(count:number)=>Array.from({length:count},(_,index)=>({
  id:`comment-${index}`,content:`Commentary ${index+1}`,user_id:'author',
  created_at:new Date(Date.UTC(2026,11,9,0,0,count-index)).toISOString()
}))
function renderComments(count:number,userId:string|null=null){
  const initial={...detail,report:{...base,comments:[{count}]},comments:commentItems(count)}
  return render(<MemoryRouter><ToastProvider><ReportContent initial={initial} userId={userId}/></ToastProvider></MemoryRouter>)
}

describe('report comment visibility',()=>{
  it.each(['ar','fr'] as const)('shows at most five comments, expands and collapses in %s',async language=>{
    await act(()=>i18n.changeLanguage(language))
    renderComments(6)
    const list=screen.getByRole('heading',{name:language==='ar'?/التعليقات/:/Commentaires/}).parentElement!
    expect(list.querySelectorAll('.comment-item')).toHaveLength(5)
    expect(screen.queryByText('Commentary 6')).toBeNull()
    const expand=screen.getByRole('button',{name:i18n.t('moreComments')})
    expect(expand.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(expand)
    expect(list.querySelectorAll('.comment-item')).toHaveLength(6)
    expect(screen.getByText('Commentary 6')).toBeTruthy()
    const collapse=screen.getByRole('button',{name:i18n.t('fewerComments')})
    expect(collapse.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(collapse)
    expect(list.querySelectorAll('.comment-item')).toHaveLength(5)
    expect(screen.queryByText('Commentary 6')).toBeNull()
    await act(()=>i18n.changeLanguage('ar'))
  })
  it.each([0,4,5])('does not show an expand button with %s comments',count=>{
    renderComments(count)
    expect(document.querySelectorAll('.comment-item')).toHaveLength(count)
    expect(screen.queryByRole('button',{name:i18n.t('moreComments')})).toBeNull()
  })
  it('preserves 20-comment pagination and does not refetch when collapsing and reopening',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    let complete!:(result:{data:ReturnType<typeof commentItems>;error:null})=>void
    const request=new Promise<{data:ReturnType<typeof commentItems>;error:null}>(resolve=>{complete=resolve})
    const range=vi.fn(()=>request)
    const from=vi.fn(()=>({
      select:()=>({eq:()=>({is:()=>({order:()=>({range})})})})
    }))
    vi.spyOn(supabase,'db').mockReturnValue({from} as unknown as ReturnType<typeof supabase.db>)
    renderComments(20)
    expect(document.querySelectorAll('.comment-item')).toHaveLength(5)
    expect(from).not.toHaveBeenCalled()
    expect(screen.queryByRole('button',{name:i18n.t('loadOlderComments')})).toBeNull()
    fireEvent.click(screen.getByRole('button',{name:i18n.t('moreComments')}))
    expect(document.querySelectorAll('.comment-item')).toHaveLength(20)
    fireEvent.click(screen.getByRole('button',{name:i18n.t('loadOlderComments')}))
    expect(range).toHaveBeenCalledWith(20,39)
    expect(document.querySelector('button.more-comments:disabled')).toBeTruthy()
    await act(async()=>complete({data:commentItems(21).slice(20),error:null}))
    expect(document.querySelectorAll('.comment-item')).toHaveLength(21)
    expect(screen.queryByRole('button',{name:i18n.t('loadOlderComments')})).toBeNull()
    fireEvent.click(screen.getByRole('button',{name:i18n.t('fewerComments')}))
    expect(document.querySelectorAll('.comment-item')).toHaveLength(5)
    fireEvent.click(screen.getByRole('button',{name:i18n.t('moreComments')}))
    expect(document.querySelectorAll('.comment-item')).toHaveLength(21)
    expect(from).toHaveBeenCalledOnce()
    await act(()=>i18n.changeLanguage('ar'))
  })
})

describe('author-only comment removal',()=>{
  it('soft-deletes through an authenticated owner-checking RPC and keeps pagination aligned',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    let finish!:(result:{data:boolean;error:null})=>void
    const request=new Promise<{data:boolean;error:null}>(resolve=>{finish=resolve})
    const rpc=vi.fn(()=>request)
    const range=vi.fn().mockResolvedValue({data:[],error:null})
    const from=vi.fn(()=>({select:()=>({eq:()=>({is:()=>({order:()=>({range})})})})}))
    vi.spyOn(supabase,'db').mockReturnValue({rpc,from} as unknown as ReturnType<typeof supabase.db>)
    renderComments(20,'author')
    fireEvent.click(screen.getByRole('button',{name:i18n.t('moreComments')}))
    fireEvent.click(screen.getAllByRole('button',{name:i18n.t('delete')})[0])
    expect(document.querySelectorAll('.comment-item')).toHaveLength(19)
    expect(rpc).toHaveBeenCalledWith('delete_own_comment',{p_id:'comment-0'})
    expect(from).not.toHaveBeenCalled()
    await act(async()=>finish({data:true,error:null}))
    fireEvent.click(screen.getByRole('button',{name:i18n.t('loadOlderComments')}))
    await waitFor(()=>expect(range).toHaveBeenCalledWith(19,38))
    await act(()=>i18n.changeLanguage('ar'))
  })
  it('restores the comment on a rejected or unavailable delete RPC',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    const rpc=vi.fn().mockResolvedValue({data:false,error:null})
    vi.spyOn(supabase,'db').mockReturnValue({rpc} as unknown as ReturnType<typeof supabase.db>)
    renderComments(1,'author')
    fireEvent.click(screen.getByRole('button',{name:i18n.t('delete')}))
    await waitFor(()=>expect(screen.getByText('Commentary 1')).toBeTruthy())
    expect(document.querySelectorAll('.comment-item')).toHaveLength(1)
    expect(screen.getByText(i18n.t('failedToast'))).toBeTruthy()
    await act(()=>i18n.changeLanguage('ar'))
  })
  it('keeps the definer function scoped to the current author and authenticated role',()=>{
    const migration=readFileSync('../backend/supabase/migrations/202612090004_delete_own_comment.sql','utf8')
    expect(migration).toMatch(/user_id\s*=\s*\(select auth\.uid\(\)\)/)
    expect(migration).toMatch(/and deleted_at is null/)
    expect(migration).toMatch(/revoke all on function public\.delete_own_comment\(uuid\) from public/)
    expect(migration).toMatch(/grant execute on function public\.delete_own_comment\(uuid\) to authenticated/)
    expect(migration).not.toMatch(/(?:drop policy|disable row level security|delete from public\.comments)/i)
  })
})
