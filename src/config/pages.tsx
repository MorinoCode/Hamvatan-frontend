import type { ComponentType } from 'react'

// هر صفحه یک تکهٔ جداگانه است، ولی برخلاف `React.lazy` این کمکی می‌تواند
// وقتی ماژول از قبل بارگذاری شده همگام رندر شود. React.lazy در *اولین* رندر
// همیشه suspend می‌کند؛ در hydration این یعنی HTML سرور دور ریخته می‌شود.
// بنابراین قبل از hydrateRoot همان مسیر را preload می‌کنیم و صفحه همگام
// رندر می‌شود؛ ناوبری بعدی داخل سایت همچنان Suspense/کد جدا دارد.

type PageModule = { default: ComponentType }
type PageLoader = () => Promise<PageModule>

export interface PageEntry {
  component: ComponentType
  load: PageLoader
}

const CHUNK_RELOAD_KEY = 'chunk-reload-at'

/**
 * خطای بارگذاری چانک: یک‌بار کل صفحه را تازه می‌کنیم تا مرورگر نسخهٔ جدید
 * فایل‌ها را بگیرد (آدرس همان صفحهٔ مقصد است). اگر کمتر از ۱۰ ثانیه پیش همین
 * کار شده بود، خطا را بالا می‌دهیم تا ErrorBoundary پیام نشان دهد، نه حلقهٔ
 * بی‌پایان رفرش.
 */
function reloadOnceForChunkError(error: unknown): void {
  if (typeof window === 'undefined') throw error
  const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0)
  if (Date.now() - last > 10_000) {
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
    window.location.reload()
    return
  }
  throw error
}

export function lazyPage(loader: PageLoader): PageEntry {
  let loaded: PageModule | null = null
  let pending: Promise<PageModule> | null = null

  let failed: unknown = null

  const load = (): Promise<PageModule> => {
    pending ??= loader().then(
      (module) => {
        loaded = module
        return module
      },
      (error: unknown) => {
        // چانک نیامد (سرور dev بعد از نصب پکیج یا دیپلوی تازه، نسخهٔ قدیمی را
        // دیگر ندارد). قبلاً promise ردشده برای همیشه می‌ماند و React با هر
        // رندر دوباره همان را suspend می‌کرد؛ چون ناوبری در transition است،
        // صفحهٔ قبلی می‌ماند و کلیک روی لینک «هیچ کاری نمی‌کرد». حالا تلاش
        // بعدی از نو بارگذاری می‌کند و خطا به Page می‌رسد.
        pending = null
        failed = error
        throw error
      },
    )
    return pending
  }

  function Page(props: Record<string, unknown>) {
    if (failed) {
      const error = failed
      failed = null
      reloadOnceForChunkError(error)
    }
    if (!loaded) throw load() // Suspense تا رسیدن چانک نمایش داده می‌شود.
    const Component = loaded.default
    return <Component {...props} />
  }

  return { component: Page, load }
}

