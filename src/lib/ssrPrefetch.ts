import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'

import {
  BUSINESS_CATEGORIES,
  CITIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
  findLabel,
} from '@/constants/categories'
import { PLACEMENT, type AdPlacement } from '@/constants/adPlacements'
import { adKeys } from '@/hooks/useAds'
import { businessKeys } from '@/hooks/useBusinesses'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { jobKeys } from '@/hooks/useJobs'
import { newsKeys } from '@/hooks/useNews'
import { detailCrumbs, landingCrumbs, type DetailKind } from '@/lib/detailCrumbs'
import { landingHead } from '@/lib/landingCopy'
import { canonicalPath, summarizeDescription } from '@/lib/pageHead'
import { coverPreload, type PreloadImage } from '@/lib/responsiveImage'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { homeHead, listHead } from '@/lib/sectionCopy'
import { expiredListingDetails } from '@/lib/listingExpiry'
import {
  NEWS_NOT_FOUND_HEAD,
  newsCopy,
  newsDetailPath,
  newsHead,
  swedishNewsSlug,
  type NewsLocale,
} from '@/lib/newsLocale'
import {
  PUBLIC_DEFAULT_PAGE_SIZE,
  PUBLIC_PAGE_SIZES,
  readListUrlState,
} from '@/lib/listUrlState'
import {
  latestNewsQuery,
  needsLatestFallback,
  pickRelatedNews,
  relatedNewsQuery,
} from '@/lib/relatedNews'
import { movedListingPath } from '@/lib/slugMoved'
import {
  absoluteUrl,
  breadcrumbNode,
  itemListNode,
  jobPostingNode,
  localBusinessNode,
  newsArticleNode,
  organizationNode,
  productOfferNode,
  websiteNode,
  type ItemListEntry,
  type JsonLdNode,
} from '@/lib/structuredData'
import { fetchAdsBoard } from '@/services/adsService'
import { fetchBusinesses, fetchBusinessItem } from '@/services/businessesService'
import {
  fetchClassifieds,
  fetchClassifiedItem,
  fetchSimilarClassifieds,
} from '@/services/classifiedsService'
import { fetchJobItem, fetchJobs, fetchSimilarJobs } from '@/services/jobsService'
import {
  fetchNews,
  fetchNewsCategories,
  fetchNewsItem,
  type NewsCategory,
} from '@/services/newsService'
import type { Business, Classified, CursorPage, Job, ListQuery, NewsItem } from '@/types'

/**
 * پیش‌بارگذاری دادهٔ همان URL قبل از رندر سمت سرور.
 *
 * کلیدها و پارامترها عیناً همان چیزی هستند که هوک‌های صفحه می‌سازند؛ وگرنه
 * hydration داده را پیدا نمی‌کند و صفحه دوباره از صفر لود می‌شود. اگر API
 * پاسخ ندهد، رندر با حالت «در حال دریافت» انجام می‌شود و کلاینت خودش
 * می‌گیرد — SSR هرگز باعث خطای صفحه نمی‌شود.
 */

export interface SsrMeta {
  title: string
  description: string
  type: 'website' | 'article' | 'profile'
  /** تصویر کاور خبر (نسبی)؛ سرور آن را برای og:image مطلق می‌کند. */
  image?: string
  /**
   * تصویری که بالای صفحه و eager رندر می‌شود (همین حالا LCP). سرور آن را با
   * `<link rel="preload" as="image">` جلوتر شروع می‌کند تا مرورگر منتظر پارس
   * مارک‌آپ نماند؛ srcset/sizes از همان `responsiveSources` می‌آید که
   * `<picture>` صفحه را می‌سازد.
   */
  preloadImage?: PreloadImage
}

/** متای سرصفحه + دادهٔ ساختاریافتهٔ همان صفحه (فهرست خالی = بدون JSON-LD). */
export interface SsrResult {
  meta: SsrMeta
  jsonLd: JsonLdNode[]
  /** کد HTTP صفحه (مثلاً ۴۱۰ برای آگهی منقضی)؛ پیش‌فرض ۲۰۰ است. */
  status?: number
  /**
   * canonical تمیز صفحه (بدون `?cursor=` و اسلش انتهایی)؛ پیش‌فرض همان URL است.
   * `null` یعنی این پاسخ اصلاً canonical نمی‌گیرد (صفحهٔ ۴۰۴).
   */
  canonicalPath?: string | null
  /** زبان صفحه برای `og:locale`؛ فقط خبر می‌تواند sv باشد. */
  locale?: NewsLocale
  /** نسخه‌های زبانی برای `<link rel="alternate">`؛ مسیر نسبی، origin مطلقش می‌کند. */
  alternates?: Array<{ hreflang: string; path: string }>
  /** صفحهٔ نسخهٔ سوئدی بدون متن سوئدی محتوای تکراری است و ایندکس نمی‌شود. */
  noindex?: boolean
  /** مسیر مطلق برای ۳۰۲ (مثل `/sv` بدون ترجمه)؛ بقیهٔ صفحه‌ها ندارند. */
  redirect?: string
  /**
   * کد ریدایرکت: ۳۰۱ برای اسلاگ عوض‌شده (دائمی؛ اعتبار بک‌لینک) و ۳۰۲ برای
   * حالت گذرا (`/sv` بدون ترجمه). پیش‌فرض ۳۰۲ است.
   */
  redirectStatus?: 301 | 302
}

