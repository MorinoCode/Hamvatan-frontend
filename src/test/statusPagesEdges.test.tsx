import { render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ROUTE_PATTERNS } from '@/config/routes'
import { createQueryClient } from '@/lib/queryClient'
import AdRequestStatusPage from '@/pages/AdRequestStatusPage/AdRequestStatusPage'
import ListingStatusPage from '@/pages/ListingStatusPage/ListingStatusPage'
import { ApiError } from '@/services/apiClient'
import type { ListingStatusResponse } from '@/types'

const m = vi.hoisted(() => ({
  fetchAdRequestStatus: vi.fn(),
  fetchListingStatus: vi.fn(),
  updateListing: vi.fn(),
  renewListing: vi.fn(),
  closeListing: vi.fn(),
  rotateListingToken: vi.fn(),
}))

vi.mock('@/services/adRequestsService', () => ({ fetchAdRequestStatus: m.fetchAdRequestStatus }))
vi.mock('@/services/listingsService', () => ({
  fetchListingStatus: m.fetchListingStatus,
  updateListing: m.updateListing,
  renewListing: m.renewListing,
  closeListing: m.closeListing,
  rotateListingToken: m.rotateListingToken,
  uploadClassifiedImage: vi.fn(),
}))
vi.mock('@/components/AdSlot/AdSlot', () => ({ default: () => null }))

const TOKEN = '11111111-1111-1111-1111-111111111111'

const adRequest = {
  advertiserName: 'تبلیغ‌دهنده',
  title: 'بنر من',
  message: '',
  status: 'pending' as const,
  reviewNote: '',
  rejectionReason: '',
  placementLabel: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  reviewedAt: null,
}

function jobStatus(overrides: Partial<ListingStatusResponse> = {}): ListingStatusResponse {
  return {
    kind: 'job',
    title: 'برنامه‌نویس',
    status: 'active',
    createdAt: '2026-11-01T10:00:00.000Z',
    categoryLabel: 'IT',
    cityLabel: 'استکهلم',
    companyName: 'شرکت',
    duplicate: false,
    expiresAt: '2026-12-01T10:00:00.000Z',
    closedAt: null,
    renewedAt: null,
    renewalDays: 30,
    canEdit: true,
    canRenew: true,
    content: {
      title: 'برنامه‌نویس',
      description: 'شرح کامل موقعیت شغلی برای آزمون مدیریت آگهی مهمان',
      categorySlug: 'it',
      citySlug: 'stockholm',
      employmentType: 'full-time',
      companyName: 'شرکت',
      contactEmail: 'job@example.test',
      applyUrl: 'https://example.test/apply',
      salaryMin: 30000,
      salaryMax: 40000,
    },
    ...overrides,
  }
}

