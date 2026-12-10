import { readFileSync } from 'node:fs'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '../pages/Admin'
import { Guard } from '../app/Guard'
import { useAuth } from '../app/Auth'
import i18n from '../i18n'

vi.mock('../app/Auth',()=>({useAuth:vi.fn()}))
const mockAuth=vi.mocked(useAuth)
const account=(role:string)=>({
  user:{id:'test'} as ReturnType<typeof useAuth>['user'],
  profile:null,role,loading:false,refresh:async()=>{}
})
afterEach(()=>{cleanup();vi.clearAllMocks()})

describe('admin access without privileged credentials',()=>{
  it('does not render admin routes for citizens',()=>{
    mockAuth.mockReturnValue(account('citizen'))
    render(<MemoryRouter initialEntries={['/admin/reports']}><Routes>
      <Route path="/admin/*" element={<Guard admin><div>private</div></Guard>}/>
      <Route path="/" element={<div>public</div>}/>
    </Routes></MemoryRouter>)
    expect(screen.getByText('public')).toBeTruthy()
    expect(screen.queryByText('private')).toBeNull()
  })
  it('shows moderators only permitted navigation and keeps strict routes restricted',async()=>{
    await act(()=>i18n.changeLanguage('fr'))
    mockAuth.mockReturnValue(account('moderator'))
    const {container}=render(<MemoryRouter initialEntries={['/admin']}><Routes>
      <Route path="/admin" element={<Guard admin><AdminLayout/></Guard>}>
        <Route index element={<div>moderation dashboard</div>}/>
        <Route path="categories" element={<Guard admin strict><div>private categories</div></Guard>}/>
      </Route>
      <Route path="/" element={<div>public</div>}/>
    </Routes></MemoryRouter>)
    expect(screen.getByText('moderation dashboard')).toBeTruthy()
    expect(container.querySelector('a[href="/admin/reports"]')).toBeTruthy()
    expect(container.querySelector('a[href="/admin/categories"]')).toBeNull()
    expect(container.querySelector('a[href="/admin/settings"]')).toBeNull()
    cleanup()
    render(<MemoryRouter initialEntries={['/admin/categories']}><Routes>
      <Route path="/admin/categories" element={<Guard admin strict><div>private categories</div></Guard>}/>
      <Route path="/" element={<div>public</div>}/>
    </Routes></MemoryRouter>)
    expect(screen.getByText('public')).toBeTruthy()
    await act(()=>i18n.changeLanguage('ar'))
  })
  it('checks authorization in the existing SQL functions and RLS, not only the route guard',()=>{
    const sql=readFileSync('../backend/supabase/migrations/202612090001_initial.sql','utf8')
    expect(sql).toMatch(/create function public\.has_role[\s\S]*?auth\.uid\(\)/i)
    expect(sql).toMatch(/create function public\.moderate_report[\s\S]*?has_role\('moderator'\)/i)
    for(const table of ['categories','platform_settings','user_roles'])
      expect(sql).toMatch(new RegExp(`on public\\.${table} for update using \\(public\\.has_role\\('admin'\\)\\)`))
    expect(sql).toMatch(/create policy "Moderators read audit"[\s\S]*?has_role\('moderator'\)/i)
  })
})
