import { describe, expect, it } from 'vitest'
import { canonicalPath, isSearchResultPath, pageHeadTags } from '@/lib/pageHead'
import { cleanPagePath, headTagsHtml, isSearchResultPath as serverIsSearchResultPath } from '../../server/head.mjs'

/**
 * بهداشت canonical فهرست‌های صفحه‌بندی‌شده.
 *
 * فهرست‌ها keyset هستند: `?cursor=` نشانه‌ای گذرا و مبهم است که با هر خبر/آگهی
 * تازه عوض می‌شود. اگر canonical شاملش باشد، هر صفحهٔ عمیق یک URL ناپایدار و
 * خودارجاع می‌شود. قاعده: canonical = نشانی تمیز فهرست (بدون پارامترهای
 * صفحه‌بندی)، ولی فیلترهای واقعی مثل `q` و `category` می‌مانند چون محتوا را
 * عوض می‌کنند. همین الگوریتم در سرور (`server/head.mjs`) هم پیاده شده و این
 * تست برابری دو طرف را می‌سنجد.
 */

describe('canonicalPath', () => {
  it('پارامترهای صفحه‌بندی را حذف می‌کند', () => {
    expect(canonicalPath('/news?cursor=eyJpZCI6MX0')).toBe('/news')
    expect(canonicalPath('/jobs?cursor=abc&limit=50')).toBe('/jobs')
    expect(canonicalPath('/classifieds?offset=20&page=3')).toBe('/classifieds')
    expect(canonicalPath('/businesses?limit=20&cursor=x')).toBe('/businesses')
  })

  it('فیلترهای واقعی را نگه می‌دارد و پارامترهای خالی را دور می‌ریزد', () => {
    expect(canonicalPath('/jobs?category=it')).toBe('/jobs?category=it')
    expect(canonicalPath('/news?category=migration&cursor=abc')).toBe('/news?category=migration')
    expect(canonicalPath('/jobs?q=')).toBe('/jobs')
    expect(canonicalPath('/jobs?q=&cursor=abc')).toBe('/jobs')
  })

  it('ترتیب پارامترها دو canonical نمی‌سازد', () => {
    expect(canonicalPath('/jobs?q=sjukskoterska&category=health')).toBe(
      canonicalPath('/jobs?category=health&q=sjukskoterska'),
    )
    expect(canonicalPath('/jobs?q=b&category=a')).toBe('/jobs?category=a&q=b')
  })

  it('اسلش انتهایی، قطعه و مقادیر کدگذاری‌شده را درست می‌کند', () => {
    expect(canonicalPath('/news/')).toBe('/news')
    expect(canonicalPath('/')).toBe('/')
    expect(canonicalPath('/news?cursor=x#top')).toBe('/news')
    expect(canonicalPath('/')).toBe('/')
    expect(canonicalPath('/?cursor=x')).toBe('/')
    expect(canonicalPath('/jobs?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1')).toBe(
      '/jobs?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1',
    )
  })

  it('مسیر تمیز فهرست canonical خودش می‌ماند (صفحهٔ اول و صفحهٔ عمیق یکی)', () => {
    const firstPage = canonicalPath('/news?category=economy')
    for (const cursor of ['abc', 'eyJwIjoyfQ', 'zzz']) {
      expect(canonicalPath(`/news?category=economy&cursor=${cursor}`)).toBe(firstPage)
    }
  })

  it('پارامترهای ردیابی و cache-buster (utm_*, fbclid, gclid, _cb) در سرور و کلاینت حذف می‌شوند', () => {
    const cases: Array<[string, string]> = [
      ['/news?utm_source=telegram&utm_medium=social', '/news'],
      ['/jobs?category=it&fbclid=abc123&gclid=xyz&_cb=1700000000', '/jobs?category=it'],
      ['/classifieds?priceType=fixed&msclkid=99&mc_cid=1&mc_eid=2', '/classifieds?priceType=fixed'],
    ]
    for (const [input, expected] of cases) {
      expect(canonicalPath(input)).toBe(expected)
      expect(cleanPagePath(input)).toBe(expected)
    }
  })
})

/**
 * صفحهٔ نتیجهٔ جست‌وجو (`?q=`) محتوای نازک است: canonical خودش را نگه می‌دارد
 * (تا خودش را تکرار نکند) ولی `noindex, follow` می‌گیرد. فیلتر دسته بدون
 * جست‌وجو ایندکس‌پذیر می‌ماند. همین شرط باید در SSR و کلاینت یکی باشد، وگرنه
 * HTML اولیه ایندکس‌پذیر و ناوبری SPA noindex (یا برعکس) می‌شود.
 */
