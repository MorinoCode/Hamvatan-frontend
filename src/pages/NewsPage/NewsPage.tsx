import { useEffect, Fragment } from 'react'
import { Bell } from 'lucide-react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import EmptyState from '@/components/EmptyState/EmptyState'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import NewsCard from '@/components/NewsCard/NewsCard'
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import { ROUTES } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { NEWS_CATEGORIES, findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { newsKeys, useNewsCategories, useNewsList } from '@/hooks/useNews'
import { newsCategoryIntro } from '@/lib/newsCategoryIntro'
import { listHead } from '@/lib/sectionCopy'
import { fetchNews } from '@/services/newsService'
import { useUiStore } from '@/store/uiStore'
import type { ListQuery } from '@/types'
import './NewsPage.css'

/**
 * فهرست اخبار و آرشیو دسته.
 *
 * آرشیو دسته نشانی مسیرمحور دارد (`/news/category/migration`) نه
 * `?category=`: یک نشانی پایدار و قابل لینک برای هر موضوع، همان چیزی که
 * برچسب دستهٔ صفحهٔ خبر و فوتر به آن لینک می‌دهند. نشانی قدیمی با
 * `?category=` به شکل مسیرمحور ۳۰۱ می‌شود (SSR) و در SPA هم با
 * `<Navigate replace>` تا هیچ‌وقت دو نشانی برای یک محتوا نماند.
 */
export default function NewsPage() {
  const { category: routeCategory = '' } = useParams<{ category: string }>()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const legacyCategory = searchParams.get('category') ?? ''
  const activeCategory = routeCategory || legacyCategory
  // برچسب از همان فهرست دیتابیسی می‌آید که SSR و نقشهٔ سایت را می‌سازد؛ تا
  // رسیدن آن، ثابت محلی فقط برای اولین رنگ‌آمیزی است.
  const categories = useNewsCategories()
  // چیپ‌های دسته: همان فهرست دیتابیسی (لینک خزشی واقعی به هر آرشیو)؛ تا رسیدن
  // داده، ثابت محلی فقط برای رنگ‌آمیزی اولیه است.
  const categoryChips = categories.data?.length
    ? categories.data.map((entry) => ({ slug: entry.slug, label: entry.name }))
    : NEWS_CATEGORIES
  const knownSlugs = categoryChips.map((entry) => entry.slug)
  const categoriesSettled = !categories.isPending
  const isUnknownRouteCategory = Boolean(
    routeCategory && categoriesSettled && !knownSlugs.includes(routeCategory),
  )
  const categoryLabel = activeCategory
    ? (categories.data?.find((entry) => entry.slug === activeCategory)?.name ??
      findLabel(NEWS_CATEGORIES, activeCategory, activeCategory))
    : ''
  const intro = newsCategoryIntro(activeCategory)

  useDocumentTitle(
    isUnknownRouteCategory
      ? 'صفحه پیدا نشد'
      : activeCategory
        ? `اخبار ${categoryLabel}`
        : 'اخبار سوئد',
  )

  // `cursor` و مسیر صفحه در URL هستند؛ پارس و نوشتن در ماژول مشترک listUrlState
  // است تا رفرش/Back/لینک اشتراکی همان صفحه را برگرداند.
  // اندازهٔ صفحه از قرارداد مشترک می‌آید (`shared/listUrlState`): پیش‌فرض ۲۰ و
  // گزینه‌های ۲۰/۵۰ با انتخابگر، مثل بقیهٔ فهرست‌ها و مثل SSR.
  const paging = useListUrlState()
  // سرصفحهٔ فهرست در مسیر کلاینتی؛ canonical همیشه همین مسیر تمیز است (صفحه‌بندی
  // و `q` از آن حذف می‌شوند) تا آرشیو دسته یک نشانی واحد داشته باشد.
  usePageHead(
    isUnknownRouteCategory
      ? {
          title: 'صفحه پیدا نشد',
          description: 'دستهٔ درخواستی وجود ندارد؛ فهرست کامل اخبار را ببینید.',
          path: null,
          type: 'website',
          noindex: true,
        }
      : {
          ...listHead('news', activeCategory ? categoryLabel : null),
          path: pathname + search,
          type: 'website',
        },
  )
  // جست‌وجو سمت سرور روی عنوان/خلاصهٔ خبر؛ عبارت یک‌نویسه‌ای نمی‌رود.
  const activeSearch = (searchParams.get('q') ?? '').trim()
  const openPushModal = useUiStore((s) => s.openPushModal)
  // نشانی قدیمی `?category=` → مسیر آرشیو (اگر دسته معتبر باشد) یا فهرست کامل `/news` (مثل SSR 301).
  const navigate = useNavigate()
  const legacyPath =
    !routeCategory && legacyCategory && categoriesSettled
      ? knownSlugs.includes(legacyCategory)
        ? ROUTES.news(legacyCategory)
        : ROUTES.news()
      : ''

  const params: ListQuery = {
    category: activeCategory || undefined,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    q: activeSearch.length >= 2 ? activeSearch : undefined,
  }
  const news = useNewsList(params, { enabled: !isUnknownRouteCategory && !legacyPath })
  const items = news.data?.items ?? []
  const infeedAfterIndex = items.length > 5 ? 4 : items.length >= 3 ? 2 : -1
  const { isError, error, refetch } = news

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    news.data?.nextCursor,
    (cursor) => ({
      queryKey: newsKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchNews({ ...params, cursor }, { signal }),
    }),
    !news.isPlaceholderData && !isUnknownRouteCategory && !legacyPath,
  )
  // فقط رشته‌های ساده در وابستگی‌ها می‌مانند (شیء تازه در هر رندر، effect را بی‌دلیل
  // دوباره اجرا می‌کند).
  const legacyQuery = (() => {
    if (!legacyPath) return ''
    const rest = new URLSearchParams(search)
    rest.delete('category')
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    return query ? `?${query}` : ''
  })()
  useEffect(() => {
    if (legacyPath) navigate(`${legacyPath}${legacyQuery}`, { replace: true })
  }, [legacyPath, legacyQuery, navigate])

  if (isUnknownRouteCategory) {
    return <NotFoundPage />
  }

  // لینک چیپ دسته: یک نشانی واقعی (نه دکمهٔ جاوااسکریپت) تا خزنده هم بتواند
  // از فهرست به آرشیو هر دسته برسد؛ جست‌وجوی فعال حفظ می‌شود.
  const chipHref = (slug: string) => {
    const rest = new URLSearchParams(search)
    rest.delete('category')
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    const base = slug ? ROUTES.news(slug) : ROUTES.news()
    return query ? `${base}?${query}` : base
  }

  return (
    <div className="container page">
      <AdSlot placement={PLACEMENT.NEWS_TOP} priority />

      <header className="page-header">
        <div className="page-header__row">
          <h1 className="page-title">
            {activeCategory ? `اخبار ${categoryLabel}` : 'اخبار سوئد به فارسی'}
          </h1>
          <button
            type="button"
            className="btn btn--ghost btn--sm push-trigger-btn"
            aria-label="دریافت نوتیفیکیشن این بخش"
            title="دریافت نوتیفیکیشن این بخش"
            onClick={() =>
              openPushModal({
                channel: 'news',
                category: activeCategory || undefined,
              })
            }
          >
            <Bell size={18} className="push-trigger-btn__icon" aria-hidden="true" />
            <span className="push-trigger-btn__label">دریافت نوتیفیکیشن این بخش</span>
          </button>
        </div>
        <p className="page-description">
          {activeCategory
            ? `خبرهای دستهٔ ${categoryLabel}، خلاصه‌شده به فارسی و با ذکر منبع اصلی.`
            : 'خبرهای مهم سوئد، خلاصه‌شده و به فارسی، با ذکر منبع اصلی.'}
        </p>
      </header>

      {/* معرفی انسانی دسته: صفحهٔ آرشیو با این پاراگراف‌ها از فهرست «فقط لینک»
          جدا می‌شود. وقتی جست‌وجو فعال است پنهان می‌شود تا نتیجه‌ها بالا بمانند. */}
      {intro && !activeSearch && (
        <section className="news-category-intro" aria-labelledby="news-category-intro-title">
          <h2 className="news-category-intro__title" id="news-category-intro-title">
            این دسته چه خبرهایی را پوشش می‌دهد؟
          </h2>
          {intro.map((paragraph, index) => (
            <p key={index} className="news-category-intro__text">
              {paragraph}
            </p>
          ))}
        </section>
      )}

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در اخبار"
      >
        {/* دسته‌ها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو (مثل صفحهٔ کار) */}
        <FilterDropdown
          label="دسته‌های خبر"
          items={[
            { key: 'all', label: 'همه دسته‌ها', to: chipHref(''), active: !activeCategory },
            ...categoryChips.map((category) => ({
              key: category.slug,
              label: category.label,
              to: chipHref(category.slug),
              active: activeCategory === category.slug,
            })),
          ]}
        />
      </ListSearch>

      {news.isPending && <ListSkeleton variant="news" label="در حال دریافت اخبار…" />}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={news.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری اخبار"
          description="نمی‌توانم اخبار را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!news.isPending && !isError && !items.length && (
        <EmptyState
          title={activeSearch ? 'خبری با این عبارت پیدا نشد' : 'خبری در این دسته نیست'}
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید یا کمی بعد سر بزنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <>
          <h2 className="sr-only">فهرست خبرها</h2>
          <div
            id="news-results"
            tabIndex={-1}
            className={`card-grid${news.isPlaceholderData ? ' is-refreshing' : ''}`}
            aria-busy={news.isPlaceholderData}
          >
            {items.map((item, index) => (
              <Fragment key={item.id}>
                <NewsCard item={item} highlight={activeSearch} />
                {/* کارت میان فهرست: برای فهرست بلند بعد از کارت پنجم و برای ۳ تا ۵
                    خبر بعد از ردیف اول (کارت سوم) داخل خود شبکه رندر می‌شود. */}
                {index === infeedAfterIndex && (
                  <AdSlot placement={PLACEMENT.NEWS_INFEED} className="ad-slot--infeed" />
                )}
              </Fragment>
            ))}
          </div>
        </>
      )}

      <Pagination
        page={paging.page}
        busy={news.isPlaceholderData}
        resultsId="news-results"
        hasMore={Boolean(news.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={news.data?.nextCursor ?? null}
        pageSize={paging.limit}
        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {/* جایگاه پایین صفحه، بعد از صفحه‌بندی. جایگاه میان‌فهرست حالا داخل
          خودِ شبکهٔ کارت‌هاست (بالاتر)، پس دو کادر تبلیغ پشت سر هم نمی‌سازد. */}
      <AdSlot placement={PLACEMENT.NEWS_BOTTOM} />
    </div>
  )
}
