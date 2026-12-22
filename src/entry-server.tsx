import { QueryClient, QueryClientProvider, dehydrate } from '@tanstack/react-query'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import App from '@/App'
import { pageSourceFor, preloadRoute } from '@/config/pages'
import { prefetchRoute, type SsrMeta } from '@/lib/ssrPrefetch'
import type { JsonLdNode } from '@/lib/structuredData'
import { setApiBaseUrl } from '@/services/apiClient'

/**
 * نقطهٔ ورود رندر سمت سرور. خروجی HTML + وضعیت کش React Query است تا کلاینت
 * بتواند بدون درخواست دوباره و بدون پرش، همان درخت را hydrate کند.
 *
 * `server/origin.mjs` این ماژول را از `dist-ssr/entry-server.js` می‌خواند.
 * (کش HTTP همان مسیرها در همان سرور است؛ SSR لایهٔ اول است، کش لایهٔ دوم.)
 */

export interface RenderResult {
  html: string
  /** JSON وضعیت کش کوئری‌ها برای hydrate سمت کلاینت */
  state: string
  meta: SsrMeta
  /** داده ساختاریافتهٔ همان مسیر؛ `server/origin.mjs` آن را در <head> می‌گذارد. */
  jsonLd: JsonLdNode[]
  /** کد HTTP صفحه؛ مثلاً ۴۱۰ برای آگهی منقضی. پیش‌فرض origin برابر ۲۰۰ است. */
  status?: number
  /**
   * canonical تمیز صفحه‌های دسته×شهر و نسخهٔ سوئدی خبر؛ بقیه همان URL درخواست.
   * `null` یعنی پاسخ اصلاً canonical نمی‌گیرد (صفحهٔ ۴۰۴).
   */
  canonicalPath?: string | null
  /**
   * مقصد ریدایرکت: نشانی تازهٔ خبر/کسب‌وکار با اسلاگ عوض‌شده (۳۰۱) یا `/sv`
   * بدون ترجمه (۳۰۲)؛ بقیهٔ صفحه‌ها ندارند.
   */
  redirect?: string
  /** کد ریدایرکت؛ پیش‌فرض ۳۰۲. بدون این فیلد، ۳۰۱ در مرز SSR گم می‌شود. */
  redirectStatus?: 301 | 302
  /** زبان صفحه (og:locale)؛ فقط خبر می‌تواند sv باشد. */
  locale?: 'fa' | 'sv'
  /** نسخه‌های زبانی برای <link rel="alternate">؛ origin نشانی مطلق می‌سازد. */
  alternates?: Array<{ hreflang: string; path: string }>
  /** صفحهٔ بدون محتوای هم‌زبان ایندکس نشود. */
  noindex?: boolean
  /** مسیر ماژول صفحه در مانیفست بیلد برای لینک CSS مسیر پیش از first paint. */
  pageFile?: string
  renderMs: number
}

export async function render(
  url: string,
  apiBaseUrl?: string,
  siteOrigin = '',
): Promise<RenderResult> {
  // سرویس‌ها یک نمونهٔ axios مشترک دارند؛ روی سرور آدرس نسبی `/api` معنا ندارد.
  if (apiBaseUrl) setApiBaseUrl(apiBaseUrl)

  const startedAt = Date.now()
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 0,
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
      },
    },
  })

  const { meta, jsonLd, status, canonicalPath, locale, alternates, noindex, redirect, redirectStatus } =
    await prefetchRoute(queryClient, url, siteOrigin)
  const routePathname = new URL(url, 'http://ssr.local').pathname
  await preloadRoute(routePathname)

  const html = renderToString(
    <QueryClientProvider client={queryClient}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </QueryClientProvider>,
  )

  return {
    html,
    // بستهٔ موفق `expired` هم dehydrate می‌شود تا کلاینت در اولین رندر همان
    // صفحهٔ منقضی را ببیند (بدون hydration mismatch و بدون درخواست دوباره).
    state: JSON.stringify(dehydrate(queryClient)),
    meta,
    jsonLd,
    status,
    canonicalPath,
    locale,
    alternates,
    noindex,
    redirect,
    redirectStatus,
    pageFile: status === 404 ? pageSourceFor('/__not-found__') : pageSourceFor(routePathname),
    renderMs: Date.now() - startedAt,
  }
}