describe('noindex صفحهٔ نتیجهٔ جست‌وجو', () => {
  const searchUrls = [
    '/news?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1',
    '/jobs?q=sjukskoterska&category=health',
    '/classifieds?cursor=abc&q=sofa',
    '/businesses?q=%D8%B1%D8%B3%D8%AA%D9%88%D8%B1%D8%A7%D9%86',
  ]
  const indexableUrls = [
    '/news',
    '/news?category=migration',
    '/jobs?q=',
    '/classifieds?category=furniture',
    '/businesses?category=services&cursor=abc',
  ]

  it('سرور و کلاینت یک قاعده دارند', () => {
    for (const url of [...searchUrls, ...indexableUrls]) {
      expect(serverIsSearchResultPath(url)).toBe(isSearchResultPath(url))
    }
  })

  it('SSR برای `?q=` ربات را می‌بندد ولی canonical را نگه می‌دارد', () => {
    for (const url of searchUrls) {
      const tags = headTagsHtml(
        { meta: { title: 'فهرست', description: 'توضیح', type: 'website' }, status: 200, jsonLd: [] },
        { origin: 'https://hamvatan.se', url },
      )
      expect(tags).toContain('<meta name="robots" content="noindex, follow">')
      // canonical شامل q می‌ماند (canonicalPath عمداً آن را نگه می‌دارد)؛
      // `&` در attribute به `&amp;` تبدیل می‌شود، پس همان شکل مقایسه می‌شود.
      const canonical = cleanPagePath(url).replaceAll('&', '&amp;')
      expect(tags).toContain(`<link rel="canonical" href="https://hamvatan.se${canonical}">`)
    }
  })

  it('کلاینت هم همان robots را می‌دهد (صفر اختلاف با SSR)', () => {
    for (const url of [...searchUrls, ...indexableUrls]) {
      const tags = headTagsHtml(
        { meta: { title: 'فهرست', description: 'توضیح', type: 'website' }, status: 200, jsonLd: [] },
        { origin: 'https://hamvatan.se', url },
      )
      const client = pageHeadTags({
        title: 'فهرست',
        description: 'توضیح',
        path: url,
        type: 'website',
        origin: 'https://hamvatan.se',
      })
      const clientRobots = client.find((tag) => tag.kind === 'meta' && tag.name === 'robots')
      const clientValue = clientRobots?.kind === 'meta' ? clientRobots.content : null

      expect(clientValue).toBe(
        tags.includes('content="noindex, follow"')
          ? 'noindex, follow'
          : 'index, follow, max-image-preview:large',
      )
    }
  })

  it('فیلتر دسته و صفحه‌بندی بدون جست‌وجو ایندکس‌پذیر می‌ماند', () => {
    for (const url of indexableUrls) {
      const tags = headTagsHtml(
        { meta: { title: 'فهرست', description: 'توضیح', type: 'website' }, status: 200, jsonLd: [] },
        { origin: 'https://hamvatan.se', url },
      )
      expect(tags).toContain('<meta name="robots" content="index, follow, max-image-preview:large">')
    }
  })
})

describe('client ↔ SSR canonical parity', () => {
  const urls = [
    '/news',
    '/news/',
    '/news?cursor=abc',
    '/news?category=migration&cursor=abc',
    '/jobs?limit=50&cursor=eyJpZCI6MX0',
    '/jobs?q=&cursor=x',
    '/classifieds?category=furniture&q=sofa&cursor=abc',
    '/jobs?q=sjukskoterska&category=health',
    '/',
    '/?cursor=x',
    '/jobs/stockholm/it',
    '/news?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1',
  ]

  for (const url of urls) {
    it(`${url} → همان canonical در سرور و کلاینت`, () => {
      expect(cleanPagePath(url)).toBe(canonicalPath(url))
    })
  }

  it('canonical واقعی head هم یکی است و هیچ cursor ندارد', () => {
    const url = '/news?cursor=abc&category=migration'
    const tags = headTagsHtml(
      {
        meta: { title: 'اخبار', description: 'اخبار سوئد به فارسی', type: 'website' },
        status: 200,
        jsonLd: [],
      },
      { origin: 'https://hamvatan.se', url },
    )
    const clientTags = pageHeadTags({
      title: 'اخبار',
      description: 'اخبار سوئد به فارسی',
      path: url,
      type: 'website',
      origin: 'https://hamvatan.se',
    })

    const extract = (list: typeof clientTags) => {
      const canonical = list.find((tag) => tag.kind === 'link' && tag.rel === 'canonical')
      const ogUrl = list.find((tag) => tag.kind === 'meta' && tag.name === 'og:url')
      return {
        canonical: canonical && canonical.kind === 'link' ? canonical.href : null,
        ogUrl: ogUrl && ogUrl.kind === 'meta' ? ogUrl.content : null,
      }
    }

    expect(extract(clientTags)).toEqual({
      canonical: 'https://hamvatan.se/news?category=migration',
      ogUrl: 'https://hamvatan.se/news?category=migration',
    })
    expect(tags).toContain('<link rel="canonical" href="https://hamvatan.se/news?category=migration">')
    expect(tags).toContain('<meta property="og:url" content="https://hamvatan.se/news?category=migration">')
    expect(tags).not.toContain('cursor')
  })
})
