import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { StudentDiscussions } from '../../../lms/src/DoubtDiscussion'

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

describe('LMS doubt discussions', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('discussion-options') ? [] : { count: 0, results: [], next: null, previous: null } } as never))
    vi.mocked(api.post).mockResolvedValue({ data: {
      id:'new-discussion',kind:'community',category:'general',title:'Community discussion',question_title:'Why?',
      question:'I have a community question with sufficient details.',visibility:'public',status:'open',created_at:new Date().toISOString(),
      last_activity:new Date().toISOString(),author_name:'Learner',reply_count:0,helpful_count:0,is_following:false,
      is_bookmarked:false,is_resolved:false,is_pinned:false,answer:'',reply_version:0,can_reply:true,
    } } as never)
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: () => 'request-key' } })
  })

  it('submits a general community question without requiring a course or lesson', async () => {
    render(<MemoryRouter initialEntries={['/lms/discussions']}><StudentDiscussions /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /Start discussion/ }))
    expect(screen.getByRole('heading', { name: 'Start a discussion' })).toBeTruthy()
    expect(screen.queryByLabelText('Enrolled course')).toBeNull()
    expect(screen.queryByLabelText('Lesson (optional)')).toBeNull()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Why does this return None?' } })
    fireEvent.input(screen.getByRole('textbox', { name: 'Details' }), { target: { innerHTML: '<p>I tried returning the value but do not understand this output.</p>' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post discussion' }))
    await waitFor(() => expect(api.post).toHaveBeenCalled())
    const [path, payload] = vi.mocked(api.post).mock.calls.find(([url]) => url === '/learning/discussions/')!
    expect(path).toBe('/learning/discussions/')
    expect((payload as FormData).get('request_key')).toBe('request-key')
    expect((payload as FormData).get('title')).toBe('Why does this return None?')
    expect((payload as FormData).get('question')).toContain('I tried returning the value')
    expect((payload as FormData).get('kind')).toBe('community')
  })

  it('shows official announcements in their tab and marks one as read when opened', async () => {
    const announcement={id:4,title:'Batch timetable update',body:'<p>Class begins at 10 AM.</p>',author:'Educator',author_role:'educator',audience:'batch',batch:{id:2,name:'Python A'},published_at:new Date().toISOString(),expires_at:null,is_pinned:true,is_read:false,attachments:[]}
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('discussion-options') ? [] : url.includes('/announcements/') ? {count:1,results:[announcement],next:null,previous:null} : { count: 0, results: [], next: null, previous: null } } as never))
    render(<MemoryRouter initialEntries={['/lms/discussions']}><StudentDiscussions /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', {name:/Announcements/}))
    const card=await screen.findByRole('button',{name:/Batch timetable update/})
    fireEvent.click(card)
    await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/learning/announcements/4/',{}))
    expect(await screen.findByRole('heading',{name:'Batch timetable update'})).toBeTruthy()
  })

  it('prefills course, module and video lesson when opening a question from the player', async () => {
    const options=[{slug:'python',title:'Python for Engineers',lessons:[],videos:[{id:17,title:'Functions lesson',module_slug:'foundations'}],modules:[{id:3,slug:'foundations',title:'Foundations',lessons:[],videos:[{id:17,title:'Functions lesson',module_slug:'foundations'}]}]}]
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('discussion-options') ? options : { count: 0, results: [], next: null, previous: null } } as never))
    render(<MemoryRouter initialEntries={['/lms/discussions?tab=questions&create=question&course=python&module=foundations&video=17']}><StudentDiscussions /></MemoryRouter>)
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Why is this function returning None?' } })
    fireEvent.input(screen.getByRole('textbox', { name: 'Details' }), { target: { innerHTML: '<p>I need help understanding this behavior in my code.</p>' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post discussion' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/learning/discussions/', expect.any(FormData)))
    const payload=vi.mocked(api.post).mock.calls.find(([url])=>url==='/learning/discussions/')?.[1] as FormData
    expect(payload.get('course_slug')).toBe('python')
    expect(payload.get('module_slug')).toBe('foundations')
    expect(payload.get('video_id')).toBe('17')
  })

  it('loads a deep-linked discussion by id instead of selecting an unrelated feed post', async () => {
    const detail={id:'target-question',kind:'course_doubt',category:'python',title:'Target question',question_title:'Target question',question:'The requested deep linked question has enough detail.',visibility:'public',status:'open',created_at:new Date().toISOString(),last_activity:new Date().toISOString(),author_name:'Learner',reply_count:0,helpful_count:0,is_following:false,is_bookmarked:false,is_resolved:false,is_pinned:false,answer:'',reply_version:0,can_reply:true,replies:[]}
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('discussion-options') ? [] : url.includes('/messages/') ? {count:0,results:[],next:null,previous:null} : url.includes('/doubts/target-question/') ? detail : { count: 0, results: [], next: null, previous: null } } as never))
    render(<MemoryRouter initialEntries={['/lms/discussions?doubt=target-question']}><StudentDiscussions /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Target question' })).toBeTruthy()
    expect(vi.mocked(api.get).mock.calls.some(([url])=>url==='/learning/doubts/target-question/')).toBe(true)
  })

  it('lets a question author remove their discussion from the feed', async () => {
    const detail={id:'removable-question',kind:'community',category:'general',title:'Removable question',question_title:'Removable question',question:'I want to remove this community question.',visibility:'public',status:'open',created_at:new Date().toISOString(),last_activity:new Date().toISOString(),author_name:'Learner',reply_count:0,helpful_count:0,is_following:false,is_bookmarked:false,is_resolved:false,is_pinned:false,answer:'',reply_version:0,can_reply:true,can_delete:true}
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('discussion-options') ? [] : url.includes('/messages/') ? {count:0,results:[],next:null,previous:null} : url.includes('/doubts/removable-question/') ? detail : {count:0,results:[],next:null,previous:null} } as never))
    vi.mocked(api.delete).mockResolvedValue({data:undefined} as never)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemoryRouter initialEntries={['/lms/discussions?doubt=removable-question']}><StudentDiscussions /></MemoryRouter>)
    expect(await screen.findByRole('heading', {name:'Removable question'})).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', {name:'Delete question'}))
    await waitFor(()=>expect(api.delete).toHaveBeenCalledWith('/learning/doubts/removable-question/'))
    expect(screen.queryByRole('heading', {name:'Removable question'})).toBeNull()
  })
})
