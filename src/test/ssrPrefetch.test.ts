import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/newsService', () => ({
  fetchNews: vi.fn(),
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: vi.fn(),
}))
vi.mock('@/services/jobsService', () => ({
  fetchJobs: vi.fn(),
  fetchJobItem: vi.fn(),
  fetchSimilarJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(),
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: vi.fn(),
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({ fetchAdsBoard: vi.fn() }))

import {
  fetchNews,
  fetchNewsCategories,
  fetchNewsItem,
} from '@/services/newsService'
import { fetchJobItem, fetchJobs, fetchSimilarJobs } from '@/services/jobsService'
import {
  fetchClassifiedItem,
  fetchClassifieds,
  fetchSimilarClassifieds,
} from '@/services/classifiedsService'
import { fetchBusinesses, fetchBusinessItem } from '@/services/businessesService'
import { fetchAdsBoard } from '@/services/adsService'
import { prefetchRoute } from '@/lib/ssrPrefetch'

const newsItem = {
  id: 1,
  slug: 'n1',
  title: 'خبر یک',
  excerpt: 'خلاصه یک',
  category: 'iran',
  publishedAt: '2026-01-01',
  body: ['پاراگراف'],
}

const swedishItem = {
  ...newsItem,
  titleSv: 'Nyhet',
  excerptSv: 'Sammanfattning',
  bodySv: ['Stycke'],
}

const job = { id: 1, slug: 'j1', title: 'کار', company: 'شرکت', description: 'توضیح', city: 'Stockholm', category: 'it' }
const classified = { id: 1, slug: 'c1', title: 'آگهی', description: 'توضیح', category: 'bikes' }
const business = { id: 1, slug: 'b1', name: 'کسب‌وکار', tagline: 'شعار', description: ['توضیح'] }

let client: QueryClient

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(fetchNewsCategories).mockResolvedValue([{ slug: 'iran', name: 'ایران' }])
  vi.mocked(fetchNews).mockResolvedValue({ items: [newsItem], limit: 5, hasMore: false, nextCursor: null } as never)
  vi.mocked(fetchJobs).mockResolvedValue({ items: [job], limit: 3, hasMore: false, nextCursor: null } as never)
  vi.mocked(fetchClassifieds).mockResolvedValue({ items: [classified], limit: 3, hasMore: false, nextCursor: null } as never)
  vi.mocked(fetchBusinesses).mockResolvedValue({ items: [business], limit: 20, hasMore: false, nextCursor: null } as never)
  vi.mocked(fetchAdsBoard).mockResolvedValue({} as never)
  vi.mocked(fetchNewsItem).mockResolvedValue(newsItem as never)
  vi.mocked(fetchJobItem).mockResolvedValue(job as never)
  vi.mocked(fetchClassifiedItem).mockResolvedValue(classified as never)
  vi.mocked(fetchBusinessItem).mockResolvedValue(business as never)
  vi.mocked(fetchSimilarJobs).mockResolvedValue([] as never)
  vi.mocked(fetchSimilarClassifieds).mockResolvedValue([] as never)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('special and archive routes', () => {
  it('نسخهٔ /sv را ۴۰۴ می‌کند', async () => {
    for (const url of ['/sv', '/sv/news']) {
      const result = await prefetchRoute(client, url)
      expect(result.status).toBe(404)
      expect(result.canonicalPath).toBeNull()
    }
  })

  it('صفحهٔ اصلی دادهٔ هر سه فهرست و تبلیغ را می‌گیرد', async () => {
    const result = await prefetchRoute(client, '/', 'https://example.se')
    expect(result.meta.title).toBeTruthy()
    expect(result.jsonLd).toHaveLength(2)
    expect(fetchNews).toHaveBeenCalledWith({ limit: 5 })
    expect(fetchJobs).toHaveBeenCalledWith({ limit: 3 })
    expect(fetchClassifieds).toHaveBeenCalledWith({ limit: 3 })
    expect(fetchAdsBoard).toHaveBeenCalled()
  })

  it('آرشیو خبر با دستهٔ شناخته‌شده و slug کدگذاری‌شده', async () => {
    const result = await prefetchRoute(client, '/news/category/iran?limit=20&q=ab&cursor=x', 'https://example.se')
    expect(result.canonicalPath).toBe('/news/category/iran')
    expect(result.jsonLd).toHaveLength(1)
    expect(fetchNews).toHaveBeenCalledWith({ category: 'iran', limit: 20, cursor: 'x', q: 'ab' })
  })

  it('دستهٔ ناشناخته و slug بدشکل را ۴۰۴ می‌کند', async () => {
    expect((await prefetchRoute(client, '/news/category/unknown')).status).toBe(404)
    expect((await prefetchRoute(client, '/news/category/%E0%A4%A')).status).toBe(404)
  })

  it('آرشیو خبر قدیمی ?category را با حفظ بقیهٔ پارامترها ۳۰۱ می‌کند', async () => {
    const known = await prefetchRoute(client, '/news?category=iran&q=ab&limit=20&cursor=x&trail=y&page=2')
    expect(known.redirectStatus).toBe(301)
    expect(known.redirect).toBe('/news/category/iran?q=ab&limit=20')
    expect(known.canonicalPath).toBe('/news/category/iran')
    const unknown = await prefetchRoute(client, '/news?category=zzz&q=x')
    expect(unknown.redirect).toBe('/news?q=x')
  })

  it('آرشیو خبر بدون دسته، فهرست را با پارامترهای URL می‌خواند', async () => {
    const result = await prefetchRoute(client, '/news?limit=20&q=a&cursor=c', 'https://example.se')
    expect(result.meta.title).toBeTruthy()
    expect(fetchNews).toHaveBeenCalledWith({ limit: 20, cursor: 'c' })
    const withCategory = await prefetchRoute(client, '/news?category=business')
    expect(withCategory.meta.title).toContain('اخبار')
  })

  it('آرشیو کار و متفرقه و کسب‌وکار را با برچسب دسته می‌خواند', async () => {
    const jobs = await prefetchRoute(client, '/jobs?category=it', 'https://example.se')
    expect(jobs.jsonLd).toHaveLength(1)
    expect(fetchJobs).toHaveBeenCalledWith({ category: 'it', limit: 20, cursor: undefined, q: undefined })
    const classifieds = await prefetchRoute(client, '/classifieds?category=bikes')
    expect(classifieds.jsonLd).toHaveLength(1)
    const businesses = await prefetchRoute(client, '/businesses?category=cafe')
    expect(businesses.jsonLd).toHaveLength(1)
    // برچسب دستهٔ ناشناخته همان slug خام می‌ماند.
    await prefetchRoute(client, '/jobs?category=zzz')
    expect(fetchJobs).toHaveBeenLastCalledWith({ category: 'zzz', limit: 20, cursor: undefined, q: undefined })
  })

  it('صفحهٔ هشدار و تبلیغات بدون دادهٔ اضافه پاسخ می‌دهند', async () => {
    const alert = await prefetchRoute(client, '/alerts/token')
    expect(alert.meta.title).toContain('هشدار')
    const advertise = await prefetchRoute(client, '/advertise')
    expect(advertise.meta.title).toContain('تبلیغ')
    expect(fetchAdsBoard).toHaveBeenCalled()
  })

  it('نشانی ناشناخته ۴۰۴ با noindex است', async () => {
    const result = await prefetchRoute(client, '/nothing-here')
    expect(result).toMatchObject({ status: 404, canonicalPath: null, noindex: true })
  })
})

describe('city × category landing', () => {
  it('برای کار، canonical و ItemList و breadcrumb می‌سازد', async () => {
    const result = await prefetchRoute(client, '/jobs/stockholm/it?limit=20', 'https://example.se')
    expect(result.canonicalPath).toBe('/jobs/stockholm/it')
    expect(result.jsonLd).toHaveLength(2)
    expect(fetchJobs).toHaveBeenCalledWith({ city: 'stockholm', category: 'it', limit: 20, cursor: undefined, includeTotal: true })
  })

  it('صفحهٔ خالی و صفحهٔ دارای نتیجه را درست علامت می‌زند', async () => {
    vi.mocked(fetchBusinesses).mockResolvedValueOnce({ items: [], total: 0 } as never)
    const empty = await prefetchRoute(client, '/businesses/stockholm/restaurant')
    expect(empty.status).toBe(404)
    expect(empty.canonicalPath).toBeNull()
    expect(empty.noindex).toBe(true)
    expect(empty.jsonLd).toEqual([])
    vi.mocked(fetchBusinesses).mockResolvedValueOnce({ items: [business], total: 1 } as never)
    const filled = await prefetchRoute(client, '/businesses/stockholm/restaurant')
    expect(filled.status).toBeUndefined()
    expect(filled.jsonLd).toHaveLength(2)
  })

  it('شهر یا دستهٔ نامعتبر/بدشکل را ۴۰۴ بدون JSON-LD می‌کند', async () => {
    const result = await prefetchRoute(client, '/jobs/%E0%A4%A/zzz')
    expect(result).toMatchObject({ status: 404, canonicalPath: null, noindex: true, jsonLd: [] })
    expect(fetchJobs).not.toHaveBeenCalled()
    const badCategory = await prefetchRoute(client, '/businesses/stockholm/cafe')
    expect(badCategory).toMatchObject({ status: 404, canonicalPath: null, noindex: true, jsonLd: [] })
    expect(fetchBusinesses).not.toHaveBeenCalled()
  })
})

describe('news detail', () => {
  it('خبر موجود را با کاور، دسته و alternates می‌سازد', async () => {
    vi.mocked(fetchNewsItem).mockResolvedValue({ ...newsItem, image: 'https://img/x.jpg' } as never)
    const result = await prefetchRoute(client, '/news/n1', 'https://example.se')
    expect(result.meta.type).toBe('article')
    expect(result.meta.image).toBe('https://img/x.jpg')
    expect(result.meta.preloadImage).toBeTruthy()
    expect(result.locale).toBe('fa')
    expect(result.jsonLd).toHaveLength(3)
    expect(result.jsonLd[2]?.['@id']).toBe('https://example.se/#organization')
  })

  it('خبر ناموجود را ۴۰۴ می‌کند', async () => {
    vi.mocked(fetchNewsItem).mockRejectedValue(new Error('404'))
    const result = await prefetchRoute(client, '/news/missing')
    expect(result.status).toBe(404)
    expect(result.canonicalPath).toBeNull()
  })

  it('خبر جابه‌جاشده را ۳۰۱ به نشانی تازه می‌فرستد', async () => {
    vi.mocked(fetchNewsItem).mockRejectedValue({ status: 404, details: { movedTo: '/news/new' } })
    const fa = await prefetchRoute(client, '/news/old')
    expect(fa).toMatchObject({ redirect: '/news/new', redirectStatus: 301, status: 404 })
    const sv = await prefetchRoute(client, '/news/old/sv')
    expect(sv.redirect).toBe('/news/new/sv')
  })

  it('نسخهٔ sv بدون ترجمهٔ کامل ۳۰۲ به فارسی می‌دهد', async () => {
    const result = await prefetchRoute(client, '/news/n1/sv')
    expect(result.redirect).toBe('/news/n1')
    expect(result.redirectStatus).toBeUndefined()
  })

  it('نسخهٔ sv کامل، متای سوئدی و noindex نکند و categoryNameSv را در articleSection و breadcrumb بگذارد', async () => {
    vi.mocked(fetchNewsItem).mockResolvedValue({
      ...swedishItem,
      categoryNameSv: 'Iran',
    } as never)
    const result = await prefetchRoute(client, '/news/n1/sv', 'https://example.se')
    expect(result.locale).toBe('sv')
    expect(result.meta.title).toBe('Nyhet')
    expect(result.noindex).toBeUndefined()
    expect(result.alternates?.some((entry) => entry.hreflang === 'sv')).toBe(true)
    expect(result.jsonLd[1]?.articleSection).toBe('Iran')
    expect(JSON.stringify(result.jsonLd[0])).toContain('"name":"Iran"')
  })

  it('اگر خبر هم‌دسته کم باشد، تازه‌ترین اخبار را هم prefetch می‌کند', async () => {
    vi.mocked(fetchNews).mockResolvedValueOnce({ items: [] } as never).mockResolvedValueOnce({ items: [newsItem] } as never)
    await prefetchRoute(client, '/news/n1')
    expect(fetchNews).toHaveBeenCalledWith({ limit: 6 })
    expect(fetchNews).toHaveBeenCalledWith({ category: 'iran', limit: 6 })
  })
})

describe('private and auth routes', () => {
  it('صفحه‌های خصوصی/وضعیت/احراز هویت noindex و بدون canonical‌اند', async () => {
    const urls = [
      '/post-ad',
      '/post-ad/status/tok',
      '/advertise/status/tok',
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password',
      '/reset-password/tok',
      '/verify-email',
      '/verify-email/tok',
      '/account',
    ]
    for (const url of urls) {
      const result = await prefetchRoute(client, url)
      expect(result.noindex, url).toBe(true)
      expect(result.canonicalPath, url).toBeNull()
    }
  })

  it('مسیر ناشناخته ۴۰۴ noindex است', async () => {
    const result = await prefetchRoute(client, '/no/such/page/here')
    expect(result.status).toBe(404)
    expect(result.noindex).toBe(true)
  })
})

describe('job and classified detail', () => {
  it('آگهی کاری موجود را با لوگو، خلاصهٔ مرتب و مشابه‌های ۲۰۰ می‌سازد', async () => {
    vi.mocked(fetchJobItem).mockResolvedValueOnce({
      ...job,
      companyLogoUrl: '/api/media/businesses/11111111-1111-1111-1111-111111111111.png',
      description: 'شرح اول\n\nشرح دوم',
    } as never)
    const result = await prefetchRoute(client, '/jobs/j1', 'https://example.se')
    expect(result.meta.title).toContain('کار')
    expect(result.meta.description).toBe('شرح اول شرح دوم')
    expect(result.meta.image).toBe('/api/media/businesses/11111111-1111-1111-1111-111111111111.png')
    expect(result.jsonLd).toHaveLength(2)
    expect(fetchSimilarJobs).toHaveBeenCalledWith('j1')
  })

  it('آگهی کاری ناموجود را با متای عمومی برمی‌گرداند', async () => {
    vi.mocked(fetchJobItem).mockRejectedValue(new Error('x'))
    const result = await prefetchRoute(client, '/jobs/missing')
    expect(result.meta.title).toContain('آگهی کاری')
  })

  it('آگهی کاری با ۴۰۴ واقعی API ۴۰۴ noindex بدون canonical می‌شود', async () => {
    vi.mocked(fetchJobItem).mockRejectedValue({ status: 404 })
    const result = await prefetchRoute(client, '/jobs/missing')
    expect(result.status).toBe(404)
    expect(result.noindex).toBe(true)
    expect(result.canonicalPath).toBeNull()
  })

  it('slug بدشکل (%zz) رندر را نمی‌شکند و ۴۰۴ می‌شود', async () => {
    vi.mocked(fetchJobItem).mockRejectedValue({ status: 404 })
    const result = await prefetchRoute(client, '/jobs/bad%zz')
    expect(result.status).toBe(404)
    expect(fetchJobItem).toHaveBeenCalledWith('bad%zz')
  })

  it('آگهی ۴۱۰ را با مشابه‌ها و کش expired برمی‌گرداند', async () => {
    vi.mocked(fetchJobItem).mockRejectedValue({ status: 410, details: { title: 'کار', id: 3, kind: 'job' } })
    vi.mocked(fetchSimilarJobs).mockResolvedValue([job] as never)
    const result = await prefetchRoute(client, '/jobs/j1')
    expect(result.status).toBe(410)
    expect(result.canonicalPath).toBeNull()
    expect(result.meta.type).toBe('website')
    expect(fetchSimilarJobs).toHaveBeenCalledWith('j1')
  })

  it('آگهی کاری با شناسهٔ عددی به اسلاگ ۳۰۱ می‌شود', async () => {
    vi.mocked(fetchJobItem).mockResolvedValueOnce({ ...job, id: 123, slug: 'dev-stockholm' } as never)
    const result = await prefetchRoute(client, '/jobs/123')
    expect(result).toMatchObject({
      redirect: '/jobs/dev-stockholm',
      redirectStatus: 301,
      canonicalPath: null,
      jsonLd: [],
    })
  })

  it('اسلش انتهایی در جزئیات به JSON-LD نشت نمی‌کند', async () => {
    const result = await prefetchRoute(client, '/jobs/j1/', 'https://example.se')
    expect(JSON.stringify(result.jsonLd)).not.toContain('/jobs/j1/')
    expect(JSON.stringify(result.jsonLd)).toContain('https://example.se/jobs/j1')
  })

  it('آگهی متفرقه موجود و ۴۱۰ را می‌سازد و تصویر/JSON-LD/مشابه‌های ۲۰۰ را می‌آورد', async () => {
    vi.mocked(fetchClassifiedItem).mockResolvedValueOnce({
      ...classified,
      image: { url: '/api/media/ads/11111111-1111-1111-1111-111111111111.png', width: 800, height: 600 },
    } as never)
    const okResult = await prefetchRoute(client, '/classifieds/c1', 'https://example.se')
    expect(okResult.jsonLd).toHaveLength(2)
    expect(okResult.jsonLd[1]?.['@type']).toBe('Offer')
    expect(okResult.meta.image).toBe('/api/media/ads/11111111-1111-1111-1111-111111111111.png')
    expect(okResult.meta.preloadImage).toBeTruthy()
    expect(fetchSimilarClassifieds).toHaveBeenCalledWith('c1')
    vi.mocked(fetchClassifiedItem).mockRejectedValueOnce({ status: 410, details: { title: 'آگهی', id: 1 } })
    const expired = await prefetchRoute(client, '/classifieds/c1')
    expect(expired.status).toBe(410)
    expect(expired.canonicalPath).toBeNull()
    expect(expired.meta.type).toBe('website')
    expect(fetchSimilarClassifieds).toHaveBeenCalledWith('c1')
  })

  it('آگهی متفرقه با شناسهٔ عددی به اسلاگ ۳۰۱ می‌شود', async () => {
    vi.mocked(fetchClassifiedItem).mockResolvedValueOnce({ ...classified, id: 45, slug: 'sofa-malmo' } as never)
    const result = await prefetchRoute(client, '/classifieds/45')
    expect(result).toMatchObject({
      redirect: '/classifieds/sofa-malmo',
      redirectStatus: 301,
      canonicalPath: null,
      jsonLd: [],
    })
  })

  it('آگهی متفرقه با ۴۰۴ واقعی API ۴۰۴ noindex می‌شود', async () => {
    vi.mocked(fetchClassifiedItem).mockRejectedValueOnce({ status: 404 })
    const result = await prefetchRoute(client, '/classifieds/missing')
    expect(result.status).toBe(404)
    expect(result.noindex).toBe(true)
    expect(result.canonicalPath).toBeNull()
  })

  it('آگهی متفرقه ناموجود را با متای عمومی برمی‌گرداند', async () => {
    vi.mocked(fetchClassifiedItem).mockRejectedValueOnce(new Error('x'))
    expect((await prefetchRoute(client, '/classifieds/missing')).meta.title).toContain('آگهی متفرقه')
  })
})

describe('business detail', () => {
  it('پروفایل موجود را با شعار یا توضیح، لوگو و کسب‌وکارهای مشابه می‌سازد', async () => {
    vi.mocked(fetchBusinessItem).mockResolvedValueOnce({
      ...business,
      category: 'restaurant',
      logoUrl: '/api/media/businesses/22222222-2222-2222-2222-222222222222.png',
    } as never)
    const tagged = await prefetchRoute(client, '/businesses/b1', 'https://example.se')
    expect(tagged.meta.type).toBe('profile')
    expect(tagged.meta.image).toBe('/api/media/businesses/22222222-2222-2222-2222-222222222222.png')
    expect(fetchBusinesses).toHaveBeenCalledWith({ category: 'restaurant', limit: 4 })
    vi.mocked(fetchBusinessItem).mockResolvedValueOnce({ ...business, tagline: null } as never)
    const described = await prefetchRoute(client, '/businesses/b1')
    expect(described.meta.description).toBe('توضیح')
  })

  it('پروفایل جابه‌جاشده را ۳۰۱ و ناموجود را متای عمومی می‌کند', async () => {
    vi.mocked(fetchBusinessItem).mockRejectedValueOnce({ status: 404, details: { movedTo: '/businesses/new' } })
    expect((await prefetchRoute(client, '/businesses/old')).redirect).toBe('/businesses/new')
    vi.mocked(fetchBusinessItem).mockRejectedValueOnce(new Error('x'))
    expect((await prefetchRoute(client, '/businesses/missing')).meta.title).toBeTruthy()
    vi.mocked(fetchBusinessItem).mockRejectedValueOnce({ status: 404 })
    const gone = await prefetchRoute(client, '/businesses/gone')
    expect(gone.status).toBe(404)
    expect(gone.noindex).toBe(true)
    expect(gone.canonicalPath).toBeNull()
  })

  it('کسب‌وکار با شناسهٔ عددی به اسلاگ ۳۰۱ می‌شود', async () => {
    vi.mocked(fetchBusinessItem).mockResolvedValueOnce({ ...business, id: 77, slug: 'persian-bakery' } as never)
    const result = await prefetchRoute(client, '/businesses/77')
    expect(result).toMatchObject({
      redirect: '/businesses/persian-bakery',
      redirectStatus: 301,
      canonicalPath: null,
      jsonLd: [],
    })
  })
})

describe('prefetch resilience', () => {
  it('خطای سرویس‌ها صفحه را خراب نمی‌کند', async () => {
    vi.mocked(fetchNewsCategories).mockRejectedValueOnce(new Error('down'))
    vi.mocked(fetchNews).mockRejectedValueOnce(new Error('down'))
    vi.mocked(fetchJobs).mockRejectedValueOnce(new Error('down'))
    vi.mocked(fetchClassifieds).mockRejectedValueOnce(new Error('down'))
    vi.mocked(fetchAdsBoard).mockRejectedValueOnce(new Error('down'))
    const home = await prefetchRoute(client, '/')
    expect(home.meta.title).toBeTruthy()
    const archive = await prefetchRoute(client, '/news')
    expect(archive.meta.title).toBeTruthy()
  })

  it('برای مسیرهای فهرست با شکست API، دادهٔ خالی می‌سازد', async () => {
    vi.mocked(fetchNews).mockRejectedValueOnce(new Error('down'))
    const news = await prefetchRoute(client, '/news')
    expect(news.jsonLd).toEqual([])
    vi.mocked(fetchJobs).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/jobs')).jsonLd).toEqual([])
    vi.mocked(fetchClassifieds).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/classifieds')).jsonLd).toEqual([])
    vi.mocked(fetchBusinesses).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/businesses')).jsonLd).toEqual([])
    vi.mocked(fetchJobs).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/jobs/stockholm/it')).jsonLd).toHaveLength(1)
  })

  it('آگهی کاری با توضیح/شهر خالی و مشابهٔ ناموفق را می‌سازد', async () => {
    vi.mocked(fetchJobItem).mockRejectedValueOnce({ status: 410, details: { title: 'کار', id: 2 } })
    vi.mocked(fetchSimilarJobs).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/jobs/j1')).status).toBe(410)
    vi.mocked(fetchJobItem).mockResolvedValueOnce({ ...job, description: null, city: null } as never)
    const noText = await prefetchRoute(client, '/jobs/j1')
    expect(noText.meta.description).toBeTruthy()
    vi.mocked(fetchJobItem).mockResolvedValueOnce({ ...job, description: '', city: undefined } as never)
    expect((await prefetchRoute(client, '/jobs/j1')).meta.title).toContain('کار')
  })

  it('آگهی متفرقه با توضیح خالی و مشابهٔ ناموفق را می‌سازد', async () => {
    vi.mocked(fetchClassifiedItem).mockRejectedValueOnce({ status: 410, details: { title: 'آگهی', id: 2 } })
    vi.mocked(fetchSimilarClassifieds).mockRejectedValueOnce(new Error('down'))
    expect((await prefetchRoute(client, '/classifieds/c1')).status).toBe(410)
    vi.mocked(fetchClassifiedItem).mockResolvedValueOnce({ ...classified, description: null } as never)
    expect((await prefetchRoute(client, '/classifieds/c1')).meta.description).toBeTruthy()
    vi.mocked(fetchClassifiedItem).mockResolvedValueOnce({ ...classified, description: '' } as never)
    expect((await prefetchRoute(client, '/classifieds/c1')).meta.title).toBeTruthy()
  })

  it('کسب‌وکار بدون شعار و توضیح، متن پیش‌فرض می‌گیرد', async () => {
    vi.mocked(fetchBusinessItem).mockResolvedValueOnce({ ...business, tagline: null, description: undefined } as never)
    const result = await prefetchRoute(client, '/businesses/b1')
    expect(result.meta.description).toBeTruthy()
  })

  it('لندینگ دسته×شهر بدون total از تعداد آیتم استفاده می‌کند', async () => {
    vi.mocked(fetchJobs).mockResolvedValueOnce({ items: [job] } as never)
    const result = await prefetchRoute(client, '/jobs/stockholm/it')
    expect(result.status).toBeUndefined()
    expect(result.jsonLd).toHaveLength(2)
  })

  it('درخواست کند بعد از ۱۵۰۰ms رها می‌شود و صفحه رندر می‌شود', async () => {
    vi.useFakeTimers()
    vi.mocked(fetchNews).mockImplementation(() => new Promise(() => {}))
    const pending = prefetchRoute(client, '/')
    await vi.advanceTimersByTimeAsync(1600)
    await expect(pending).resolves.toMatchObject({ meta: expect.any(Object) })
  })

  it('پارامتر city را روی /jobs و /classifieds در SSR پیش‌واکشی می‌کند', async () => {
    await prefetchRoute(client, '/jobs?city=stockholm&category=it&employmentType=full-time&remote=1')
    expect(fetchJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        city: 'stockholm',
        category: 'it',
        employmentType: 'full-time',
        remote: true,
      }),
    )

    await prefetchRoute(client, '/classifieds?city=goteborg&priceType=fixed&sort=price_asc')
    expect(fetchClassifieds).toHaveBeenCalledWith(
      expect.objectContaining({
        city: 'goteborg',
        priceType: 'fixed',
        sort: 'price_asc',
      }),
    )
  })

  it('مسیرهای خصوصی و احراز هویت پیش‌واکشی بی‌دلیل دسته‌های خبر را آغاز نمی‌کنند', async () => {
    for (const url of [
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password/tok',
      '/verify-email/tok',
      '/account',
      '/post-ad',
      '/post-ad/status/job/tok',
      '/advertise/status/tok',
      '/alerts/tok',
    ]) {
      vi.clearAllMocks()
      const result = await prefetchRoute(client, url)
      expect(result.noindex).toBe(true)
      expect(result.canonicalPath).toBeNull()
      expect(fetchNewsCategories).not.toHaveBeenCalled()
    }
  })

  it('مسیر /search در SSR وضعیت ۲۰۰ با noindex و بدون canonical برمی‌گرداند (نه ۴۰۴)', async () => {
    const result = await prefetchRoute(client, '/search?q=stockholm')
    expect(result.status ?? 200).toBe(200)
    expect(result.noindex).toBe(true)
    expect(result.canonicalPath).toBeNull()
  })
})
