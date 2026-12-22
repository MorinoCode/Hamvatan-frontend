import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { preloadRoute } from '@/config/pages'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import { headTagsHtml } from '../../server/head.mjs'

// نشانی ناشناخته نباید پوستهٔ SPA با کد ۲۰۰ باشد (soft-404 قابل ایندکس) و
// نباید هم رندر سرور روی Suspense بیفتد؛ هر دو مورد قبلاً رخ می‌داد.

describe('نشانی ناشناخته در SSR', () => {
  for (const path of ['/this-page-does-not-exist', '/news/typo/extra', '/foo/bar/baz']) {
    it(`«${path}» یک ۴۰۴ واقعی است، بدون canonical`, async () => {
      const result = await prefetchRoute(new QueryClient(), path)

      expect(result.status).toBe(404)
      expect(result.canonicalPath).toBeNull()
      expect(result.noindex).toBe(true)
      expect(result.jsonLd).toEqual([])
      expect(result.meta.title.trim().length).toBeGreaterThan(0)
      expect(result.meta.description.trim().length).toBeGreaterThan(20)
    })
  }

  it('چانک صفحهٔ ۴۰۴ برای مسیر ناشناخته از قبل بارگذاری می‌شود', async () => {
    // بدون این preload، رندر سرور روی Suspense متوقف می‌شد و به‌جای ۴۰۴ همان
    // پوستهٔ خالی با ۲۰۰ به خزنده می‌رسید.
    const module = (await preloadRoute('/this-page-does-not-exist')) as {
      default?: unknown
    }
    expect(typeof module.default).toBe('function')
  })
})

describe('تگ robots و تشخیص صفحهٔ جست‌وجو در head.mjs', () => {
  const countRobots = (html: string) =>
    (html.match(/<meta\s+name="robots"/g) ?? []).length

  it('برای هر نوع صفحه دقیقاً یک تگ robots می‌سازد', () => {
    const base = { meta: { title: 't', description: 'd', type: 'website' as const }, jsonLd: [] }

    const privateHtml = headTagsHtml({ ...base, noindex: true }, { origin: 'https://hamvatan.se', url: '/post-ad/status/tok' })
    expect(countRobots(privateHtml)).toBe(1)
    expect(privateHtml).toContain('<meta name="robots" content="noindex, nofollow">')

    const adStatusExact = headTagsHtml({ ...base, noindex: true }, { origin: 'https://hamvatan.se', url: '/advertise/status' })
    expect(countRobots(adStatusExact)).toBe(1)
    expect(adStatusExact).toContain('<meta name="robots" content="noindex, nofollow">')

    const adStatusSlash = headTagsHtml({ ...base, noindex: true }, { origin: 'https://hamvatan.se', url: '/advertise/status/' })
    expect(countRobots(adStatusSlash)).toBe(1)
    expect(adStatusSlash).toContain('<meta name="robots" content="noindex, nofollow">')

    const notFoundHtml = headTagsHtml({ ...base, status: 404, canonicalPath: null, noindex: true }, { origin: 'https://hamvatan.se', url: '/missing' })
    expect(countRobots(notFoundHtml)).toBe(1)
    expect(notFoundHtml).toContain('<meta name="robots" content="noindex, follow">')

    const goneHtml = headTagsHtml({ ...base, status: 410, canonicalPath: null }, { origin: 'https://hamvatan.se', url: '/jobs/old' })
    expect(countRobots(goneHtml)).toBe(1)
    expect(goneHtml).toContain('<meta name="robots" content="noindex, follow">')

    const indexableHtml = headTagsHtml({ ...base, status: 200 }, { origin: 'https://hamvatan.se', url: '/news' })
    expect(countRobots(indexableHtml)).toBe(1)
    expect(indexableHtml).toContain('<meta name="robots" content="index, follow, max-image-preview:large">')
  })

  it('/news/category/:slug?q=foo حتی با canonicalPath تمیز noindex, follow می‌ماند', () => {
    const html = headTagsHtml(
      {
        meta: { title: 'مهاجرت', description: 'دسته مهاجرت', type: 'website' },
        canonicalPath: '/news/category/migration',
        jsonLd: [],
      },
      { origin: 'https://hamvatan.se', url: '/news/category/migration?q=visa' },
    )
    expect(countRobots(html)).toBe(1)
    expect(html).toContain('<meta name="robots" content="noindex, follow">')
    expect(html).toContain('<link rel="canonical" href="https://hamvatan.se/news/category/migration">')
  })
})
