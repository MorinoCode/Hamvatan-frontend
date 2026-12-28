import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { ApiError } from '@/services/apiClient'
import { fetchBusinessItem } from '@/services/businessesService'
import { fetchNewsItem } from '@/services/newsService'
import { movedListingPath } from '@/lib/slugMoved'
import { prefetchRoute } from '@/lib/ssrPrefetch'

/**
 * نشانی قدیمیِ محتوایی که اسلاگش عوض شده.
 *
 * slug خبر/کسب‌وکار در پنل قابل ویرایش است؛ بدون ریدایرکت، هر ویرایش یعنی ۴۰۴
 * برای همهٔ لینک‌هایی که در دنیای بیرون وجود دارند. API مقصد را در
 * `details.movedTo` می‌فرستد و SSR باید از آن **۳۰۱ دائمی** بسازد (نه ۲۰۲/۳۰۲
 * و نه ۴۰۴). این تست هم قرارداد داده را می‌سنجد و هم سیم‌کشی SSR→origin را.
 */

// فقط همان دو فراخوان صفحهٔ جزئیات جایگزین می‌شود؛ بقیهٔ صادرات سرویس دست‌نخورده
// می‌مانند تا هوک‌های دیگر (که از همین ماژول می‌خوانند) نشکنند.
vi.mock('@/services/newsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/newsService')>()),
  fetchNewsItem: vi.fn(),
}))
vi.mock('@/services/businessesService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/businessesService')>()),
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({ fetchAdsBoard: vi.fn(async () => []) }))

const moved = (movedTo: string) =>
  new ApiError('این خبر نشانی تازه‌ای دارد', {
    status: 404,
    code: 'moved',
    details: { movedTo },
  })

describe('movedListingPath', () => {
  it('مسیر مقصد را از خطای ۴۰۴ می‌خواند', () => {
    expect(movedListingPath(moved('/news/new-slug'))).toBe('/news/new-slug')
    // در وضعیت hydrate‌شدهٔ SSR خطا شیء ساده است، نه ApiError.
    expect(movedListingPath({ status: 404, details: { movedTo: '/businesses/b' } })).toBe(
      '/businesses/b',
    )
  })

  it('هر چیز دیگری را رد می‌کند', () => {
    expect(movedListingPath(null)).toBeNull()
    expect(movedListingPath({ status: 410, details: { movedTo: '/news/a' } })).toBeNull()
    expect(movedListingPath({ status: 404, details: {} })).toBeNull()
    expect(movedListingPath({ status: 404, details: { movedTo: 'https://evil.test/x' } })).toBeNull()
    // پروتکل‌نسبی و بک‌اسلش نباید به هدر Location برسند.
    expect(movedListingPath({ status: 404, details: { movedTo: '//evil.test/x' } })).toBeNull()
    expect(movedListingPath({ status: 404, details: { movedTo: '/\\evil' } })).toBeNull()
  })
})

describe('SSR: ۳۰۱ برای نشانی قدیمی', () => {
  beforeEach(() => {
    vi.mocked(fetchNewsItem).mockReset()
    vi.mocked(fetchBusinessItem).mockReset()
  })

  it('خبر: مقصد همان نشانی فعلی و کد ریدایرکت ۳۰۱ است', async () => {
    vi.mocked(fetchNewsItem).mockRejectedValue(moved('/news/new-slug'))

    const result = await prefetchRoute(new QueryClient(), '/news/old-slug')

    expect(result.redirect).toBe('/news/new-slug')
    expect(result.redirectStatus).toBe(301)
    expect(result.canonicalPath).toBeNull()
  })

  it('نسخهٔ سوئدی زبان خودش را نگه می‌دارد', async () => {
    vi.mocked(fetchNewsItem).mockRejectedValue(moved('/news/new-slug'))

    const result = await prefetchRoute(new QueryClient(), '/news/old-slug/sv')

    expect(result.redirect).toBe('/news/new-slug/sv')
    expect(result.redirectStatus).toBe(301)
  })

  it('کسب‌وکار: همان قاعده', async () => {
    vi.mocked(fetchBusinessItem).mockRejectedValue(moved('/businesses/new-slug'))

    const result = await prefetchRoute(new QueryClient(), '/businesses/old-slug')

    expect(result.redirect).toBe('/businesses/new-slug')
    expect(result.redirectStatus).toBe(301)
  })

  it('خبر ناموجود (بدون movedTo) همان ۴۰۴ بدون ریدایرکت می‌ماند', async () => {
    vi.mocked(fetchNewsItem).mockRejectedValue(
      new ApiError('این خبر پیدا نشد', { status: 404, code: 'not_found' }),
    )

    const result = await prefetchRoute(new QueryClient(), '/news/missing')

    expect(result.status).toBe(404)
    expect(result.redirect).toBeUndefined()
    expect(result.canonicalPath).toBeNull()
  })
})

describe('origin: کد ریدایرکت از SSR خوانده می‌شود', () => {
  it('۳۰۱ فقط وقتی ریدایرکت دائمی است و پیش‌فرض همان ۳۰۲ می‌ماند', () => {
    const server = readFileSync('server/ssrEngine.mjs', 'utf8')
    const start = server.indexOf('if (result.redirect')
    const ssrRedirectBlock = start >= 0 ? server.slice(start, start + 400) : ''

    expect(ssrRedirectBlock).toContain("status: result.redirectStatus === 301 ? 301 : 302")
    // ریدایرکت `/sv` بدون ترجمه عمداً ۳۰۲ است و نباید ۳۰۱ شود.
    expect(ssrRedirectBlock).not.toContain('status: 301,')
  })

  it('entry-server فیلد redirectStatus را از دست نمی‌دهد', () => {
    // سرور فقط فیلدهای گسسته‌شده را می‌بیند؛ اگر این یکی destructure نشود،
    // ۳۰۱ بی‌صدا به ۳۰۲ تبدیل می‌شود (دقیقاً همان باگی که در smoke دیده شد).
    const entry = readFileSync('src/entry-server.tsx', 'utf8')

    expect(entry).toContain('redirectStatus }')
    expect(entry).toContain('redirectStatus,')
  })
})
