import { Fragment } from 'react'
import { Bell } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import ClassifiedAdRequestForm from '@/components/ClassifiedAdRequestForm/ClassifiedAdRequestForm'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import EmptyState from '@/components/EmptyState/EmptyState'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { useClassifiedsList, useClassifiedCategories, classifiedKeys, type TaxonomyData } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { listHead } from '@/lib/sectionCopy'
import { hiddenEntryKey, useHiddenContent } from '@/lib/hiddenContent'
import { fetchClassifieds } from '@/services/classifiedsService'
import { useUiStore } from '@/store/uiStore'
import type { ListQuery } from '@/types'
import './ClassifiedsPage.css'

const CLASSIFIED_PRICE_FILTERS = [
  { slug: 'fixed', label: 'قیمت ثابت' },
  { slug: 'negotiable', label: 'توافقی' },
  { slug: 'free', label: 'رایگان' },
  { slug: 'per_month', label: 'ماهانه' },
] as const

const CLASSIFIED_SORT_OPTIONS = [
  { slug: '', label: 'جدیدترین' },
  { slug: 'price_asc', label: 'ارزان‌ترین' },
  { slug: 'price_desc', label: 'گران‌ترین' },
] as const

export default function ClassifiedsPage() {
  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const activeCity = searchParams.get('city') ?? ''
  const activePriceType = searchParams.get('priceType') ?? ''
  const rawSort = searchParams.get('sort') ?? ''
  const activeSort =
    rawSort === 'price_asc' || rawSort === 'price_desc' ? rawSort : undefined
  const categories = useClassifiedCategories()
  const openPushModal = useUiStore((s) => s.openPushModal)
  const categoriesData: TaxonomyData = categories.data
  const categoryLabel = activeCategory
    ? findLabel(categoriesData.categories, activeCategory)
    : ''
  const head = listHead('classifieds', categoryLabel || null)

  useDocumentTitle(head.title)
  usePageHead({
    ...head,
    path: pathname + search,
    type: 'website',
  })
  const activeSearch = (searchParams.get('q') ?? '').trim()
  const params: ListQuery = {
    category: activeCategory || undefined,
    city: activeCity || undefined,
    priceType: activePriceType || undefined,
    sort: activeSort,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    q: activeSearch.length >= 2 ? activeSearch : undefined,
  }
  const classifieds = useClassifiedsList(params)
  const hiddenEntries = useHiddenContent()
  const hiddenKeys = new Set(hiddenEntries.map((entry) => entry.key))
  const items = (classifieds.data?.items ?? []).filter(
    (ad) => !hiddenKeys.has(hiddenEntryKey('classified', ad.id)),
  )
  const infeedAfterIndex = items.length > 5 ? 4 : items.length >= 3 ? 2 : -1
  const { isError, error, refetch } = classifieds

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    classifieds.data?.nextCursor,
    (cursor) => ({
      queryKey: classifiedKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchClassifieds({ ...params, cursor }, { signal }),
    }),
    !classifieds.isPlaceholderData,
  )

  const filterHref = (key: 'category' | 'city' | 'priceType' | 'sort', slug: string) => {
    const rest = new URLSearchParams(search)
    if (slug) rest.set(key, slug)
    else rest.delete(key)
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  return (
    <div className="container page">
      <AdSlot placement={PLACEMENT.CLASSIFIEDS_TOP} priority />

      <header className="page-header classifieds-page__header">
        <div>
          <h1 className="page-title">{head.title}</h1>
          <p className="page-description">{head.description}</p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm push-trigger-btn"
            aria-label="دریافت نوتیفیکیشن"
            title="دریافت نوتیفیکیشن"
            onClick={() =>
              openPushModal({
                channel: 'classified',
                category: activeCategory || undefined,
              })
            }
          >
            <Bell size={18} className="push-trigger-btn__icon" aria-hidden="true" />
            <span className="push-trigger-btn__label">دریافت نوتیفیکیشن</span>
          </button>
          <ClassifiedAdRequestForm />
        </div>
      </header>

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در آگهی‌های متفرقه"
      >
        {/* دسته‌ها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو (مثل اخبار و کار) */}
        <FilterDropdown
          label="دسته‌های آگهی متفرقه"
          items={[
            { key: 'all', label: 'همه دسته‌ها', to: filterHref('category', ''), active: !activeCategory },
            ...categoriesData.categories.map((category) => ({
              key: category.slug,
              label: category.label,
              to: filterHref('category', category.slug),
              active: activeCategory === category.slug,
            })),
          ]}
        />
        <FilterDropdown
          label="شهرهای آگهی متفرقه"
          items={[
            { key: 'all', label: 'همه شهرها', to: filterHref('city', ''), active: !activeCity },
            ...categoriesData.locations.map((city) => ({
              key: city.slug,
              label: city.label,
              to: filterHref('city', city.slug),
              active: activeCity === city.slug,
            })),
          ]}
        />
        <FilterDropdown
          label="نوع قیمت"
          items={[
            { key: 'all', label: 'همه قیمت‌ها', to: filterHref('priceType', ''), active: !activePriceType },
            ...CLASSIFIED_PRICE_FILTERS.map((item) => ({
              key: item.slug,
              label: item.label,
              to: filterHref('priceType', item.slug),
              active: activePriceType === item.slug,
            })),
          ]}
        />
        <FilterDropdown
          label="مرتب‌سازی"
          items={CLASSIFIED_SORT_OPTIONS.map((item) => ({
            key: item.slug || 'newest',
            label: item.label,
            to: filterHref('sort', item.slug),
            active: (activeSort ?? '') === item.slug,
          }))}
        />
      </ListSearch>

      <SavedSearchAlert
        kind="classified"
        category={activeCategory}
        query={activeSearch.length >= 2 ? activeSearch : ''}
      />

      {classifieds.isPending && (
        <ListSkeleton variant="classified" label="در حال دریافت آگهی‌ها…" />
      )}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={classifieds.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری آگهی‌های متفرقه"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!classifieds.isPending && !isError && !items.length && (
        <EmptyState
          title={
            activeSearch ? 'آگهی‌ای با این عبارت پیدا نشد' : 'آگهی‌ای در این دسته نیست'
          }
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <>
          <h2 className="sr-only">فهرست آگهی‌های متفرقه</h2>
          <div
            id="classifieds-results"
            tabIndex={-1}
            className={`card-grid${classifieds.isPlaceholderData ? ' is-refreshing' : ''}`}
            aria-busy={classifieds.isPlaceholderData}
          >
            {items.map((item, index) => (
              <Fragment key={item.id}>
                <ClassifiedCard item={item} highlight={activeSearch} />
                {/* کارت میان فهرست: برای فهرست بلند بعد از کارت پنجم و برای ۳ تا ۵
                    آگهی بعد از ردیف اول (کارت سوم) داخل خود شبکه رندر می‌شود. */}
                {index === infeedAfterIndex && (
                  <AdSlot placement={PLACEMENT.CLASSIFIEDS_INFEED} className="ad-slot--infeed" />
                )}
              </Fragment>
            ))}
          </div>
        </>
      )}

      <Pagination
        page={paging.page}
        busy={classifieds.isPlaceholderData}
        resultsId="classifieds-results"
        hasMore={Boolean(classifieds.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={classifieds.data?.nextCursor ?? null}
        pageSize={paging.limit}
        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {/* جایگاه پایین صفحه، بعد از صفحه‌بندی. جایگاه میان‌فهرست حالا داخل
          خودِ شبکهٔ کارت‌هاست (بالاتر)، پس دو کادر تبلیغ پشت سر هم نمی‌سازد. */}
      <AdSlot placement={PLACEMENT.CLASSIFIEDS_BOTTOM} />
    </div>
  )
}
