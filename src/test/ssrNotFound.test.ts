import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { preloadRoute } from '@/config/pages'
import { prefetchRoute } from '@/lib/ssrPrefetch'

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
