import { useMemo } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { CalendarDays, Clock3, Languages } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import CompactNewsList from '@/components/CompactNewsList/CompactNewsList'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import RelatedSection from '@/components/RelatedSection/RelatedSection'
import SourceNote from '@/components/SourceNote/SourceNote'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import PageLoader from '@/components/PageLoader/PageLoader'
import BookmarkButton from '@/components/BookmarkButton/BookmarkButton'
import ReportContent from '@/components/ReportContent/ReportContent'
import ShareActions from '@/components/ShareActions/ShareActions'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useNewsCategories, useNewsItem, useNewsList } from '@/hooks/useNews'
import { NEWS_NOT_FOUND_HEAD, newsCopy, newsDetailPath, newsHead } from '@/lib/newsLocale'
import { NEWS_COVER_SIZES } from '@/lib/responsiveImage'
import { detailCrumbs } from '@/lib/detailCrumbs'
import { movedListingPath } from '@/lib/slugMoved'
import { breadcrumbNode, newsArticleNode, organizationNode } from '@/lib/structuredData'
import { latestNewsQuery,
  needsLatestFallback,
  pickLatestNews,
  pickRelatedNews,
  relatedNewsQuery,
} from '@/lib/relatedNews'
import { formatDate } from '@/utils/format'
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
  const categoryName = categories.data?.find((entry) => entry.slug === item?.category)?.name
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => {
    if (!item || !head || !copy || (locale === 'sv' && !copy.hasSwedish)) return undefined
    const canonical = newsDetailPath(item.slug, locale)
    const svCategoryName =
      head.locale === 'sv' ? item.categoryNameSv?.trim() || undefined : undefined
    const crumbs =
      svCategoryName && item.category
        ? [
            { name: 'خانه', path: '/' },
            { name: 'اخبار', path: ROUTES.news() },
            { name: svCategoryName, path: ROUTES.news(item.category) },
            { name: copy.title, path: canonical },
          ]
        : detailCrumbs('news', canonical, copy.title)
    const localized = { ...item, title: copy.title, excerpt: copy.excerpt }
    return [
      breadcrumbNode(crumbs, origin),
      newsArticleNode(localized, { origin, url: canonical }, svCategoryName ?? categoryName, head.locale),
      organizationNode(origin),
    ]
  }, [categoryName, copy, head, item, locale, origin])

  useDocumentTitle(missing ? NEWS_NOT_FOUND_HEAD.title : copy?.title)
  usePageHead(
    head && item
      ? {
          title: head.title,
          description: head.description,
          path: newsDetailPath(item.slug, locale),
          locale: head.locale,
          alternates: head.alternates,
          image: head.image,
          noindex: head.noindex,
          jsonLd,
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
  const persianMark = isSv ? ({ lang: 'fa', dir: 'rtl' } as const) : {}

  // هندل کردن slug منتقل‌شده (moved): سرور ۴۰۴ با code='moved' برمی‌گرداند.
  const movedTo = movedListingPath(error)

  if (movedTo) {
    return <Navigate to={locale === 'sv' ? `${movedTo}/sv` : movedTo} replace />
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
          <ArrowFillButton to={ROUTE_PATTERNS.news}>
            بازگشت به فهرست اخبار
          </ArrowFillButton>
        </div>
      </div>
    )
  }

  const svAttrs = isSv ? ({ lang: 'sv', dir: 'ltr' } as const) : undefined
  const hasRelated = relatedItems.length > 0 || latestItems.length > 0 || Boolean(item.category)

  return (
    <article className="container page news-detail">
      <AdSlot placement={PLACEMENT.ARTICLE_TOP} />

      {/* همان سه سطح BreadcrumbList؛ در صفحهٔ سوئدی متن‌ها فارسی‌اند و
          lang/dir می‌گیرند تا اسکرین‌ریدر سوئدی نخواند. */}
      <div {...persianMark}>
        <DetailBreadcrumb kind="news" current={copy!.title} />
      </div>

      <ArticleHeader
        className="news-detail__header"
        title={copy!.title}
        titleAttrs={svAttrs}
        lead={copy?.excerpt || item.excerpt}
        leadAttrs={svAttrs}
        metaAttrs={isSv ? svAttrs : persianMark}
        eyebrow={
          // برچسب دسته لینک hub همان موضوع است: پیوند دوطرفهٔ فهرست↔جزئیات.
          categoryName && item.category ? (
            <Link
              className="badge news-detail__category-link"
              to={ROUTES.news(item.category)}
              {...(isSv && item.categoryNameSv?.trim() ? svAttrs : persianMark)}
            >
              {isSv && item.categoryNameSv?.trim() ? item.categoryNameSv.trim() : categoryName}
            </Link>
          ) : null
        }
        meta={[
          {
            key: 'date',
            icon: <CalendarDays size={16} aria-hidden="true" />,
            text: formatDate(item.publishedAt, isSv ? 'sv' : 'fa'),
          },
          ...(item.readingTime
            ? [
                {
                  key: 'reading',
                  icon: <Clock3 size={16} aria-hidden="true" />,
                  text: isSv ? (
                    <span dir="ltr" lang="sv">{`${item.readingTime} min läsning`}</span>
                  ) : (
                    `${item.readingTime.toLocaleString('fa-IR')} دقیقه مطالعه`
                  ),
                },
              ]
            : []),
        ]}
        aside={
          // «همهٔ اخبار» بالای صفحه و روبه‌روی متا/تیتر تا برگشت به فهرست همیشه دم دست باشد.
          <div className="news-detail__header-actions" {...persianMark}>
            {copy?.hasSwedish && (
              <Link
                className="news-detail__locale-link"
                to={newsDetailPath(item.slug, locale === 'sv' ? 'fa' : 'sv')}
                lang={locale === 'sv' ? 'fa' : 'sv'}
                hrefLang={locale === 'sv' ? 'fa' : 'sv'}
              >
                <Languages size={16} aria-hidden="true" />
                {locale === 'sv' ? 'نسخهٔ فارسی' : 'Svensk version'}
              </Link>
            )}
            <ArrowFillButton to={ROUTE_PATTERNS.news} className="news-detail__back-link">
              همهٔ اخبار
            </ArrowFillButton>
          </div>
        }
      />

      {/* کاور همان تصویری است که og:image، twitter:image، NewsArticle.image و
          image sitemap اعلام می‌کنند. alt از فرم پنل می‌آید؛ ردیف‌های قدیمی
          بدون alt تزئینی می‌مانند. بالای صفحه است، پس eager و با fetchpriority
          بالا (LCP)؛ ابعاد اسمی ۱۶:۹ همان قابی است که CSS رزرو می‌کند (CLS صفر).
          srcset/sizes از `NEWS_COVER_SIZES` می‌آید و preload سرور همان را اعلام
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

      {/* ستون کناری: منبع و زیرش «گزارش این محتوا». */}
      <DetailLayout
        asideAttrs={persianMark}
        aside={
          <>
            {item.source && (
              <SourceNote
                className="news-detail__source"
                label={isSv ? 'Källa' : 'منبع'}
                name={item.source}
                url={item.sourceUrl}
                textAttrs={isSv ? { lang: 'sv', dir: 'auto' } : undefined}
              />
            )}
            <BookmarkButton targetType="news" targetId={item.id} />
            <ShareActions title={copy!.title} path={newsDetailPath(item.slug, locale)} />
            <ReportContent targetType="news" targetId={item.id} targetTitle={item.title} />
          </>
        }
      >
        <div className="news-detail__body" {...(isSv ? { lang: 'sv', dir: 'ltr' } : {})}>
          {(copy?.body ?? item.body)?.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </DetailLayout>

      {/* لینک‌سازی داخلی موضوعی: ۳–۵ خبر هم‌دسته + بازگشت به hub همان دسته.
          همهٔ متن‌ها فارسی‌اند، پس در صفحهٔ سوئدی هم lang/dir فارسی می‌گیرند.
          در صفحهٔ پهن کارت‌ها کنار هم و در موبایل زیر هم‌اند. */}
      {hasRelated && (
        <RelatedSection
          id="news-related"
          attrs={persianMark}
          title={relatedItems.length > 0 ? 'اخبار مرتبط' : 'تازه‌ترین اخبار'}
          action={
            categoryName && item.category ? (
              <ArrowFillButton to={ROUTES.news(item.category)} className="news-detail__related-hub">
                بیشتر از دستهٔ {categoryName}
              </ArrowFillButton>
            ) : null
          }
        >
          {relatedItems.length > 0 && (
            <CompactNewsList items={relatedItems} layout="grid" className="news-detail__related-list" />
          )}

          {latestItems.length > 0 && (
            <>
              {relatedItems.length > 0 && (
                <h3 className="news-detail__related-subtitle">تازه‌ترین اخبار</h3>
              )}
              <CompactNewsList items={latestItems} layout="grid" className="news-detail__related-list" />
            </>
          )}
        </RelatedSection>
      )}

      <AdSlot placement={PLACEMENT.ARTICLE_BOTTOM} />
    </article>
  )
}