// همان متنی که <head> کلاینتی هم به‌عنوان توضیح پیش‌فرض برمی‌گرداند.
const DEFAULT_DESCRIPTION = SITE_DESCRIPTION

const PREFETCH_TIMEOUT_MS = 1500
// اندازهٔ صفحه و مجموعهٔ مجاز از قرارداد مشترک می‌آید (همان چیزی که
// `useListUrlState`/`Pagination` می‌خوانند)؛ وگرنه کلید کوئری سرور با کلاینت
// فرق می‌کند و hydration صفحهٔ دیگری را نشان می‌دهد.

function withinTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('ssr prefetch timeout')), PREFETCH_TIMEOUT_MS)
    timer.unref?.()
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/**
 * دسته‌های ایندکس‌پذیر از بخش دادهٔ نقشهٔ سایت — تنها منبع مجاز آرشیو.
 * خطا این‌جا بی‌صدا به فهرست خالی تبدیل می‌شود (مثل بقیهٔ prefetchها)؛ نتیجه‌اش
 * ۴۰۴ است نه صفحهٔ خالی ۲۰۰، پس در همان حالت هم نقشه و صفحه اختلاف ندارند.
 */
async function prefetchNewsCategories(queryClient: QueryClient): Promise<NewsCategory[]> {
  await prefetch(queryClient, newsKeys.categories(), () => fetchNewsCategories())
  return cachedNewsCategories(queryClient)
}

/** همان فهرست، بی‌درخواست تازه؛ فقط خواندن کش همان رندر. */
function cachedNewsCategories(queryClient: QueryClient): NewsCategory[] {
  return queryClient.getQueryData<NewsCategory[]>(newsKeys.categories()) ?? []
}

async function prefetch(
  queryClient: QueryClient,
  queryKey: readonly unknown[] | (() => readonly unknown[]),
  queryFn: () => Promise<unknown>,
) {
  try {
    const resolvedKey = typeof queryKey === 'function' ? queryKey() : queryKey
    await queryClient.prefetchQuery({
      queryKey: resolvedKey,
      queryFn: () => withinTimeout(queryFn()),
      retry: false,
    })
  } catch {
    // عمداً بی‌صدا: صفحه با اسکلت/حالت خالی رندر می‌شود و کلاینت دوباره می‌گیرد.
  }
}

// یک درخواست برای همهٔ جایگاه‌ها با کلیدهای تکی `adKeys.board(placement)` که
// `useAds` مصرف می‌کند (به‌علاوهٔ کلید کامل) تا در hydration از SSR هیچ درخواست
// تکراری و اسکلت ۱۶۴px موقت بین SSR و کلاینت ساخته نشود.
async function prefetchAds(queryClient: QueryClient) {
  const allPlacements = Object.values(PLACEMENT) as AdPlacement[]
  try {
    const board = await withinTimeout(fetchAdsBoard())
    queryClient.setQueryData(adKeys.board(allPlacements), board)
    for (const placement of allPlacements) {
      queryClient.setQueryData(adKeys.board(placement), {
        [placement]: board?.[placement] ?? null,
      })
    }
  } catch {
    // عمداً بی‌صدا؛ کلاینت خودش دوباره تلاش می‌کند.
  }
}

function listQuery(
  search: URLSearchParams,
  defaultLimit = PUBLIC_DEFAULT_PAGE_SIZE,
  sizes: number[] = PUBLIC_PAGE_SIZES,
): ListQuery {
  // همان قرارداد URL صفحه‌بندی هوک: فقط cursor + مسیر صفحه‌های قبل.
  const state = readListUrlState(search, { defaultLimit, sizes, mode: 'cursor' })
  const category = search.get('category') ?? ''
  // همان نرمال‌سازی صفحه: عبارت یک‌نویسه‌ای فرستاده نمی‌شود تا کلید SSR با کلید
  // کلاینت یکی بماند (وگرنه hydration دوباره درخواست می‌دهد).
  const q = (search.get('q') ?? '').trim()
  return {
    category: category || undefined,
    limit: state.limit,
    cursor: state.cursor ?? undefined,
    q: q.length >= 2 ? q : undefined,
  }
}

function landingQuery(
  search: URLSearchParams,
  city: string,
  category: string,
  defaultLimit = PUBLIC_DEFAULT_PAGE_SIZE,
  sizes: number[] = PUBLIC_PAGE_SIZES,
): ListQuery {
  const state = readListUrlState(search, { defaultLimit, sizes, mode: 'cursor' })
  return {
    city,
    category,
    limit: state.limit,
    cursor: state.cursor ?? undefined,
    // شمارش واقعی فقط صفحه‌های دسته×شهر را می‌سازد؛ همان کلید کلاینت.
    includeTotal: true,
  }
}

/**
 * ItemList یک صفحهٔ فهرست؛ اگر فهرست خالی باشد هیچ گره‌ای ساخته نمی‌شود (صفحهٔ
 * بدون محتوا داده ساختگی نمی‌گیرد).
 */
