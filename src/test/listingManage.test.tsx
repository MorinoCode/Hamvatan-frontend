import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import ListingStatusPage from '@/pages/ListingStatusPage/ListingStatusPage'
import {
  closeListing,
  fetchListingStatus,
  renewListing,
  updateListing,
} from '@/services/listingsService'
import type { ListingStatusResponse } from '@/types'

vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

vi.mock('@/services/listingsService', () => ({
  fetchListingStatus: vi.fn(),
  updateListing: vi.fn(),
  renewListing: vi.fn(),
  closeListing: vi.fn(),
  createJobAd: vi.fn(),
  createClassifiedAd: vi.fn(),
}))

const mockedFetch = vi.mocked(fetchListingStatus)
const mockedUpdate = vi.mocked(updateListing)
const mockedRenew = vi.mocked(renewListing)
const mockedClose = vi.mocked(closeListing)

const TOKEN = '11111111-1111-1111-1111-111111111111'

function jobStatus(overrides: Partial<ListingStatusResponse> = {}): ListingStatusResponse {
  return {
    kind: 'job',
    title: 'برنامه‌نویس فرانت‌اند',
    status: 'active',
    createdAt: '2026-11-01T10:00:00.000Z',
    categoryLabel: 'IT و برنامه‌نویسی',
    cityLabel: 'استکهلم',
    companyName: 'شرکت آزمون',
    duplicate: false,
    expiresAt: '2026-12-01T10:00:00.000Z',
    closedAt: null,
    renewedAt: null,
    renewalDays: 30,
    canEdit: true,
    canRenew: true,
    content: {
      title: 'برنامه‌نویس فرانت‌اند',
      description: 'شرح کامل موقعیت شغلی برای آزمون مدیریت آگهی مهمان',
      categorySlug: 'it',
      citySlug: 'stockholm',
      employmentType: 'full-time',
      companyName: 'شرکت آزمون',
      contactEmail: 'job@example.test',
      applyUrl: 'https://example.test/apply',
      salaryMin: 30000,
      salaryMax: 40000,
    },
    ...overrides,
  }
}

function renderPage(kind = 'job') {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[`/post-ad/status/${kind}/${TOKEN}`]}>
        <Routes>
          <Route path="/post-ad/status/:kind/:token" element={<ListingStatusPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockedFetch.mockReset()
  mockedUpdate.mockReset()
  mockedRenew.mockReset()
  mockedClose.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('مدیریت آگهی مهمان با توکن پیگیری', () => {
  it('آگهی فعال را با همان توکن تمدید می‌کند و مهلت تازه را نشان می‌دهد', async () => {
    mockedFetch.mockResolvedValue(jobStatus())
    mockedRenew.mockResolvedValue(
      jobStatus({ expiresAt: '2026-12-31T10:00:00.000Z', renewedAt: '2026-11-21T10:00:00.000Z' }),
    )

    renderPage()
    const renew = await screen.findByRole('button', { name: 'تمدید ۳۰ روزه' })
    fireEvent.click(renew)

    await waitFor(() => expect(mockedRenew).toHaveBeenCalledWith('job', TOKEN))
    expect(await screen.findByText('آگهی با همان محتوای تأییدشده تمدید شد.')).toBeInTheDocument()
    expect(screen.getByText(/نمایش تا/)).toBeInTheDocument()
  })

  it('ویرایش را با فیلدهای پیش‌پر شده می‌فرستد و بازگشت به بازبینی را نشان می‌دهد', async () => {
    mockedFetch.mockResolvedValue(jobStatus())
    mockedUpdate.mockResolvedValue(
      jobStatus({ status: 'pending_review', canRenew: false, title: 'برنامه‌نویس ارشد' }),
    )

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))

    const title = screen.getByLabelText('عنوان') as HTMLInputElement
    expect(title.value).toBe('برنامه‌نویس فرانت‌اند')
    fireEvent.change(title, { target: { value: 'برنامه‌نویس ارشد' } })
    fireEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ تغییرات' }))

    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledTimes(1))
    const [kind, token, payload] = mockedUpdate.mock.calls[0]
    expect(kind).toBe('job')
    expect(token).toBe(TOKEN)
    expect(payload).toMatchObject({
      title: 'برنامه‌نویس ارشد',
      categorySlug: 'it',
      citySlug: 'stockholm',
      employmentType: 'full-time',
      contactEmail: 'job@example.test',
    })
    expect(await screen.findByText(/آگهی پس از بازبینی دوباره منتشر می‌شود/)).toBeInTheDocument()
    expect(screen.getByText('در انتظار بررسی')).toBeInTheDocument()
  })

  it('بستن را فقط بعد از تأیید کاربر انجام می‌دهد و آگهی بسته دیگر دکمهٔ مدیریت ندارد', async () => {
    mockedFetch.mockResolvedValue(jobStatus())
    mockedClose.mockResolvedValue(
      jobStatus({
        status: 'expired',
        closedAt: '2026-11-21T10:00:00.000Z',
        canEdit: false,
        canRenew: false,
      }),
    )
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'بستن آگهی' }))

    await waitFor(() => expect(mockedClose).toHaveBeenCalledWith('job', TOKEN))
    expect(confirm).toHaveBeenCalled()
    expect(await screen.findByText(/این آگهی را بسته‌اید/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'تمدید ۳۰ روزه' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ویرایش آگهی' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'بستن آگهی' })).not.toBeInTheDocument()
  })

  it('آگهی رد‌شده قابل ویرایش/تمدید نیست', async () => {
    mockedFetch.mockResolvedValue(
      jobStatus({ status: 'rejected', canEdit: false, canRenew: false, expiresAt: null }),
    )
    renderPage()
    expect(await screen.findByText('این آگهی تأیید نشد.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ویرایش آگهی' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'تمدید ۳۰ روزه' })).not.toBeInTheDocument()
  })
})
