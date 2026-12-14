import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import JobCard from '@/components/JobCard/JobCard'
import { businessKeys } from '@/hooks/useBusinesses'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { jobKeys } from '@/hooks/useJobs'
import { createQueryClient } from '@/lib/queryClient'
import type { Business, Classified, Job } from '@/types'

// پیش‌واکشی صفحهٔ جزئیات برای هر سه فهرست دیگر: همان کلید/تابع بخش خودشان،
// یک بار در هر ژست، و صفر درخواست با گاردهای هزینه.

const {
  fetchJobItemMock,
  fetchClassifiedItemMock,
  fetchBusinessItemMock,
  preloadRouteMock,
} = vi.hoisted(() => ({
  fetchJobItemMock: vi.fn(),
  fetchClassifiedItemMock: vi.fn(),
  fetchBusinessItemMock: vi.fn(),
  preloadRouteMock: vi.fn(() => Promise.resolve()),
}))

vi.mock('@/services/jobsService', () => ({
  fetchJobs: vi.fn(),
  fetchJobItem: fetchJobItemMock,
  fetchSimilarJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(),
  fetchClassifiedItem: fetchClassifiedItemMock,
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: vi.fn(),
  fetchBusinessItem: fetchBusinessItemMock,
}))
// چانک صفحه در تست دانلود نمی‌شود؛ فقط مسیر درخواستی بررسی می‌شود.
vi.mock('@/config/pages', () => ({ preloadRoute: preloadRouteMock }))

const job: Job = {
  id: 1,
  slug: 'demo-job',
  title: 'برنامه‌نویس',
  company: 'شرکت آزمایشی',
  category: 'it',
  type: 'full_time',
  publishedAt: '2026-02-01T00:00:00.000Z',
}

const classified: Classified = {
  id: 2,
  slug: 'demo-classified',
  title: 'مبل دست دوم',
  category: 'home',
  publishedAt: '2026-02-01T00:00:00.000Z',
}

const business: Business = {
  id: 3,
  slug: 'demo-business',
  name: 'کافهٔ آزمایشی',
  category: 'food',
}

function wrapper(client: QueryClient, path = '/jobs') {
  return ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MemoryRouter>
  )
}

/** matchMedia با پاسخ صریح برای هر query؛ بقیه false. */
function setMedia(matches: Record<string, boolean>) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matches[query] ?? false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

const DESKTOP = { '(pointer: fine)': true, '(pointer: coarse)': false, '(hover: none)': false }
const COARSE = { '(pointer: fine)': false, '(pointer: coarse)': true, '(hover: none)': true }

function setConnection(connection?: { saveData?: boolean; effectiveType?: string }) {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
}

afterEach(() => {
  fetchJobItemMock.mockReset()
  fetchClassifiedItemMock.mockReset()
  fetchBusinessItemMock.mockReset()
  preloadRouteMock.mockClear()
  setConnection(undefined)
  vi.restoreAllMocks()
})