function renderAd(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={ROUTE_PATTERNS.advertiseStatus} element={<AdRequestStatusPage />} />
        <Route path={ROUTE_PATTERNS.advertiseStatusScrubbed} element={<AdRequestStatusPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function renderListing(path: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/post-ad/status/:kind/:token" element={<ListingStatusPage />} />
          <Route path="/post-ad/status/:kind" element={<ListingStatusPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** مرورگر قدیمی بدون History.replaceState را برای مدت تست شبیه‌سازی می‌کند. */
function withoutReplaceState() {
  Object.defineProperty(window.history, 'replaceState', { value: undefined, configurable: true, writable: true })
  return () => {
    delete (window.history as unknown as Record<string, unknown>).replaceState
  }
}

beforeEach(() => {
  sessionStorage.clear()
  for (const fn of Object.values(m)) fn.mockReset()
  m.fetchAdRequestStatus.mockImplementation((token: string) =>
    token ? Promise.resolve(adRequest) : Promise.reject(new ApiError('not found', { status: 404 })),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('AdRequestStatusPage edges', () => {
  it('still loads the request with the URL token when History.replaceState is unavailable', async () => {
    window.history.pushState(null, '', `/advertise/status/${TOKEN}`)
    const restore = withoutReplaceState()
    try {
      renderAd(`/advertise/status/${TOKEN}`)
      expect(await screen.findByRole('heading', { name: 'بنر من' })).toBeInTheDocument()
    } finally {
      restore()
    }
    expect(m.fetchAdRequestStatus).toHaveBeenCalledWith(TOKEN, expect.anything())
    expect(sessionStorage.getItem('ad_request_token')).toBe(TOKEN)
    // بدون replaceState آدرس دست نمی‌خورد (و صفحه هم کرش نمی‌کند).
    expect(window.location.pathname).toBe(`/advertise/status/${TOKEN}`)
  })

  it('with no token in the URL or storage shows the not-found message', async () => {
    renderAd('/advertise/status')
    expect(await screen.findByRole('alert')).toHaveTextContent('این درخواست پیدا نشد یا لینک پیگیری معتبر نیست.')
    expect(screen.getByRole('link', { name: 'ثبت درخواست جدید' })).toBeInTheDocument()
  })

  it('treats unreadable sessionStorage (privacy mode) as having no saved token', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    renderAd('/advertise/status')
    expect(await screen.findByRole('alert')).toHaveTextContent('این درخواست پیدا نشد')
  })
})

describe('ListingStatusPage edges', () => {
  it('still loads the listing with the URL token when History.replaceState is unavailable', async () => {
    m.fetchListingStatus.mockResolvedValue(jobStatus())
    const restore = withoutReplaceState()
    try {
      renderListing(`/post-ad/status/job/${TOKEN}`)
      expect(await screen.findByRole('button', { name: 'تمدید ۳۰ روزه' })).toBeInTheDocument()
    } finally {
      restore()
    }
    expect(m.fetchListingStatus).toHaveBeenCalledWith('job', TOKEN, expect.anything())
    expect(sessionStorage.getItem('listing_token_job')).toBe(TOKEN)
  })

  it('does not query the API when neither the URL nor storage has a token', async () => {
    renderListing('/post-ad/status/job')
    expect(await screen.findByText(/نشانی پیگیری آگهی پیدا نشد/)).toBeInTheDocument()
    expect(m.fetchListingStatus).not.toHaveBeenCalled()
  })

  it('does not query the API when sessionStorage cannot be read', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    renderListing('/post-ad/status/job')
    expect(await screen.findByText(/نشانی پیگیری آگهی پیدا نشد/)).toBeInTheDocument()
    expect(m.fetchListingStatus).not.toHaveBeenCalled()
  })

  it('keeps the expired view without offering unauthenticated rotation on 410 manage_token_expired', async () => {
    m.fetchListingStatus.mockRejectedValue(
      new ApiError('لینک مدیریت منقضی شده است.', { status: 410, code: 'manage_token_expired' }),
    )
    renderListing(`/post-ad/status/job/${TOKEN}`)
    expect(await screen.findByRole('alert')).toHaveTextContent(/لینک مدیریت منقضی شده است/)
    expect(screen.queryByRole('button', { name: 'صدور لینک مدیریت جدید' })).not.toBeInTheDocument()
    expect(m.rotateListingToken).not.toHaveBeenCalled()
    expect(m.fetchListingStatus).toHaveBeenCalledTimes(1)
  })

  it('a job edit sends the typed contact phone, trimmed', async () => {
    const user = userEvent.setup()
    m.fetchListingStatus.mockResolvedValue(jobStatus())
    m.updateListing.mockResolvedValue(jobStatus({ status: 'pending_review', canRenew: false }))
    renderListing(`/post-ad/status/job/${TOKEN}`)
    await user.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    await user.type(screen.getByLabelText('شماره تماس (اختیاری)'), ' 070-123 45 ')
    await user.click(screen.getByRole('button', { name: 'ذخیرهٔ تغییرات' }))
    await waitFor(() => expect(m.updateListing).toHaveBeenCalledTimes(1))
    expect(m.updateListing.mock.calls[0][2]).toMatchObject({ contactPhone: '070-123 45' })
  })
})
