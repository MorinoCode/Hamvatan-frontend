import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchStatusMock } = vi.hoisted(() => ({ fetchStatusMock: vi.fn() }))
vi.mock('@/services/adRequestsService', () => ({ fetchAdRequestStatus: fetchStatusMock }))
vi.mock('@/components/AdSlot/AdSlot', () => ({ default: () => null }))
vi.mock('@/hooks/useDocumentTitle', () => ({ useDocumentTitle: vi.fn() }))

import AdRequestStatusPage from '@/pages/AdRequestStatusPage/AdRequestStatusPage'
import { ROUTE_PATTERNS } from '@/config/routes'

const approved = {
  advertiserName: 'تبلیغ‌دهنده',
  title: 'بنر',
  message: '',
  status: 'approved' as const,
  reviewNote: '',
  rejectionReason: '',
  placementLabel: 'صفحه اصلی',
  createdAt: '2026-01-01T00:00:00.000Z',
  reviewedAt: '2026-01-02T00:00:00.000Z',
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={ROUTE_PATTERNS.advertiseStatus} element={<AdRequestStatusPage />} />
        <Route path={ROUTE_PATTERNS.advertiseStatusScrubbed} element={<AdRequestStatusPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  sessionStorage.clear()
  fetchStatusMock.mockResolvedValue(approved)
})
afterEach(() => {
  window.history.replaceState(null, '', '/')
  vi.clearAllMocks()
})

describe('AdRequestStatusPage: پاک‌سازی توکن از URL', () => {
  it('توکن را به sessionStorage می‌برد و آدرس مرورگر را تمیز می‌کند', async () => {
    window.history.pushState(null, '', '/advertise/status/tok-secret')
    renderAt('/advertise/status/tok-secret')

    await screen.findByText('تأییدشده و منتشرشده')
    expect(fetchStatusMock).toHaveBeenCalledWith('tok-secret', expect.anything())
    expect(window.location.pathname).toBe('/advertise/status')
    expect(window.location.href).not.toContain('tok-secret')
    expect(sessionStorage.getItem('ad_request_token')).toBe('tok-secret')
  })

  it('رفرش روی مسیر تمیز، توکن را از sessionStorage می‌خواند', async () => {
    sessionStorage.setItem('ad_request_token', 'tok-saved')
    renderAt('/advertise/status')

    await waitFor(() => expect(fetchStatusMock).toHaveBeenCalledWith('tok-saved', expect.anything()))
    expect(await screen.findByText('تأییدشده و منتشرشده')).toBeInTheDocument()
  })

  it('تأییدشده تاریخ تأیید را نشان می‌دهد', async () => {
    renderAt('/advertise/status/tok-1')
    expect(await screen.findByText(/در .* تأیید شد/)).toBeInTheDocument()
  })

  it('محدودیت نرخ (429) پیام خطای عمومی می‌دهد، نه وضعیت', async () => {
    fetchStatusMock.mockRejectedValue(Object.assign(new Error('rate'), { status: 429 }))
    renderAt('/advertise/status/tok-1')
    expect(await screen.findByRole('alert')).toHaveTextContent(/لینک پیگیری معتبر نیست/)
  })
})
