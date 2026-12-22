import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import { createQueryClient } from '@/lib/queryClient'
import type { Business, Classified, CursorPage, Job, NewsItem } from '@/types'

/**
 * دادهٔ ساختاریافتهٔ صفحه‌های فهرست و خانه، از مسیر واقعی SSR.
 *
 * چیزهایی که قفل می‌شود:
 *   - خانه WebSite (+ SearchAction روی `q` واقعی) و Organization با `@id` ثابت
 *     می‌دهد؛ فقط همان‌جا، نه در هر صفحه؛
 *   - هر فهرست یک ItemList با آیتم‌هایی به نشانی مطلق همان صفحه‌های جزئیات
 *     دارد و ترتیب/شمارش با کارت‌های رندرشده می‌خواند؛
 *   - فهرست خالی ItemList نمی‌سازد (داده ساختگی درج نمی‌شود).
 */

const ORIGIN = 'https://hamvatan.se'

const { fetchNewsMock, fetchNewsCategoriesMock, fetchJobsMock, fetchClassifiedsMock, fetchBusinessesMock } =
  vi.hoisted(() => ({
    fetchNewsMock: vi.fn(),
    fetchNewsCategoriesMock: vi.fn(),
    fetchJobsMock: vi.fn(),
    fetchClassifiedsMock: vi.fn(),
    fetchBusinessesMock: vi.fn(),
  }))

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: fetchNewsCategoriesMock,
}))
vi.mock('@/services/jobsService', () => ({
  fetchJobs: fetchJobsMock,
  fetchJobItem: vi.fn(),
  fetchSimilarJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: fetchClassifiedsMock,
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

const news: NewsItem = {
  id: 'n-1',
  slug: 'demo-work-permit-processing',
  title: 'خبر مهاجرت',
  category: 'migration',
  publishedAt: '2026-11-20T09:00:00.000Z',
}

const job: Job = {
  id: 'j-1',
  slug: 'driver',
  title: 'راننده',
  company: 'شرکت نمونه',
  category: 'transport',
  type: 'full-time',
  city: 'malmo',
  publishedAt: '2026-11-18T09:00:00.000Z',
}

const ad: Classified = {
  id: 'c-1',
  slug: 'sofa',
  title: 'مبل دست‌دوم',
  category: 'market',
  publishedAt: '2026-11-17T09:00:00.000Z',
}

const business: Business = {
  id: 'b-1',
  slug: 'cafe',
  name: 'کافهٔ نمونه',
  category: 'restaurant',
  city: 'stockholm',
}

function page<T>(items: T[]): CursorPage<T> {
  return { items, limit: 10, hasMore: false, nextCursor: null }
}

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchJobsMock.mockReset()
  fetchClassifiedsMock.mockReset()
  fetchBusinessesMock.mockReset()
  fetchNewsCategoriesMock.mockReset()
  fetchNewsCategoriesMock.mockResolvedValue([{ slug: 'migration', name: 'مهاجرت و اقامت' }])
  fetchNewsMock.mockResolvedValue(page([news]))
  fetchJobsMock.mockResolvedValue(page([job]))
  fetchClassifiedsMock.mockResolvedValue(page([ad]))
  fetchBusinessesMock.mockResolvedValue(page([business]))
})

describe('صفحهٔ اصلی', () => {
  it('WebSite + SearchAction و Organization با @id مشترک می‌دهد', async () => {
    const result = await prefetchRoute(createQueryClient(), '/', ORIGIN)
    const types = result.jsonLd.map((node) => node['@type'])
    expect(types).toEqual(['WebSite', ['Organization', 'NewsMediaOrganization']])

    const website = result.jsonLd[0]
    expect(website.url).toBe(ORIGIN)
    expect(website['@id']).toBe(`${ORIGIN}/#website`)
    expect(website.publisher).toEqual({ '@id': `${ORIGIN}/#organization` })
    expect(website.potentialAction).toMatchObject({
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${ORIGIN}/news?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    })

    const organization = result.jsonLd[1]
    expect(organization['@type']).toEqual(['Organization', 'NewsMediaOrganization'])
    expect(organization['@id']).toBe(`${ORIGIN}/#organization`)
    expect(organization.name).toBe('Hamvatan.se')
  })
})

describe('ItemList در فهرست‌ها', () => {
  it('فهرست اخبار: ترتیب کارت‌ها و نشانی مطلق جزئیات', async () => {
    const result = await prefetchRoute(createQueryClient(), '/news', ORIGIN)
    const list = result.jsonLd[0]

    expect(list['@type']).toBe('ItemList')
    expect(list.name).toBe('اخبار سوئد به فارسی')
    expect(list.url).toBe(`${ORIGIN}/news`)
    expect(list.numberOfItems).toBe(1)
    expect(list.itemListElement).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        url: `${ORIGIN}/news/demo-work-permit-processing`,
        name: 'خبر مهاجرت',
      },
    ])
  })

  it('آرشیو دسته هم ItemList می‌گیرد، با نام همان دسته', async () => {
    const result = await prefetchRoute(createQueryClient(), '/news/category/migration', ORIGIN)
    const list = result.jsonLd[0]

    expect(list['@type']).toBe('ItemList')
    expect(list.name).toBe('اخبار مهاجرت و اقامت')
    expect(list.url).toBe(`${ORIGIN}/news/category/migration`)
  })

  it('آگهی‌های کاری و کسب‌وکارها به صفحهٔ خودشان لینک می‌دهند', async () => {
    const jobs = await prefetchRoute(createQueryClient(), '/jobs', ORIGIN)
    expect(jobs.jsonLd[0].itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, url: `${ORIGIN}/jobs/driver`, name: 'راننده' },
    ])

    const businesses = await prefetchRoute(createQueryClient(), '/businesses', ORIGIN)
    expect(businesses.jsonLd[0].itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, url: `${ORIGIN}/businesses/cafe`, name: 'کافهٔ نمونه' },
    ])
  })

  it('آگهی‌های متفرقه هم ItemList دارد', async () => {
    const result = await prefetchRoute(createQueryClient(), '/classifieds', ORIGIN)
    expect(result.jsonLd[0].itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, url: `${ORIGIN}/classifieds/sofa`, name: 'مبل دست‌دوم' },
    ])
  })

  it('ItemList.url در فهرست‌های فیلترشده query category را نگه می‌دارد و cursor را حذف می‌کند', async () => {
    const jobs = await prefetchRoute(createQueryClient(), '/jobs?category=transport&cursor=abc', ORIGIN)
    expect(jobs.jsonLd[0].url).toBe(`${ORIGIN}/jobs?category=transport`)

    const classifieds = await prefetchRoute(
      createQueryClient(),
      '/classifieds?category=market&limit=50',
      ORIGIN,
    )
    expect(classifieds.jsonLd[0].url).toBe(`${ORIGIN}/classifieds?category=market`)

    const businesses = await prefetchRoute(
      createQueryClient(),
      '/businesses?category=restaurant&cursor=z',
      ORIGIN,
    )
    expect(businesses.jsonLd[0].url).toBe(`${ORIGIN}/businesses?category=restaurant`)
  })

  it('فهرست خالی ItemList نمی‌سازد', async () => {
    fetchNewsMock.mockResolvedValue(page<NewsItem>([]))
    const result = await prefetchRoute(createQueryClient(), '/news', ORIGIN)

    expect(result.jsonLd.some((node) => node['@type'] === 'ItemList')).toBe(false)
  })
})
