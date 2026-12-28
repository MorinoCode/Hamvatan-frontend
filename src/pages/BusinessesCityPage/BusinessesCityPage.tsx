import { useLocation, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import CityLandingHeader from '@/components/CityLandingHeader/CityLandingHeader'
import EmptyState from '@/components/EmptyState/EmptyState'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { businessKeys, useBusinessesList, useBusinessCategories } from '@/hooks/useBusinesses'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { landingHead } from '@/lib/landingCopy'
import { fetchBusinesses } from '@/services/businessesService'
import type { ListQuery } from '@/types'
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage'

/** صفحهٔ لندینگ «کسب‌وکار دسته در شهر»؛ دادهٔ همان API فهرست با فیلتر city. */
export default function BusinessesCityPage() {
  const { city = '', category = '' } = useParams<{ city: string; category: string }>()
  const { data: taxonomy } = useBusinessCategories()
  const categories = taxonomy.categories
  const locations = taxonomy.locations

  // اعتبارسنجی شهر و دسته در برابر taxonomy
  const cityEntry = locations.find((c) => c.slug === city)
  const categoryEntry = categories.find((c) => c.slug === category)
  const invalid = Boolean((city && !cityEntry) || (category && !categoryEntry))

  const cityLabel = cityEntry?.label ?? findLabel(locations, city, city)
  const categoryLabel = categoryEntry?.label ?? findLabel(categories, category, category)

  const paging = useListUrlState()
  const params: ListQuery = {
    city: city || undefined,
    category: category || undefined,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    includeTotal: true,
  }
  const businesses = useBusinessesList(params, { enabled: !invalid })
  const items = businesses.data?.items ?? []
  const { isError, error, refetch } = businesses
  // در گذر بین دو ترکیب، دادهٔ قبلی placeholder است و نباید در متن/شمارش بیاید.
  const settled = !businesses.isPlaceholderData
  const total = settled ? businesses.data?.total : undefined

  // canonical فقط مسیر ترکیب شهر×دسته است (مثل SSR، بدون `?cursor=`).
  // صفحهٔ بدون محتوا در سرور ۴۰۴ و بدون canonical است؛ کلاینت هم همان می‌کند.
  const { pathname } = useLocation()
  const head = landingHead({ kind: 'businesses', cityLabel, categoryLabel, total })
  // عنوان تب هم از همان منبع، وگرنه صفحهٔ ۴۰۴ در سرور «… — پیدا نشد» دارد.
  useDocumentTitle(invalid ? 'صفحه پیدا نشد' : head.title)
  usePageHead({
    title: invalid ? 'صفحه پیدا نشد' : head.title,
    description: invalid
      ? 'آدرس وجود ندارد یا جابه‌جا شده است.'
      : head.description,
    path: invalid || head.noindex ? null : pathname,
    type: 'website',
    noindex: invalid || head.noindex,
  })

  useNextPagePrefetch(
    businesses.data?.nextCursor,
    (cursor) => ({
      queryKey: businessKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchBusinesses({ ...params, cursor }, { signal }),
    }),
    settled && !invalid,
  )

  const isEmptyLanding = !businesses.isPending && !isError && settled && total === 0

  // ترکیب نامعتبر یا خالی (`total === 0`) در SSR کد ۴۰۴ دارد؛ در SPA هم همان رفتار.
  if (invalid || isEmptyLanding) {
    return <NotFoundPage />
  }

  return (
    <div className="container page city-landing">
      <AdSlot placement={PLACEMENT.BUSINESSES_TOP} priority />

      <CityLandingHeader
        kind="businesses"
        citySlug={city}
        categorySlug={category}
        total={total}
        sample={settled ? items[0]?.name : undefined}
      />

      {businesses.isPending && <ListSkeleton variant="business" label="در حال دریافت کسب‌وکارها…" />}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={businesses.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری کسب‌وکارها"
          description="نمی‌توانم کسب‌وکارها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!businesses.isPending && !isError && !items.length && (
        <EmptyState
          title="کسب‌وکاری در این شهر و دسته نیست"
          description="ترکیب شهر یا دستهٔ دیگری را از لینک‌های بالای صفحه انتخاب کنید."
        />
      )}

      {Boolean(items.length) && (
        <div
          id="city-businesses-results"
          tabIndex={-1}
          className={`card-grid city-landing__grid${businesses.isPlaceholderData ? ' is-refreshing' : ''}`}
          aria-busy={businesses.isPlaceholderData}
        >
          {items.map((business) => (
            <BusinessCard key={business.id} business={business} />
          ))}
        </div>
      )}

      <Pagination
        page={paging.page}
        busy={businesses.isPlaceholderData}
        resultsId="city-businesses-results"
        hasMore={Boolean(businesses.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={businesses.data?.nextCursor ?? null}
        pageSize={paging.limit}

        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />
    </div>
  )
}
