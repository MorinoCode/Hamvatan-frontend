import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absoluteUrl, jobPostingNode } from '@/lib/structuredData'
import { canonicalPath, isSearchResultPath, pageHeadTags, resetPageHead, setPageHead } from '@/lib/pageHead'
import { swedishNewsSlug, newsDetailPath } from '@/lib/newsLocale'
import { newsCategoryIntro } from '@/lib/newsCategoryIntro'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { validateAdRequestForm } from '@/lib/adRequestForm'
import { shouldRetryQuery, createQueryClient } from '@/lib/queryClient'
import { responsiveSources } from '@/lib/responsiveImage'
import { canPrefetch } from '@/lib/prefetchGuards'
import { useChat } from '@/hooks/useChat'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { trackAdImpression } from '@/services/adsService'
import type { Job } from '@/types'

vi.mock('@/services/adsService', () => ({ trackAdImpression: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('structuredData', () => {
  const job: Job = {
    id: 'j1',
    slug: 'j1',
    title: 'شغل',
    company: 'شرکت',
    category: 'it',
    type: 'full-time',
    publishedAt: '2026-01-01T00:00:00.000Z',
    description: 'توضیح',
  }
  const target = { origin: 'https://site.se', url: '/jobs/j1' }

  it('absoluteUrl ریشه/مسیر خالی و اسلش‌ها را درست می‌سازد', () => {
    expect(absoluteUrl('', '')).toBe('/')
    expect(absoluteUrl('', 'jobs')).toBe('/jobs')
    expect(absoluteUrl('https://site.se/', '/jobs')).toBe('https://site.se/jobs')
  })

  it('حقوق فقط حداقل، فقط حداکثر و هر دو را می‌سازد', () => {
    const minOnly = jobPostingNode(
      { ...job, salaryPeriod: 'month', salaryMin: 30000 },
      target,
    ) as Record<string, unknown> & { baseSalary?: { value: Record<string, unknown>; currency: string } }
    expect(minOnly.baseSalary?.value.value).toBe(30000)
    expect(minOnly.baseSalary?.currency).toBe('SEK')

    const maxOnly = jobPostingNode(
      { ...job, salaryPeriod: 'hour', salaryMax: 200, salaryCurrency: 'EUR' },
      target,
    ) as { baseSalary?: { value: Record<string, unknown>; currency: string } }
    expect(maxOnly.baseSalary?.value.value).toBe(200)
    expect(maxOnly.baseSalary?.currency).toBe('EUR')

    const both = jobPostingNode(
      { ...job, salaryPeriod: 'year', salaryMin: 1, salaryMax: 2 },
      target,
    ) as { baseSalary?: { value: Record<string, unknown> } }
    expect(both.baseSalary?.value).toMatchObject({ minValue: 1, maxValue: 2 })

    const none = jobPostingNode(
      { ...job, salaryPeriod: 'month', companyLogoUrl: '/logo.png' },
      target,
    ) as unknown as { baseSalary?: unknown; hiringOrganization: { logo?: unknown } }
    expect(none.baseSalary).toBeUndefined()
    expect(none.hiringOrganization.logo).toBeTruthy()
  })

  it('absoluteUrl با origin تهی و بدون مسیر کار می‌کند', () => {
    expect(absoluteUrl(undefined as never, '/jobs')).toBe('/jobs')
  })

  it('بدون دورهٔ حقوق، baseSalary حذف و مکان به سوئد fallback می‌شود', () => {
    const node = jobPostingNode({ ...job, salaryPeriod: undefined }, target) as Record<string, unknown>
    expect(node.baseSalary).toBeUndefined()
    expect(node.jobLocation).toEqual({
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'SE',
      },
    })
  })
})

describe('pageHead', () => {
  it('canonicalPath بدون کوئری، با اسلش انتهایی و پارامترهای مرتب‌شده', () => {
    expect(canonicalPath('/jobs/')).toBe('/jobs')
    expect(canonicalPath('/')).toBe('/')
    expect(canonicalPath('/jobs?cursor=x&category=it')).toBe('/jobs?category=it')
    expect(canonicalPath('/jobs?q=')).toBe('/jobs')
    // دو کلید که بعد از trim یکی می‌شوند ← مقایسهٔ مساوی در sort.
    expect(canonicalPath('/jobs?%20a=1&a=2')).toBe('/jobs?a=1&a=2')
  })

  it('pageHeadTags بدون origin/path از مکان مرورگر استفاده می‌کند', () => {
    const tags = pageHeadTags({ title: 't', description: 'd' })
    const canonical = tags.find((tag) => tag.kind === 'link' && tag.rel === 'canonical')
    expect(canonical && 'href' in canonical && canonical.href).toContain(window.location.origin)
  })

  it('isSearchResultPath برای مسیر بدون کوئری یا کوئری خالی false می‌دهد', async () => {
    const { isSearchResultPath } = await import('@/lib/pageHead')
    expect(isSearchResultPath('/jobs')).toBe(false)
    expect(isSearchResultPath('/jobs?q=%20')).toBe(false)
    expect(isSearchResultPath('/jobs?q=ab')).toBe(true)
  })

  it('origin خالی canonical نسبی می‌سازد و path=null تگ canonical نمی‌دهد', () => {
    const relative = pageHeadTags({ origin: '', path: '/jobs', title: 't', description: 'd' })
    expect(relative.find((tag) => tag.kind === 'link' && tag.rel === 'canonical')).toMatchObject({
      href: '/jobs',
    })
    const none = pageHeadTags({ origin: '', path: null, title: 't', description: 'd' })
    expect(none.some((tag) => tag.kind === 'link' && tag.rel === 'canonical')).toBe(false)
  })

  it('canonicalPath/isSearchResultPath ورودی undefined را تحمل می‌کنند', () => {
    expect(canonicalPath(undefined as never)).toBe('/')
    expect(canonicalPath('/x#hash')).toBe('/x')
    expect(isSearchResultPath(undefined as never)).toBe(false)
  })

  it('origin نامعتبر در absolute به مسیر نسبی برمی‌گردد', () => {
    const tags = pageHeadTags({ origin: 'http://[', path: '/x', title: 't', description: 'd' })
    const canonical = tags.find((tag) => tag.kind === 'link' && tag.rel === 'canonical')
    expect(canonical && 'href' in canonical && canonical.href).toBe('/x')
  })

  it('pageHeadTags بدون window (SSR) ریشهٔ نسبی می‌سازد', () => {
    vi.stubGlobal('window', undefined)
    const tags = pageHeadTags({ title: 't', description: 'd' })
    const canonical = tags.find((tag) => tag.kind === 'link' && tag.rel === 'canonical')
    expect(canonical && 'href' in canonical && canonical.href).toBe('/')
    expect(tags).toContainEqual({
      kind: 'meta',
      attr: 'name',
      name: 'robots',
      content: 'index, follow, max-image-preview:large',
    })
  })

  it('set/reset بدون document (SSR) امن برمی‌گردند', () => {
    vi.stubGlobal('document', undefined)
    expect(() => setPageHead([])).not.toThrow()
    expect(() => resetPageHead()).not.toThrow()
  })
})

describe('small libs', () => {
  it('swedishNewsSlug مسیر غیر سوئدی و کدگذاری خراب را رد می‌کند', () => {
    expect(swedishNewsSlug('/news/x')).toBeNull()
    expect(swedishNewsSlug('/news/%E0%A4%A/sv')).toBeNull()
    expect(newsDetailPath('a b', 'sv')).toBe('/news/a%20b/sv')
  })

  it('newsCategoryIntro برای دستهٔ ناشناخته null و برای دستهٔ شناخته‌شده متن می‌دهد', async () => {
    expect(newsCategoryIntro('nope')).toBeNull()
    expect(newsCategoryIntro('migration')).toBeTruthy()
  })

  it('expiredListingDetails شناسهٔ عددی را رشته و شناسهٔ غایب را خالی می‌کند', () => {
    expect(
      expiredListingDetails({ status: 410, details: { title: 'x', id: 5, kind: 'job' } }),
    ).toMatchObject({ id: '5', category: '', expiredAt: null })
    expect(
      expiredListingDetails({ status: 410, details: { title: 'x', kind: 'job' } }),
    ).toMatchObject({ id: '' })
  })

  it('adRequestForm شمارهٔ بسیار بلند را نامعتبر می‌داند', () => {
    const errors = validateAdRequestForm({
      companyName: 'شرکت',
      contactName: 'نام',
      contactPhone: '1'.repeat(40),
      contactEmail: '',
      message: '',
    })
    expect(errors.contactPhone).toBe('شماره تماس معتبر نیست')
  })
})

describe('queryClient و prefetchGuards', () => {
  it('shouldRetryQuery خطای شیئی بدون status را تلاش‌پذیر می‌داند', () => {
    expect(shouldRetryQuery(0, {})).toBe(true)
    expect(shouldRetryQuery(0, null)).toBe(true)
    expect(shouldRetryQuery(1, {})).toBe(false)
  })

  it('createQueryClient همان سیاست را دارد', () => {
    expect(createQueryClient().getDefaultOptions().queries?.staleTime).toBe(60_000)
  })

  it('canPrefetch بدون navigator امن است', () => {
    vi.stubGlobal('navigator', undefined)
    expect(canPrefetch()).toBe(false)
  })

  it('responsiveSources با نردبان خالی فقط src می‌دهد', () => {
    expect(
      responsiveSources('/api/media/news/11111111-1111-1111-1111-111111111111.png', {
        sizes: '100vw',
        ladder: [],
      }),
    ).toEqual({
      src: '/api/media/news/11111111-1111-1111-1111-111111111111.png',
    })
  })
})

describe('env', () => {
  it('مقدار محیطی رشته‌ای را می‌خواند', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example')
    const { env } = await import('@/config/env')
    expect(env.apiBaseUrl).toBe('https://api.example')
  })
})

describe('useChat', () => {
  it('بدون randomUUID شناسهٔ جایگزین می‌سازد', () => {
    vi.stubGlobal('crypto', {})
    const { result } = renderHook(() => useChat({ greeting: 'سلام', initialSuggestions: [] }))
    expect(result.current.messages[0]?.id).toMatch(/^\d+-/)
  })

  it('پیام خالی یا در حال ارسال دوباره فرستاده نمی‌شود', async () => {
    const sendChatMessage = vi.fn(async () => ({ reply: 'ok', language: 'fa', links: [], suggestions: [] }))
    vi.doMock('@/services/chatService', () => ({ sendChatMessage }))
    const { result } = renderHook(() => useChat({ greeting: 'سلام', initialSuggestions: [] }))
    await act(async () => {
      await result.current.send('   ')
    })
    expect(sendChatMessage).not.toHaveBeenCalled()
  })
})

describe('useListUrlState', () => {
  function wrapper(initial: string) {
    return ({ children }: { children: ReactNode }) =>
      createElement(
        MemoryRouter,
        { initialEntries: [initial] },
        createElement(QueryClientProvider, { client: new QueryClient() }, children),
      )
  }

  it('حذف فیلتر، صفحهٔ قبل و اندازه را مدیریت می‌کند', () => {
    const { result } = renderHook(() => useListUrlState(), { wrapper: wrapper('/jobs?category=it&cursor=c1&trail=t1') })
    act(() => result.current.setFilter('category', ''))
    expect(result.current.page).toBe(1)
    act(() => result.current.setPrevious())
    act(() => result.current.setNext('c2'))
    act(() => result.current.setLimit(50))
    expect(result.current.limit).toBe(50)
  })
})

describe('useNextPagePrefetch', () => {
  it('کلید موجود در کش دوباره prefetch نمی‌شود', async () => {
    const client = new QueryClient()
    const queryFn = vi.fn(async () => 'x')
    client.setQueryData(['page', 2], 'cached')
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children)
    renderHook(
      () => useNextPagePrefetch('n2', () => ({ queryKey: ['page', 2], queryFn })),
      { wrapper },
    )
    await waitFor(() => expect(trackAdImpression).not.toHaveBeenCalled())
    expect(queryFn).not.toHaveBeenCalled()
  })
})
