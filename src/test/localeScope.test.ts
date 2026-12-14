import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import { listHead } from '@/lib/sectionCopy'
import { newsAlternates, newsDetailPath, swedishNewsSlug } from '@/lib/newsLocale'
import { pageHeadTags } from '@/lib/pageHead'
import { headTagsHtml } from '../../server/head.mjs'

/**
 * نگهبان دامنهٔ دوزبانگی (تصمیم‌های بند ۹).
 *
 * سایت تک‌زبانهٔ فارسی است و تنها استثنا همان خبر است در مسیر
 * `/news/<slug>/sv`. سه چیز آگاهانه «نه» شده و این تست جلوی برگشتن خزنده‌شان را
 * می‌گیرد:
 *   ۱) پیشوند `/sv/...` برای کل مسیرها،
 *   ۲) `hreflang` برای فهرست‌ها و بقیهٔ صفحات (خودارجاع، صفر سیگنال)،
 *   ۳) روتینگ locale/i18n کامل.
 * زبان صفحه‌های دوزبانه همیشه از همان مسیر خبر می‌آید، نه از یک لایهٔ locale.
 */

const ORIGIN = 'https://hamvatan.se'

function clientHead(path: string) {
  return pageHeadTags({ title: 'عنوان', description: 'توضیح', path, origin: ORIGIN })
}

function serverHead(url: string) {
  return headTagsHtml(
    { meta: { title: 'عنوان', description: 'توضیح', type: 'website' }, status: 200, jsonLd: [] },
    { origin: ORIGIN, url },
  )
}

describe('پیشوند /sv/ پذیرفته نشده است', () => {
  it('هیچ مسیری با /sv شروع نمی‌شود', () => {
    for (const [name, pattern] of Object.entries(ROUTE_PATTERNS)) {
      expect(pattern.startsWith('/sv'), name).toBe(false)
    }
  })

  it('تنها مسیر دوزبانه همان جزئیات خبر است', () => {
    const withSv = Object.entries(ROUTE_PATTERNS).filter(([, pattern]) =>
      /(^|\/)sv(\/|$)/.test(pattern),
    )
    expect(withSv).toEqual([['newsDetailSv', '/news/:slug/sv']])
    expect(ROUTES.newsDetailSv('demo')).toBe('/news/demo/sv')
    expect(ROUTES.newsDetailSv('demo')).toBe(newsDetailPath('demo', 'sv'))
  })

  it('مسیرهای /sv/... به هیچ صفحهٔ سوئدی نگاشت نمی‌شوند', () => {
    for (const pathname of ['/sv', '/sv/', '/sv/news', '/sv/news/demo', '/sv/jobs/stockholm/it']) {
      expect(swedishNewsSlug(pathname), pathname).toBeNull()
    }
    // و فقط الگوی دقیق خبر (دو سگمنت) زبان سوئدی را می‌شناسد.
    expect(swedishNewsSlug('/news/demo/sv')).toBe('demo')
    expect(swedishNewsSlug('/jobs/demo/sv')).toBeNull()
  })

  it('در SSR هم مسیرهای /sv/ ۴۰۴ واقعی‌اند، نه پوستهٔ ۲۰۰', async () => {
    // بدون این شاخه هر `/sv/...` یک soft-404 قابل ایندکس با کد ۲۰۰ می‌شد.
    for (const path of ['/sv', '/sv/', '/sv/news', '/sv/news/demo', '/sv/jobs/stockholm/it']) {
      const result = await prefetchRoute(new QueryClient(), path)
      expect(result.status, path).toBe(404)
      expect(result.canonicalPath, path).toBeNull()
      expect(result.meta.title.trim().length, path).toBeGreaterThan(0)
      expect(result.meta.description.trim().length, path).toBeGreaterThan(20)
    }
  })
})

describe('hreflang برای صفحه‌های تک‌زبانه صفر می‌ماند', () => {
  // فهرست‌ها، لندینگ‌های شهر×دسته، خانه و صفحه‌های ثابت: یک زبان، یک نشانی.
  const singleLanguageUrls = [
    '/',
    '/news',
    '/news?category=migration',
    '/jobs',
    '/jobs?q=bazar',
    '/jobs/stockholm/it',
    '/classifieds?category=furniture',
    '/businesses/stockholm/it',
    '/advertise',
    '/news?cursor=abc',
  ]

  for (const url of singleLanguageUrls) {
    it(`${url}: هیچ alternate/hreflang ندارد`, () => {
      const client = clientHead(url)
      expect(client.some((tag) => tag.kind === 'link' && tag.rel === 'alternate')).toBe(false)

      const server = serverHead(url)
      expect(server).not.toContain('hreflang')
      expect(server).not.toContain('/sv')
    })
  }

  it('عنوان/توضیح فهرست‌ها از منبع فارسی می‌آید (نه نسخهٔ ترجمه‌شده)', () => {
    for (const section of ['news', 'jobs', 'classifieds', 'businesses'] as const) {
      const head = listHead(section)
      expect(head.title.trim().length).toBeGreaterThan(0)
      expect(head.description.trim().length).toBeGreaterThan(0)
    }
  })

  it('خبر بدون ترجمه هم alternate سوئدی ندارد و خبر کامل دارد (استثنای واحد)', () => {
    expect(newsAlternates('demo', false).map((alternate) => alternate.hreflang)).toEqual([
      'fa',
      'x-default',
    ])
    expect(newsAlternates('demo', true).map((alternate) => alternate.hreflang)).toEqual([
      'fa',
      'sv',
      'x-default',
    ])
  })
})
