import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import PageLoader from '@/components/PageLoader/PageLoader'
import ReportContent from '@/components/ReportContent/ReportContent'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useNewsCategories, useNewsItem, useNewsList } from '@/hooks/useNews'
import { NEWS_NOT_FOUND_HEAD, newsCopy, newsDetailPath, newsHead } from '@/lib/newsLocale'
import { NEWS_COVER_SIZES } from '@/lib/responsiveImage'
import { latestNewsQuery,
  needsLatestFallback,
  pickLatestNews,
  pickRelatedNews,
  relatedNewsQuery,
} from '@/lib/relatedNews'
import { formatDate } from '@/utils/format'
import { ApiError } from '@/services/apiClient'
import type { NewsItem } from '@/types'
import './NewsDetailPage.css'

/**
 * همان صفحه، دو نشانی: `/news/<slug>` فارسی و `/news/<slug>/sv` سوئدی.
 * زبان از مسیر خوانده می‌شود (نه prop) تا هر دو <Route> یک کامپوننت مشترک
 * داشته باشند و hydration سرور/کلاینت دقیقاً یکی بماند.
 */
export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { pathname } = useLocation()
  const locale = /\/sv\/?$/.test(pathname) ? 'sv' : 'fa'
  const { data: item, isLoading, isError, error, refetch } = useNewsItem(slug)
  // نام دسته از همان فهرست دیتابیسی (هم‌منبع آرشیو/نقشه)؛ دستهٔ ناشناخته => بدون بج.
  // با بقیهٔ hookها و پیش از هر return شرطی صدا زده می‌شود.
  const categories = useNewsCategories()
  // خبرهای هم‌دسته برای لینک‌سازی داخلی موضوعی؛ همان کوئری/کلیدی که SSR از پیش
  // می‌گیرد تا لینک‌ها در HTML اولیه باشند و hydration درخواست تازه ندهد.
  const related = useNewsList(relatedNewsQuery(item?.category), { enabled: Boolean(item) })
  const relatedItems = item ? pickRelatedNews(related.data?.items, item) : []
  // دستهٔ کم‌جمعیت نباید صفحه را دوباره بن‌بست کند: کمبود لینک را از تازه‌ترین
  // خبرهای بقیهٔ دسته‌ها پر می‌کنیم (فقط وقتی لازم است، همان درخواست فهرست).
  const fallbackNeeded = needsLatestFallback(relatedItems)
  const latest = useNewsList(latestNewsQuery(), {
    enabled: Boolean(item) && related.isSuccess && fallbackNeeded,
  })
  const latestItems = item && fallbackNeeded ? pickLatestNews(latest.data?.items, item, relatedItems) : []
  // برگشت به فارسی داخل newsCopy است؛ پس تیتر هیچ‌وقت خالی نیست.
  const copy = item ? newsCopy(item, locale) : null
  // همان منبع متن/alternates که SSR استفاده می‌کند؛ هیچ متایی دو جا نوشته نمی‌شود.
  const head = item ? newsHead(item, locale) : null

  // خبر ناموجود هم همان چیزی را می‌گوید که سرور در ۴۰۴ می‌فرستد: عنوان/توضیح
  // یکسان، بدون canonical و با noindex.
  const missing = !isLoading && !item

  useDocumentTitle(missing ? NEWS_NOT_FOUND_HEAD.title : copy?.title)
  usePageHead(
    head
      ? {
          title: head.title,
          description: head.description,
          locale: head.locale,
          alternates: head.alternates,
          image: head.image,
          noindex: head.noindex,
        }
      : missing
        ? { ...NEWS_NOT_FOUND_HEAD, path: null, type: 'website', noindex: true }
        : { title: '', description: '' },
  )

  // همان ۳۰۲ سرور، در ناوبری داخلی: `/sv` بدون ترجمهٔ کامل به فارسی می‌رود.
  if (item && locale === 'sv' && !copy?.hasSwedish) {
    return <Navigate to={newsDetailPath(item.slug, 'fa')} replace />
  }

  // در نسخهٔ سوئدی، متن خبر و لید سوئدی‌اند (بدنهٔ فارسی دیگر جایگزین نمی‌شود)؛
  // فقط عناصر فارسی‌زبان صفحه (متای دسته/تاریخ/زمان مطالعه و لینک‌های داخلی)
  // lang/dir خودشان را دارند، وگرنه اسکرین‌ریدر فارسی را با تلفظ سوئدی می‌خواند.
  const isSv = locale === 'sv' && Boolean(copy?.hasSwedish)
  const categoryName = categories.data?.find((entry) => entry.slug === item?.category)?.name
  const persianMark = isSv ? ({ lang: 'fa', dir: 'rtl' } as const) : {}

  // هندل کردن slug منتقل‌شده (moved): سرور ۴۰۴ با code='moved' برمی‌گرداند.
  // در SPA باید به slug جدید ریدایرکت کنیم تا قيمت ارجاع/SEO حفظ شود.
  const movedTo = isError && error instanceof ApiError && error.code === 'moved'
    ? (error.details as { movedTo?: string } | undefined)?.movedTo
    : null

  if (movedTo) {
    return <Navigate to={movedTo} replace />
  }

  if (isLoading) return <PageLoader label="در حال دریافت خبر…" />

  if (isError) {
    return (
      <div className="container page">
        <DetailErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={false}
          onRetry={() => refetch()}
          title="خطا در بارگذاری خبر"
          description="نمی‌توانم خبر را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      </div>
    )
  }

  if (!item) {
    return (
      <div className="container page">
        <EmptyState
          title="این خبر پیدا نشد"
          description="ممکن است آدرس اشتباه باشد یا خبر حذف شده باشد."
        />
        <div className="news-detail__back">
          <Link to={ROUTE_PATTERNS.news} className="btn btn--ghost">
            بازگشت به فهرست اخبار
          </Link>
        </div>
      </div>
    )
  }

  return (
    <article className="container page news-detail">
      <AdSlot placement={PLACEMENT.ARTICLE_TOP} />

      {/* همان سه سطح BreadcrumbList؛ در صفحهٔ سوئدی متن‌ها فارسی‌اند و
          lang/dir می‌گیرند تا اسکرین‌ریدر سوئدی نخواند. */}
      <div {...persianMark}>
        <DetailBreadcrumb kind="news" current={copy!.title} />
      </div>

      <div className="news-detail__meta meta" {...persianMark}>
        {/* برچسب دسته حالا لینک hub همان موضوع است: پیوند دوطرفهٔ فهرست↔جزئیات
            (فهرست دسته هم به همین خبر لینک دارد) و یک مسیر خزش موضوعی. */}
        {categoryName && item.category && (
          <Link className="badge news-detail__category-link" to={ROUTES.news(item.category)}>
            {categoryName}
          </Link>
        )}
        <span>{formatDate(item.publishedAt)}</span>
        {item.readingTime && (
          <span>{isSv ? `${item.readingTime} min läsning` : `${item.readingTime} دقیقه مطالعه`}</span>
        )}
      </div>

      <h1
        className="news-detail__title"
        {...(locale === 'sv' && copy?.hasSwedish ? { lang: 'sv', dir: 'ltr' as const } : {})}
      >
        {copy!.title}
      </h1>
      <p
        className="news-detail__lead"
        {...(locale === 'sv' && copy?.hasSwedish ? { lang: 'sv', dir: 'ltr' as const } : {})}
      >
        {copy?.excerpt || item.excerpt}
      </p>

      {/* کاور همان تصویری است که og:image، twitter:image، NewsArticle.image و
          image sitemap اعلام می‌کنند. alt از فرم پنل می‌آید (وقتی کاور هست
          الزامی است)؛ ردیف‌های قدیمی که alt ندارند تزئینی می‌مانند تا صفحه‌خوان
          تیتر بالای تصویر را دو بار نخواند.
          بالای صفحه است، پس eager و با fetchpriority بالا (LCP)؛ ابعاد اسمی
          ۱۶:۹ همان قابی است که CSS با aspect-ratio رزرو می‌کند، پس چیدمان
          نمی‌پرد (CLS صفر). srcset/sizes از `NEWS_COVER_SIZES` می‌آید و
          `<link rel="preload">` سرور همان کاندید AVIF را با همان sizes اعلام
          می‌کند؛ `src/test/newsCoverPreload.test.ts` برابری دو طرف را می‌سنجد. */}
      {item.image && (
        <ResponsiveImage
          className="news-detail__cover"
          src={item.image}
          alt={item.imageAlt ?? ''}
          sizes={NEWS_COVER_SIZES}
          width={1200}
          height={675}
          loading="eager"
          fetchPriority="high"
        />
      )}

      {copy?.hasSwedish && (
        <Link
          className="news-detail__locale-link"
          to={newsDetailPath(item.slug, locale === 'sv' ? 'fa' : 'sv')}
          lang={locale === 'sv' ? 'fa' : 'sv'}
          hrefLang={locale === 'sv' ? 'fa' : 'sv'}
        >
          {locale === 'sv' ? 'نسخهٔ فارسی' : 'Svensk version'}
        </Link>
      )}

      <div className="news-detail__body" {...(isSv ? { lang: 'sv', dir: 'ltr' } : {})}>
        {(copy?.body ?? item.body)?.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      {item.source && (
        <p className="news-detail__source" {...(isSv ? { dir: 'auto' } : persianMark)}>
          {isSv ? 'Källa' : 'منبع'}: {item.source}
        </p>
      )}

      {/* لینک‌سازی داخلی موضوعی: ۳–۵ خبر هم‌دسته + بازگشت به hub همان دسته.
          همهٔ متن‌ها فارسی‌اند، پس در صفحهٔ سوئدی هم lang/dir فارسی می‌گیرند. */}
      {(relatedItems.length > 0 || latestItems.length > 0 || item.category) && (
        <section className="news-detail__related" aria-labelledby="news-related" {...persianMark}>
          <div className="news-detail__related-head">
            <h2 className="news-detail__related-title" id="news-related">
              {relatedItems.length > 0 ? 'اخبار مرتبط' : 'تازه‌ترین اخبار'}
            </h2>
            {categoryName && item.category && (
              <Link className="news-detail__related-hub" to={ROUTES.news(item.category)}>
                بیشتر از دستهٔ {categoryName}
              </Link>
            )}
          </div>

          {relatedItems.length > 0 && <RelatedList items={relatedItems} />}

          {latestItems.length > 0 && (
            <>
              {relatedItems.length > 0 && (
                <h3 className="news-detail__related-subtitle">تازه‌ترین اخبار</h3>
              )}
              <RelatedList items={latestItems} />
            </>
          )}
        </section>
      )}

      <div {...persianMark}>
        <ReportContent targetType="news" targetId={item.id} targetTitle={item.title} />
      </div>

      <AdSlot placement={PLACEMENT.ARTICLE_BOTTOM} />

      <Link to={ROUTE_PATTERNS.news} className="news-detail__back-link" {...persianMark}>
        ← بازگشت به فهرست اخبار
      </Link>
    </article>
  )
}

/**
 * فهرست لینک‌های داخلی صفحهٔ خبر؛ فشرده و بدون تصویر تا صفحه سبک بماند.
 * همیشه نسخهٔ فارسیِ خبر لینک می‌شود: نسخهٔ سوئدی ممکن است وجود نداشته باشد و
 * آن نشانی ۳۰۲ بخورد.
 */
function RelatedList({ items }: { items: NewsItem[] }) {
  return (
    <ul className="news-detail__related-list">
      {items.map((entry) => (
        <li key={entry.id}>
          <Link to={newsDetailPath(entry.slug, 'fa')}>{entry.title}</Link>
          <span className="news-detail__related-date">{formatDate(entry.publishedAt)}</span>
        </li>
      ))}
    </ul>
  )
}
