import { StrictMode, createElement, type ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import { businessKeys } from '@/hooks/useBusinesses'
import { createQueryClient } from '@/lib/queryClient'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import type { Business, CursorPage, ListQuery } from '@/types'

// سوییچ ۲۰/۵۰ در /businesses: limit واقعی در درخواست، ماندن در URL و برگشت با
// Back/Forward. کلید React Query هم باید limit را داشته باشد تا SSR و کلاینت
// یک صفحه را نشان دهند.

const { fetchBusinessesMock } = vi.hoisted(() => ({ fetchBusinessesMock: vi.fn() }))

vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

function businessPage(limit: number, cursor: string | undefined): CursorPage<Business> {
  const page = cursor ?? 'first'
  return {
    limit,
    hasMore: limit === 20,
    nextCursor: limit === 20 ? 'cursor-20' : null,
    items: [
      {
        id: `b-${limit}-${page}`,
        slug: `b-${limit}-${page}`,
        name: `کسب‌وکار ${limit} ${page}`,
        category: 'services',
      },
    ],
  }
}

beforeEach(() => {
  fetchBusinessesMock.mockReset()
  fetchBusinessesMock.mockImplementation(({ limit = 20, cursor }: ListQuery = {}) =>
    Promise.resolve(businessPage(limit, cursor)),
  )
})

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{location.search}</span>
}

function HistoryButtons() {
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>
        back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        forward
      </button>
    </>
  )
}

function renderPage(
  entry: string,
  extra?: ReactNode,
  options: { entries?: string[]; index?: number } = {},
) {
  const client = createQueryClient()
  const entries = options.entries ?? [entry]
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={entries} initialIndex={options.index ?? entries.length - 1}>
          <LocationProbe />
          {extra}
          {createElement(BusinessesPage)}
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
  return client
}

function lastParams(): ListQuery {
  return fetchBusinessesMock.mock.calls.at(-1)?.[0] as ListQuery
}

describe('BusinessesPage — سوییچ اندازهٔ صفحه و آدرس', () => {
  const nextLink = () => screen.getByText('بعدی').closest('a') as HTMLAnchorElement

  it('تغییر ۲۰→۵۰ با limit=50 درخواست می‌دهد، در URL می‌ماند و hasMore را درست نشان می‌دهد', async () => {
    const client = renderPage('/businesses')

    expect(await screen.findByText('کسب‌وکار 20 first')).toBeInTheDocument()
    expect(lastParams().limit).toBe(20)
    // صفحهٔ ۲۰تایی hasMore دارد؛ «بعدی» فعال است.
    expect(nextLink().getAttribute('aria-disabled')).toBe('false')

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '50' } })

    expect(await screen.findByText('کسب‌وکار 50 first')).toBeInTheDocument()
    expect(lastParams().limit).toBe(50)
    expect(screen.getByTestId('location').textContent).toContain('limit=50')
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('50')
    // پاسخ ۵۰تایی hasMore=false دارد؛ با یک صفحه، لینک‌های ناوبری رندر نمی‌شوند
    // ولی نوار و انتخابگر اندازه می‌مانند (قاعدهٔ مشترک همهٔ فهرست‌ها).
    expect(screen.queryByText('بعدی')).not.toBeInTheDocument()
    expect(screen.queryByText('قبلی')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.getByRole('status').textContent).toContain('صفحه')

    // کلید React Query شامل limit است؛ SSR و کلاینت با هر اندازه یک کلید دارند.
    expect(client.getQueryData(businessKeys.list({ limit: 20 }))).toBeTruthy()
    expect(client.getQueryData(businessKeys.list({ limit: 50 }))).toBeTruthy()
  })

  it('ورود مستقیم با ?limit=50 همان اندازه را می‌خواند (URL منبع حقیقت)', async () => {
    renderPage('/businesses?limit=50')

    expect(await screen.findByText('کسب‌وکار 50 first')).toBeInTheDocument()
    expect(lastParams().limit).toBe(50)
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('50')
  })

  it('ssrPrefetch برای /businesses?limit=50 همان کلید کلاینت را می‌سازد', async () => {
    const client = createQueryClient()
    await prefetchRoute(client, '/businesses?limit=50&category=services')

    expect(fetchBusinessesMock).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 50, category: 'services' }),
    )
    expect(client.getQueryData(businessKeys.list({ limit: 50, category: 'services' }))).toBeTruthy()
    // کلید اندازهٔ پیش‌فرض نباید ساخته شود؛ وگرنه hydration دو صفحه را قاطی می‌کند.
    expect(
      client.getQueryData(businessKeys.list({ limit: 20, category: 'services' })),
    ).toBeUndefined()
  })

  it('Back به ?limit=20 و Forward به ?limit=50 برمی‌گردد', async () => {
    renderPage('/businesses?limit=50', <HistoryButtons />, {
      entries: ['/businesses', '/businesses?limit=50'],
      index: 1,
    })

    expect(await screen.findByText('کسب‌وکار 50 first')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'back' }))
    expect(await screen.findByText('کسب‌وکار 20 first')).toBeInTheDocument()
    expect(screen.getByTestId('location').textContent).not.toContain('limit=50')
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('20')

    // صفحهٔ ۵۰تایی از کش همان کلید می‌آید (بدون درخواست تکراری) ولی URL و
    // انتخاب اندازه هم برمی‌گردند.
    fireEvent.click(screen.getByRole('button', { name: 'forward' }))
    expect(await screen.findByText('کسب‌وکار 50 first')).toBeInTheDocument()
    expect(screen.getByTestId('location').textContent).toContain('limit=50')
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('50')
  })
})