describe('پیش‌واکشی جزئیات آگهی کاری', () => {
  it('هاور/فوکوس، همان کلید و تابع صفحهٔ جزئیات را یک بار گرم می‌کند', async () => {
    setMedia(DESKTOP)
    fetchJobItemMock.mockResolvedValue(job)
    const client = createQueryClient()

    render(<JobCard job={job} />, { wrapper: wrapper(client) })
    expect(fetchJobItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()

    const card = screen.getByRole('article')
    fireEvent.pointerEnter(card)
    fireEvent.pointerEnter(card)
    fireEvent.focus(screen.getByRole('link', { name: job.title }))

    await waitFor(() => expect(fetchJobItemMock).toHaveBeenCalledTimes(1))
    expect(fetchJobItemMock).toHaveBeenCalledWith('demo-job', { signal: expect.anything() })
    expect(client.getQueryData(jobKeys.item('demo-job'))).toEqual(job)
    expect(preloadRouteMock.mock.calls).toEqual([['/jobs/demo-job']])
  })

  it('در حالت saveData هاور و فوکوس درخواستی نمی‌فرستند', () => {
    setMedia(DESKTOP)
    setConnection({ saveData: true })
    const client = createQueryClient()

    render(<JobCard job={job} />, { wrapper: wrapper(client) })
    fireEvent.pointerEnter(screen.getByRole('article'))
    fireEvent.focus(screen.getByRole('link', { name: job.title }))

    expect(fetchJobItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()
  })
})

describe('پیش‌واکشی جزئیات آگهی متفرقه', () => {
  it('فوکوس روی عنوان، دادهٔ صفحهٔ جزئیات را با کلید همان آیتم می‌گیرد', async () => {
    setMedia(DESKTOP)
    fetchClassifiedItemMock.mockResolvedValue(classified)
    const client = createQueryClient()

    render(<ClassifiedCard item={classified} />, {
      wrapper: wrapper(client, '/classifieds'),
    })
    fireEvent.focus(screen.getByRole('link', { name: classified.title }))

    await waitFor(() => expect(fetchClassifiedItemMock).toHaveBeenCalledTimes(1))
    expect(fetchClassifiedItemMock).toHaveBeenCalledWith('demo-classified', {
      signal: expect.anything(),
    })
    expect(client.getQueryData(classifiedKeys.item('demo-classified'))).toEqual(classified)
    expect(preloadRouteMock.mock.calls).toEqual([['/classifieds/demo-classified']])
  })

  it('روی اشاره‌گر درشت هاور و فوکوس هیچ پیش‌واکشی‌ای نمی‌کنند', () => {
    setMedia(COARSE)
    const client = createQueryClient()

    render(<ClassifiedCard item={classified} />, {
      wrapper: wrapper(client, '/classifieds'),
    })
    fireEvent.pointerEnter(screen.getByRole('article'))
    fireEvent.focus(screen.getByRole('link', { name: classified.title }))

    expect(fetchClassifiedItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()
  })

  it('روی همان دستگاه لمسی، فشردن کارت داده و چانک را یک بار گرم می‌کند', async () => {
    setMedia(COARSE)
    fetchClassifiedItemMock.mockResolvedValue(classified)
    const client = createQueryClient()

    render(<ClassifiedCard item={classified} />, {
      wrapper: wrapper(client, '/classifieds'),
    })
    const card = screen.getByRole('article')
    fireEvent.pointerDown(card)
    fireEvent.touchStart(card)

    await waitFor(() => expect(fetchClassifiedItemMock).toHaveBeenCalledTimes(1))
    expect(client.getQueryData(classifiedKeys.item('demo-classified'))).toEqual(classified)
    expect(preloadRouteMock.mock.calls).toEqual([['/classifieds/demo-classified']])
  })

  it('فشردن کارت با saveData یا اتصال 2g درخواستی نمی‌فرستد', () => {
    setMedia(COARSE)
    setConnection({ saveData: true })
    const client = createQueryClient()

    render(<BusinessCard business={business} />, { wrapper: wrapper(client, '/businesses') })
    fireEvent.pointerDown(screen.getByRole('article'))

    setConnection({ effectiveType: '2g' })
    fireEvent.pointerDown(screen.getByRole('article'))

    expect(fetchBusinessItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()
  })
})

describe('پیش‌واکشی پروفایل کسب‌وکار', () => {
  it('هاور، همان کلید/تابع پروفایل و چانک مسیر کسب‌وکار را گرم می‌کند', async () => {
    setMedia(DESKTOP)
    fetchBusinessItemMock.mockResolvedValue(business)
    const client = createQueryClient()

    render(<BusinessCard business={business} />, { wrapper: wrapper(client, '/businesses') })
    fireEvent.pointerEnter(screen.getByRole('article'))

    await waitFor(() => expect(fetchBusinessItemMock).toHaveBeenCalledTimes(1))
    expect(fetchBusinessItemMock).toHaveBeenCalledWith('demo-business', {
      signal: expect.anything(),
    })
    expect(client.getQueryData(businessKeys.item('demo-business'))).toEqual(business)
    expect(preloadRouteMock.mock.calls).toEqual([['/businesses/demo-business']])
  })

  it('روی دستگاه بی‌هاور فوکوس هم درخواست نمی‌فرستد', () => {
    setMedia(COARSE)
    const client = createQueryClient()

    render(<BusinessCard business={business} />, { wrapper: wrapper(client, '/businesses') })
    fireEvent.focus(screen.getByRole('link', { name: business.name }))

    expect(fetchBusinessItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()
  })
})
