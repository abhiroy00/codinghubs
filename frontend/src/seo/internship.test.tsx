import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Internship } from '../internship/Internship'

const openEnrollment = vi.hoisted(() => vi.fn())
vi.mock('../content-pages/shared', () => ({ PageFrame: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('../lib/register-popup', () => ({ useRegisterPopup: () => ({ openEnrollment }) }))
vi.mock('../seo/useSeo', () => ({ useSeo: () => undefined }))

beforeEach(() => {
  openEnrollment.mockClear()
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  Element.prototype.scrollIntoView = vi.fn()
})
const showPage = () => render(<MemoryRouter><Internship /></MemoryRouter>)

describe('internship program planning', () => {
  it('filters programs by area and recovers from an empty search', async () => {
    const user = userEvent.setup()
    showPage()
    await user.click(screen.getByRole('button', { name: 'Data & AI' }))
    expect(screen.getByRole('button', { name: 'Explore AI & Generative AI' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Explore Java Full Stack' })).toBeNull()
    await user.type(screen.getByRole('searchbox', { name: 'Find a technology' }), 'unmatched-topic')
    expect(screen.getByText('No matching programs.')).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(screen.getByRole('button', { name: 'Explore Java Full Stack' })).toBeDefined()
  })

  it('keeps track selection, duration, WhatsApp and the enquiry form in sync', async () => {
    const user = userEvent.setup()
    showPage()
    await user.click(screen.getByRole('button', { name: 'Explore AI & Generative AI' }))
    const preview = within(screen.getByRole('complementary', { name: 'Program details' }))
    expect(preview.getByRole('heading', { name: 'AI & Generative AI' })).toBeDefined()
    await user.click(preview.getByRole('button', { name: /Use this track/ }))
    expect((screen.getByLabelText('Preferred program') as HTMLSelectElement).value).toBe('generative-ai')
    await user.click(screen.getByRole('button', { name: '6 months' }))
    const summary = screen.getByLabelText('Training enquiry summary')
    expect(summary.textContent).toContain('AI & Generative AI')
    expect(summary.textContent).toContain('6-month preference')
    const whatsapp = screen.getByRole('link', { name: /WhatsApp enquiry/ })
    expect(decodeURIComponent(whatsapp.getAttribute('href')!)).toContain('AI & Generative AI for 6 months')
    await user.click(within(screen.getByRole('region', { name: /Let’s talk about/ })).getByRole('button', { name: /Apply for training/ }))
    expect(openEnrollment).toHaveBeenCalledWith('Industrial training: AI & Generative AI — 6 months')
  })

  it('supports keyboard navigation through the training stages', async () => {
    const user = userEvent.setup()
    showPage()
    const tabs = within(screen.getByRole('tablist', { name: 'Training stages' })).getAllByRole('tab')
    tabs[0].focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(tabs[1])
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toContain('Practise with intention')
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(tabs[3])
  })
})