function listJsonLd(
  origin: string,
  pathname: string,
  name: string,
  entries: ItemListEntry[],
): JsonLdNode[] {
  const node = itemListNode(name, absoluteUrl(origin, pathname), entries)
  return node ? [node] : []
}

/** کارت‌های خبر همان صفحه → آیتم‌های ItemList (نشانی مطلق + تیتر). */
function newsEntries(origin: string, page: CursorPage<NewsItem> | undefined): ItemListEntry[] {
  return (page?.items ?? []).map((item) => ({
    url: absoluteUrl(origin, ROUTES.newsDetail(item.slug)),
    name: item.title,
  }))
}

function genericMeta(title: string, description?: string): SsrMeta {
  // همهٔ فراخوانی‌ها عنوان دارند؛ شاخهٔ «بدون عنوان» مرده بود و حذف شد.
  return {
    title,
    description: description ?? DEFAULT_DESCRIPTION,
    type: 'website',
  }
}

/** مسیر عادی‌شده بدون اسلش انتهایی، برای مقایسه با الگوهای مسیر. */
function normalize(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

const NUMERIC_ID_PATTERN = /^\d+$/

const DETAIL_PATTERN = /^\/(news|jobs|classifieds|businesses)\/([^/]+)$/
// آرشیو موضوعی خبر: `/news/category/<slug>`. سه سگمنت است، پس با الگوی
// جزئیات (دو سگمنت) قابل اشتباه نیست.
const NEWS_CATEGORY_PATTERN = /^\/news\/category\/([^/]+)$/
const LANDING_PATTERN = /^\/(jobs|businesses)\/([^/]+)\/([^/]+)$/

export async function prefetchRoute(
  queryClient: QueryClient,
  rawUrl: string,
  origin = '',
): Promise<SsrResult> {
  const url = new URL(rawUrl, 'http://ssr.local')
  const pathname = normalize(url.pathname)
  const search = url.searchParams

  // پیشوند `/sv/...` عمداً مسیر نیست (تصمیم بند ۹): تنها نشانی سوئدی همان
  // `/news/<slug>/sv` است. بدون این شاخه، هر `/sv/...` پوستهٔ SPA با کد ۲۰۰
  // برمی‌گرداند — یک soft-404 قابل ایندکس برای نشانی‌ای که معنایی ندارد.
  if (pathname === '/sv' || pathname.startsWith('/sv/')) {
    return {
      meta: genericMeta(
        'صفحه پیدا نشد',
        'این نشانی وجود ندارد؛ نسخهٔ سوئدی فقط برای همان خبر در /news/<slug>/sv ساخته می‌شود.',
      ),
      status: 404,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname === '/') {
    await Promise.all([
      prefetchNewsCategories(queryClient),
      prefetch(queryClient, newsKeys.list({ limit: 5 }), () => fetchNews({ limit: 5 })),
      prefetch(queryClient, jobKeys.list({ limit: 3 }), () => fetchJobs({ limit: 3 })),
      prefetch(queryClient, classifiedKeys.list({ limit: 3 }), () => fetchClassifieds({ limit: 3 })),
      prefetch(queryClient, businessKeys.list({ limit: 4 }), () => fetchBusinesses({ limit: 4 })),
      prefetchAds(queryClient),
    ])
    const head = homeHead()
    // صفحهٔ اصلی موجودیت برند را تثبیت می‌کند: WebSite (+ SearchAction روی q
    // واقعی سایت) و Organization با `@id` ثابت که بقیهٔ صفحه‌ها به آن ارجاع
    // می‌دهند. هر دو فقط از صفحهٔ خانه می‌آیند تا تکرار داده ساختاریافته
    // در هر صفحه ایجاد نشود.
    return {
      meta: {
        ...genericMeta(head.title, head.description),
        preloadImage: {
          href: '/hero-poster.webp',
          srcSet: '/hero-poster-640.webp 640w, /hero-poster.webp 960w',
          sizes: '(max-width: 700px) 100vw, 960px',
          type: 'image/webp',
        },
      },
      jsonLd: [websiteNode(origin), organizationNode(origin)],
    }
  }

  // فهرست دستهٔ خبر یک‌بار برای هر رندر گرفته می‌شود: کارت‌ها، پابرگ، صفحهٔ ۴۰۴
  // و JSON-LD همه برچسب را از همین داده می‌خوانند (نه از ثابت کد). یک کوئری
  // سبک و همان کلید کلاینت است، پس HTML اولیه و hydration یکی می‌مانند.
  await prefetchNewsCategories(queryClient)

  const newsCategoryMatch = pathname.match(NEWS_CATEGORY_PATTERN)
  if (newsCategoryMatch) {
    let slug = newsCategoryMatch[1]
    try {
      slug = decodeURIComponent(slug)
    } catch {
      // نشانی بدشکل؛ همان مقدار خام بررسی می‌شود و در نبود تطبیق ۴۰۴ می‌گیرد.
    }
    // همان مجموعه‌ای که `news-categories.xml` منتشر می‌کند؛ منبع، دیتابیس است.
    const category = cachedNewsCategories(queryClient).find((entry) => entry.slug === slug)
    if (!category) {
      // دستهٔ ناشناخته یا بی‌خبر صفحهٔ محتوایی نیست و نباید ۲۰۰ با فهرست خالی
      // برگرداند؛ نقشه هم همین دسته‌ها را دارد، پس دو طرف یکی می‌مانند.
      return {
        meta: genericMeta(
          'این دستهٔ خبر پیدا نشد',
          'دستهٔ درخواستی وجود ندارد؛ فهرست کامل اخبار را ببینید.',
        ),
        status: 404,
        canonicalPath: null,
        noindex: true,
        jsonLd: [],
      }
    }
    // همان کوئری/کلید کلاینت (`useNewsList`) — با دستهٔ مسیر، نه query string.
    const params: ListQuery = { ...listQuery(search), category: category.slug }
    await Promise.all([
      prefetch(queryClient, newsKeys.list(params), () => fetchNews(params)),
      prefetchAds(queryClient),
    ])
    const head = listHead('news', category.name)
    const categoryNews = queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(params))
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: listJsonLd(origin, pathname, head.title, newsEntries(origin, categoryNews)),
      // canonical همان مسیر مسیرمحور است، بدون `?cursor=`/`?q=`: آرشیو دسته یک
      // نشانی واحد دارد و نسخه‌های صفحه‌بندی‌شده به همان اشاره می‌کنند.
      canonicalPath: pathname,
    }
  }

  if (pathname === '/news') {
    // نشانی قدیمی `?category=` → آرشیو مسیرمحور، ۳۰۱ دائمی. بدون این، همان
    // دسته دو نشانی ایندکس‌پذیر داشت (فیلتر فهرست و آرشیو) و سیگنال‌های سئو
    // بین‌شان تقسیم می‌شد. بقیهٔ پارامترها (`q`, `limit`, `cursor`) منتقل می‌شوند.
    const legacyCategory = (search.get('category') ?? '').trim()
    if (legacyCategory) {
      // فقط آرشیوهای واقعی (همان مجموعهٔ نقشه) مسیر می‌گیرند؛ بقیه به فهرست کامل.
      const known = cachedNewsCategories(queryClient).some(
        (entry) => entry.slug === legacyCategory,
      )
      const rest = new URLSearchParams(search)
      rest.delete('category')
      rest.delete('cursor')
      rest.delete('trail')
      rest.delete('page')
      const query = rest.toString()
      const target = known ? ROUTES.news(legacyCategory) : ROUTES.news()
      const head = listHead('news', known ? findLabel(NEWS_CATEGORIES, legacyCategory) : null)
      return {
        meta: genericMeta(head.title, head.description),
        jsonLd: [],
        redirect: query ? `${target}?${query}` : target,
        redirectStatus: 301,
        canonicalPath: target,
      }
    }

    const params = listQuery(search)
    await Promise.all([
      prefetch(queryClient, newsKeys.list(params), () => fetchNews(params)),
      prefetchAds(queryClient),
    ])
    // مسیر `?category=` بالاتر به آدرس مسیرمحور ریدایرکت می‌شود، پس اینجا
    // category همیشه خالی است؛ شاخهٔ برچسب دسته مرده بود.
    const head = listHead('news', null)
    const news = queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(params))
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: listJsonLd(origin, pathname, head.title, newsEntries(origin, news)),
    }
  }

  if (pathname === '/jobs') {
    const city = (search.get('city') ?? '').trim() || undefined
    const params = { ...listQuery(search), ...(city ? { city } : {}) }
    await Promise.all([
      prefetch(queryClient, jobKeys.list(params), () => fetchJobs(params)),
      prefetchAds(queryClient),
    ])
    const head = listHead(
      'jobs',
      (params.category ? findLabel(JOB_CATEGORIES, params.category) : '') || null,
    )
    const jobs = queryClient.getQueryData<CursorPage<Job>>(jobKeys.list(params))
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: listJsonLd(
        origin,
        canonicalPath(`${pathname}${url.search}`),
        head.title,
        (jobs?.items ?? []).map((job) => ({
          url: absoluteUrl(origin, ROUTES.jobDetail(job.slug)),
          name: job.title,
        })),
      ),
    }
  }

  if (pathname === '/classifieds') {
    const city = (search.get('city') ?? '').trim() || undefined
    const params = { ...listQuery(search), ...(city ? { city } : {}) }
    await Promise.all([
      prefetch(queryClient, classifiedKeys.list(params), () => fetchClassifieds(params)),
      prefetchAds(queryClient),
    ])
    const head = listHead(
      'classifieds',
      (params.category ? findLabel(CLASSIFIED_CATEGORIES, params.category) : '') || null,
    )
    const classifieds = queryClient.getQueryData<CursorPage<Classified>>(classifiedKeys.list(params))
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: listJsonLd(
        origin,
        canonicalPath(`${pathname}${url.search}`),
        head.title,
        (classifieds?.items ?? []).map((ad) => ({
          url: absoluteUrl(origin, ROUTES.classifiedDetail(ad.slug)),
          name: ad.title,
        })),
      ),
    }
  }

  if (pathname === '/businesses') {
    const params = listQuery(search)
    await Promise.all([
      prefetch(queryClient, businessKeys.list(params), () => fetchBusinesses(params)),
      prefetchAds(queryClient),
    ])
    const head = listHead(
      'businesses',
      (params.category ? findLabel(BUSINESS_CATEGORIES, params.category) : '') || null,
    )
    const businesses = queryClient.getQueryData<CursorPage<Business>>(businessKeys.list(params))
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: listJsonLd(
        origin,
        canonicalPath(`${pathname}${url.search}`),
        head.title,
        (businesses?.items ?? []).map((business) => ({
          url: absoluteUrl(origin, ROUTES.businessDetail(business.slug)),
          name: business.name,
        })),
      ),
    }
  }

  // صفحهٔ مدیریت هشدار توکن‌دار است و داده‌اش سمت کلاینت با خود توکن می‌آید؛
  // SSR فقط پوسته/عنوان را می‌سازد و هیچ داده‌ای از هشدارها را کش نمی‌کند.
  if (pathname.startsWith('/alerts/')) {
    return {
      meta: genericMeta('مدیریت هشدار جست‌وجو'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname === '/advertise') {
    await prefetchAds(queryClient)
    return {
      meta: genericMeta(
        'درخواست تبلیغات',
        'شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی جایگاه و جزئیات تبلیغ با شما تماس بگیریم.',
      ),
      jsonLd: [],
    }
  }

  if (pathname === '/post-ad') {
    return {
      meta: genericMeta('ثبت آگهی', 'ثبت آگهی کاری یا متفرقه در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname.startsWith('/post-ad/status/')) {
    return {
      meta: genericMeta('مدیریت آگهی', 'پیگیری، ویرایش، تمدید یا بستن آگهی ثبت‌شده در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname === '/advertise/status' || pathname.startsWith('/advertise/status/')) {
    return {
      meta: genericMeta('وضعیت درخواست تبلیغ', 'پیگیری وضعیت درخواست تبلیغ در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname.startsWith('/reset-password/') ||
    pathname === '/verify-email' ||
    pathname.startsWith('/verify-email/') ||
    pathname === '/account'
  ) {
    return {
      meta: genericMeta('حساب کاربری', 'ورود، ثبت‌نام و مدیریت حساب کاربری در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  const landing = LANDING_PATTERN.exec(pathname)
  if (landing) {
    const section = landing[1] as 'jobs' | 'businesses'
    return prefetchLanding(
      queryClient,
      section,
      decodeSegment(landing[2]),
      decodeSegment(landing[3]),
      search,
      origin,
    )
  }

  // نسخهٔ سوئدی خبر، دو سگمنت است و نباید به الگوی جزئیات تک‌سگمنتی برسد.
  const swedishSlug = swedishNewsSlug(pathname)
  if (swedishSlug) {
    return prefetchDetail(queryClient, 'news', swedishSlug, pathname, origin, 'sv')
  }

  const detail = DETAIL_PATTERN.exec(pathname)
  if (detail) {
    return prefetchDetail(
      queryClient,
      detail[1] as DetailKind,
      // نشانی بدشکل (`%zz`) نباید رندر را بشکند و به پوستهٔ ۲۰۰ برسد.
      decodeSegment(detail[2]),
      pathname,
      origin,
    )
  }

  // هر نشانی ناشناخته یک ۴۰۴ واقعی است، نه پوستهٔ ۲۰۰: soft-404 برای خزنده
  // همان صفحهٔ موجود به‌نظر می‌رسد و ایندکس می‌شود. `noindex` صریح است و
  // canonical هم داده نمی‌شود؛ محتوای صفحه بازیابی‌محور است (جست‌وجو + بخش‌ها).
  return {
    meta: genericMeta(
      'صفحه پیدا نشد',
      'این نشانی وجود ندارد یا جابه‌جا شده است؛ از جست‌وجو یا بخش‌های اصلی سایت استفاده کنید.',
    ),
    status: 404,
    canonicalPath: null,
    noindex: true,
    jsonLd: [],
  }
}

/** پاسخ ۴۰۴ واقعی API (نه timeout/خطای شبکه) — فقط آن «ناموجود» است. */
function isApiNotFound(error: unknown): boolean {
  return Boolean(error) && typeof error === 'object' && (error as { status?: unknown }).status === 404
}

/** صفحهٔ ۴۰۴ آگهی/پروفایل ناموجود: noindex و بدون canonical، مثل خبر ناموجود. */
function missingDetailResult(title: string): SsrResult {
  return {
    meta: genericMeta(title),
    jsonLd: [],
    status: 404,
    canonicalPath: null,
    noindex: true,
  }
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * صفحهٔ دسته×شهر: همان API فهرست با فیلتر city + شمارش اختیاری. canonical فقط
 * مسیر تمیز است تا صفحه‌های `?cursor=` نسخهٔ تکراری محسوب نشوند.
 */
async function prefetchLanding(
  queryClient: QueryClient,
  kind: 'jobs' | 'businesses',
  city: string,
  category: string,
  search: URLSearchParams,
  origin: string,
): Promise<SsrResult> {
  const isKnownCity = CITIES.some((entry) => entry.slug === city)
  const categories = kind === 'jobs' ? JOB_CATEGORIES : BUSINESS_CATEGORIES
  const isKnownCategory = categories.some((entry) => entry.slug === category)
  if (!isKnownCity || !isKnownCategory) {
    return {
      meta: genericMeta(
        'صفحه پیدا نشد',
        'این شهر یا دسته‌بندی وجود ندارد؛ فهرست کامل آگهی‌ها را ببینید.',
      ),
      status: 404,
      canonicalPath: null,
      noindex: true,
      jsonLd: [],
    }
  }

  const params = landingQuery(search, city, category)

  if (kind === 'jobs') {
    await prefetch(queryClient, jobKeys.list(params), () => fetchJobs(params))
  } else {
    await prefetch(queryClient, businessKeys.list(params), () => fetchBusinesses(params))
  }

  const data =
    kind === 'jobs'
      ? queryClient.getQueryData<CursorPage<Job>>(jobKeys.list(params))
      : queryClient.getQueryData<CursorPage<Business>>(businessKeys.list(params))

  const cityLabel = findLabel(CITIES, city, city)
  const categoryLabel = findLabel(categories, category, category)
  const total = data?.total ?? (data ? data.items.length : undefined)
  const head = landingHead({ kind, cityLabel, categoryLabel, total })
  const path = `/${kind}/${encodeURIComponent(city)}/${encodeURIComponent(category)}`

  // صفحهٔ بدون محتوا ۴۰۴ است؛ نباید canonical یا BreadcrumbList داشته باشد.
  if (data && total === 0) {
    return {
      meta: { title: head.title, description: head.description, type: 'website' },
      jsonLd: [],
      status: 404,
      canonicalPath: null,
      noindex: true,
    }
  }

  const jobsPage =
    kind === 'jobs' ? queryClient.getQueryData<CursorPage<Job>>(jobKeys.list(params)) : undefined
  const businessPage =
    kind === 'businesses'
      ? queryClient.getQueryData<CursorPage<Business>>(businessKeys.list(params))
      : undefined
  const entries: ItemListEntry[] = jobsPage
    ? jobsPage.items.map((job) => ({
        url: absoluteUrl(origin, ROUTES.jobDetail(job.slug)),
        name: job.title,
      }))
    : (businessPage?.items ?? []).map((business) => ({
        url: absoluteUrl(origin, ROUTES.businessDetail(business.slug)),
        name: business.name,
      }))

  return {
    meta: { title: head.title, description: head.description, type: 'website' },
    jsonLd: [
      ...listJsonLd(origin, path, head.title, entries),
      breadcrumbNode(landingCrumbs(kind, path, cityLabel, categoryLabel), origin),
    ],
    canonicalPath: path,
  }
}

async function prefetchDetail(
  queryClient: QueryClient,
  kind: DetailKind,
  slug: string,
  pathname: string,
  origin: string,
  locale: NewsLocale = 'fa',
): Promise<SsrResult> {
  if (kind === 'news') {
    await Promise.all([
      prefetch(queryClient, newsKeys.item(slug), () => fetchNewsItem(slug)),
      prefetchAds(queryClient),
    ])
    const item = queryClient.getQueryData<NewsItem>(newsKeys.item(slug))
    if (!item) {
      // نشانی قدیمی خبر: slug در پنل ویرایش می‌شود و API مقصد را در
      // `details.movedTo` می‌فرستد. ۳۰۱ دائمی، نه ۴۰۴ — وگرنه هر ویرایش slug
      // همهٔ بک‌لینک‌ها و نتیجه‌های ایندکس‌شده را نابود می‌کند. نسخهٔ سوئدی
      // همان زبان را حفظ می‌کند (اگر ترجمه نداشته باشد، خودش ۳۰۲ به فارسی می‌دهد).
      const movedTo = movedListingPath(queryClient.getQueryState(newsKeys.item(slug))?.error)
      if (movedTo) {
        return {
          meta: {
            title: 'این خبر نشانی تازه‌ای دارد',
            description: 'نشانی قدیمی این خبر به نشانی تازهٔ همان خبر منتقل شده است.',
            type: 'website',
          },
          jsonLd: [],
          status: 404,
          canonicalPath: null,
          redirect: locale === 'sv' ? `${movedTo}/sv` : movedTo,
          redirectStatus: 301,
        }
      }
      // خبر ناموجود/آرشیوشده باید ۴۰۴ واقعی باشد، نه ۲۰۰ با بدنهٔ خالی: canonical
      // هم نمی‌دهیم (صفحهٔ ۴۰۴ نباید خودش را canonical کند).
      return {
        meta: { ...NEWS_NOT_FOUND_HEAD, type: 'website' },
        jsonLd: [],
        status: 404,
        canonicalPath: null,
      }
    }

    // همان برگشت به فارسی که صفحه می‌کند؛ متا و JSON-LD نباید با H1 فرق کنند.
    // متن سرصفحه/alternates از `newsHead` می‌آید تا کلاینت هم دقیقاً همان را بسازد.
    const head = newsHead(item, locale)
    const copy = newsCopy(item, locale)
    // `/sv` خبری که ترجمهٔ کامل سوئدی ندارد، محتوای سوئدی نیست: سرور به نسخهٔ
    // فارسی ۳۰۲ می‌دهد تا نشانی ۲۰۰ با محتوای فارسی باقی نماند.
    if (locale === 'sv' && !copy.hasSwedish) {
      return {
        meta: { title: head.title, description: head.description, type: 'article' },
        jsonLd: [],
        redirect: newsDetailPath(item.slug, 'fa'),
      }
    }

    const localized = { ...item, title: copy.title, excerpt: copy.excerpt }

    // خبرهای هم‌دسته برای «اخبار مرتبط»: همان درخواست فهرست با فیلتر دسته و
    // همان کلید کلاینت (`relatedNewsQuery` مشترک است). بدون این، لینک‌های
    // موضوعی فقط بعد از hydration می‌آمدند و در HTML اولیه (که خزنده می‌بیند)
    // نبودند — دقیقاً همان چیزی که عمق خزش را می‌سازد.
    const related = relatedNewsQuery(item.category)
    await prefetch(queryClient, newsKeys.list(related), () => fetchNews(related))
    // دستهٔ کم‌جمعیت؟ فهرست تازه‌ترین اخبار هم از پیش گرفته می‌شود تا همان
    // ۳ تا ۵ لینک در HTML اولیه باشند و کلاینت دوباره درخواست ندهد.
    const topical = pickRelatedNews(
      queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(related))?.items,
      item,
    )
    if (needsLatestFallback(topical)) {
      const latest = latestNewsQuery()
      await prefetch(queryClient, newsKeys.list(latest), () => fetchNews(latest))
    }

    const categoryName = cachedNewsCategories(queryClient).find(
      (entry) => entry.slug === item.category,
    )?.name
    const svCategoryName =
      head.locale === 'sv' ? item.categoryNameSv?.trim() || undefined : undefined
    const crumbs =
      svCategoryName && item.category
        ? [
            { name: 'خانه', path: '/' },
            { name: 'اخبار', path: ROUTES.news() },
            { name: svCategoryName, path: ROUTES.news(item.category) },
            { name: copy.title, path: pathname },
          ]
        : detailCrumbs('news', pathname, copy.title)

    return {
      meta: {
        title: head.title,
        description: head.description,
        type: 'article',
        image: head.image,
        // تصویر کاور بالای صفحه همین است؛ preload فقط وقتی کاور واقعی هست.
        preloadImage: coverPreload(head.image),
      },
      jsonLd: [
        breadcrumbNode(crumbs, origin),
        newsArticleNode(
          localized,
          { origin, url: newsDetailPath(item.slug, locale) },
          // همان نامی که بج کارت/صفحه نشان می‌دهد؛ در نسخهٔ سوئدی نام سوئدی اولویت دارد.
          svCategoryName ?? categoryName,
          head.locale,
        ),
      ],
      canonicalPath: newsDetailPath(item.slug, locale),
      locale: head.locale,
      alternates: head.alternates,
      // خبر sv بدون ترجمهٔ کامل بالاتر ۳۰۲ می‌شود؛ به این‌جا نمی‌رسد و
      // noindex همیشه false است. شاخهٔ شرطی مرده بود و حذف شد.
    }
  }

  if (kind === 'jobs') {
    await Promise.all([
      prefetch(queryClient, jobKeys.item(slug), () => fetchJobItem(slug)),
      prefetchAds(queryClient),
    ])
    const expired = expiredListingDetails(queryClient.getQueryState(jobKeys.item(slug))?.error)
    if (expired) {
      // ۴۱۰ واقعی + همان آگهی‌های مشابهی که کلاینت هم می‌بیند؛ داده در کش
      // hydrate می‌شود تا صفحه بدون پرش رندر شود.
      await prefetch(queryClient, jobKeys.similar(slug), () => fetchSimilarJobs(slug))
      queryClient.setQueryData(jobKeys.expired(slug), {
        details: expired,
        similar: queryClient.getQueryData<Job[]>(jobKeys.similar(slug)) ?? [],
      })
      return {
        meta: {
          title: `${expired.title} — آگهی منقضی شده`,
          description: 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.',
          type: 'website',
        },
        jsonLd: [],
        status: 410,
        canonicalPath: null,
      }
    }

    const job = queryClient.getQueryData<Job>(jobKeys.item(slug))
    if (!job) {
      const notFound = isApiNotFound(queryClient.getQueryState(jobKeys.item(slug))?.error)
      return notFound ? missingDetailResult('آگهی کاری') : { meta: genericMeta('آگهی کاری'), jsonLd: [] }
    }
    if (NUMERIC_ID_PATTERN.test(slug) && job.slug && job.slug !== slug) {
      return {
        meta: genericMeta(`${job.title} — ${job.company}`),
        jsonLd: [],
        canonicalPath: null,
        redirect: ROUTES.jobDetail(job.slug),
        redirectStatus: 301,
      }
    }
    // لینک‌های داخلی «آگهی‌های مشابه» در HTML اولیهٔ ۲۰۰ هم باشند، نه فقط ۴۱۰.
    await prefetch(queryClient, jobKeys.similar(slug), () => fetchSimilarJobs(slug))
    return {
      meta: {
        title: `${job.title} — ${job.company}`,
        description: summarizeDescription(job.description) || DEFAULT_DESCRIPTION,
        type: 'article',
        ...(job.companyLogoUrl ? { image: job.companyLogoUrl } : {}),
      },
      jsonLd: [
        breadcrumbNode(detailCrumbs('jobs', pathname, job.title), origin),
        jobPostingNode(
          job,
          { origin, url: pathname },
          findLabel(CITIES, job.city?.toLowerCase(), job.city ?? ''),
        ),
      ],
    }
  }

  if (kind === 'classifieds') {
    await Promise.all([
      prefetch(queryClient, classifiedKeys.item(slug), () => fetchClassifiedItem(slug)),
      prefetchAds(queryClient),
    ])
    const expired = expiredListingDetails(
      queryClient.getQueryState(classifiedKeys.item(slug))?.error,
    )
    if (expired) {
      await prefetch(queryClient, classifiedKeys.similar(slug), () =>
        fetchSimilarClassifieds(slug),
      )
      queryClient.setQueryData(classifiedKeys.expired(slug), {
        details: expired,
        similar: queryClient.getQueryData<Classified[]>(classifiedKeys.similar(slug)) ?? [],
      })
      return {
        meta: {
          title: `${expired.title} — آگهی منقضی شده`,
          description: 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.',
          type: 'website',
        },
        jsonLd: [],
        status: 410,
        canonicalPath: null,
      }
    }

    const item = queryClient.getQueryData<Classified>(classifiedKeys.item(slug))
    if (!item) {
      const notFound = isApiNotFound(queryClient.getQueryState(classifiedKeys.item(slug))?.error)
      return notFound
        ? missingDetailResult('آگهی متفرقه')
        : { meta: genericMeta('آگهی متفرقه'), jsonLd: [] }
    }
    if (NUMERIC_ID_PATTERN.test(slug) && item.slug && item.slug !== slug) {
      return {
        meta: genericMeta(item.title),
        jsonLd: [],
        canonicalPath: null,
        redirect: ROUTES.classifiedDetail(item.slug),
        redirectStatus: 301,
      }
    }
    // لینک‌های داخلی «آگهی‌های مشابه» در HTML اولیهٔ ۲۰۰ هم باشند، نه فقط ۴۱۰.
    await prefetch(queryClient, classifiedKeys.similar(slug), () =>
      fetchSimilarClassifieds(slug),
    )
    const classifiedImage = item.image?.url ?? item.imageUrl
    const cityLabel = findLabel(CITIES, item.city?.toLowerCase(), item.city ?? '')
    return {
      meta: {
        title: item.title,
        description: summarizeDescription(item.description) || DEFAULT_DESCRIPTION,
        type: 'article',
        ...(classifiedImage
          ? { image: classifiedImage, preloadImage: coverPreload(classifiedImage) }
          : {}),
      },
      jsonLd: [
        breadcrumbNode(detailCrumbs('classifieds', pathname, item.title), origin),
        productOfferNode(item, { origin, url: pathname }, cityLabel || undefined),
      ],
    }
  }

  await Promise.all([
    prefetch(queryClient, businessKeys.item(slug), () => fetchBusinessItem(slug)),
    prefetchAds(queryClient),
  ])
  const business = queryClient.getQueryData<Business>(businessKeys.item(slug))
  if (!business) {
    // همان قاعدهٔ خبر: نشانی قدیمی کسب‌وکار با ۳۰۱ به نشانی فعلی می‌رود.
    const movedTo = movedListingPath(queryClient.getQueryState(businessKeys.item(slug))?.error)
    if (movedTo) {
      return {
        meta: {
          title: 'این کسب‌وکار نشانی تازه‌ای دارد',
          description: 'نشانی قدیمی این کسب‌وکار به نشانی تازهٔ همان پروفایل منتقل شده است.',
          type: 'website',
        },
        jsonLd: [],
        status: 404,
        canonicalPath: null,
        redirect: movedTo,
        redirectStatus: 301,
      }
    }
    const notFound = isApiNotFound(queryClient.getQueryState(businessKeys.item(slug))?.error)
    return notFound ? missingDetailResult('کسب‌وکار') : { meta: genericMeta('کسب‌وکار'), jsonLd: [] }
  }
  if (NUMERIC_ID_PATTERN.test(slug) && business.slug && business.slug !== slug) {
    return {
      meta: genericMeta(business.name),
      jsonLd: [],
      canonicalPath: null,
      redirect: ROUTES.businessDetail(business.slug),
      redirectStatus: 301,
    }
  }
  // همان کوئری/کلید «کسب‌وکارهای مشابه» در BusinessDetailPage تا لینک‌ها در SSR باشند.
  if (business.category) {
    const relatedParams: ListQuery = { category: business.category, limit: 4 }
    await prefetch(queryClient, businessKeys.list(relatedParams), () =>
      fetchBusinesses(relatedParams),
    )
  }
  return {
    meta: {
      title: business.name,
      description:
        summarizeDescription(business.tagline?.trim() || business.description?.[0]) ||
        DEFAULT_DESCRIPTION,
      type: 'profile',
      ...(business.logoUrl ? { image: business.logoUrl } : {}),
    },
    jsonLd: [
      breadcrumbNode(detailCrumbs('businesses', pathname, business.name), origin),
      localBusinessNode(business, { origin, url: pathname }),
    ],
  }
}