export const PAGES = {
  home: lazyPage(() => import('@/pages/HomePage/HomePage')),
  news: lazyPage(() => import('@/pages/NewsPage/NewsPage')),
  newsDetail: lazyPage(() => import('@/pages/NewsDetailPage/NewsDetailPage')),
  jobs: lazyPage(() => import('@/pages/JobsPage/JobsPage')),
  jobCity: lazyPage(() => import('@/pages/JobsCityPage/JobsCityPage')),
  jobDetail: lazyPage(() => import('@/pages/JobDetailPage/JobDetailPage')),
  classifieds: lazyPage(() => import('@/pages/ClassifiedsPage/ClassifiedsPage')),
  classifiedDetail: lazyPage(() => import('@/pages/ClassifiedDetailPage/ClassifiedDetailPage')),
  businesses: lazyPage(() => import('@/pages/BusinessesPage/BusinessesPage')),
  businessCity: lazyPage(() => import('@/pages/BusinessesCityPage/BusinessesCityPage')),
  businessDetail: lazyPage(() => import('@/pages/BusinessDetailPage/BusinessDetailPage')),
  postAd: lazyPage(() => import('@/pages/PostAdPage/PostAdPage')),
  listingStatus: lazyPage(() => import('@/pages/ListingStatusPage/ListingStatusPage')),
  alertManage: lazyPage(() => import('@/pages/AlertManagePage/AlertManagePage')),
  advertise: lazyPage(() => import('@/pages/AdvertisePage/AdvertisePage')),
  advertiseStatus: lazyPage(() => import('@/pages/AdRequestStatusPage/AdRequestStatusPage')),
  login: lazyPage(() => import('@/pages/LoginPage/LoginPage')),
  signup: lazyPage(() => import('@/pages/SignupPage/SignupPage')),
  forgotPassword: lazyPage(() => import('@/pages/ForgotPasswordPage/ForgotPasswordPage')),
  resetPassword: lazyPage(() => import('@/pages/ResetPasswordPage/ResetPasswordPage')),
  verifyEmail: lazyPage(() => import('@/pages/VerifyEmailPage/VerifyEmailPage')),
  account: lazyPage(() => import('@/pages/AccountPage/AccountPage')),
  notFound: lazyPage(() => import('@/pages/NotFoundPage/NotFoundPage')),
} as const

// الگوها باید با `ROUTE_PATTERNS` هم‌خوان بمانند؛ فقط برای preload/hydration
// استفاده می‌شوند و مسیردهی واقعی همان <Routes> است.
const ROUTE_LOADERS: Array<[RegExp, PageEntry]> = [
  [/^\/$/, PAGES.home],
  [/^\/news\/category\/[^/]+\/?$/, PAGES.news],
  [/^\/news\/[^/]+\/sv\/?$/, PAGES.newsDetail],
  [/^\/news\/[^/]+\/?$/, PAGES.newsDetail],
  [/^\/news\/?$/, PAGES.news],
  [/^\/jobs\/[^/]+\/[^/]+\/?$/, PAGES.jobCity],
  [/^\/jobs\/[^/]+\/?$/, PAGES.jobDetail],
  [/^\/jobs\/?$/, PAGES.jobs],
  [/^\/classifieds\/[^/]+\/?$/, PAGES.classifiedDetail],
  [/^\/classifieds\/?$/, PAGES.classifieds],
  [/^\/businesses\/[^/]+\/[^/]+\/?$/, PAGES.businessCity],
  [/^\/businesses\/[^/]+\/?$/, PAGES.businessDetail],
  [/^\/businesses\/?$/, PAGES.businesses],
  [/^\/post-ad\/status\//, PAGES.listingStatus],
  [/^\/post-ad\/?$/, PAGES.postAd],
  [/^\/alerts\/[^/]+\/?$/, PAGES.alertManage],
  [/^\/advertise\/status(\/|$)/, PAGES.advertiseStatus],
  [/^\/advertise\/?$/, PAGES.advertise],
  [/^\/login\/?$/, PAGES.login],
  [/^\/signup\/?$/, PAGES.signup],
  [/^\/forgot-password\/?$/, PAGES.forgotPassword],
  [/^\/reset-password\/[^/]+\/?$/, PAGES.resetPassword],
  [/^\/reset-password\/?$/, PAGES.resetPassword],
  [/^\/verify-email\/[^/]+\/?$/, PAGES.verifyEmail],
  [/^\/verify-email\/?$/, PAGES.verifyEmail],
  [/^\/account\/?$/, PAGES.account],
]

/** چانک صفحهٔ همان مسیر را بارگذاری می‌کند (برای hydration و prefetch ناوبری). */
export function preloadRoute(pathname: string): Promise<unknown> {
  const match = ROUTE_LOADERS.find(([pattern]) => pattern.test(pathname))
  if (match) return match[1].load()
  // مسیر ناشناخته ← صفحهٔ ۴۰۴. بدون این، چانک ۴۰۴ در رندر سرور معلق می‌شود
  // و به‌جای ۴۰۴، پوستهٔ SPA با کد ۲۰۰ به خزنده می‌رسد (soft-404).
  return PAGES.notFound.load()
}
