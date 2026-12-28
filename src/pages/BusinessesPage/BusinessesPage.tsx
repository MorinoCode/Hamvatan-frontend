import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import BusinessSubmitForm from '@/components/BusinessSubmitForm/BusinessSubmitForm'
import EmptyState from '@/components/EmptyState/EmptyState'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import { ROUTES } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { BUSINESS_CATEGORIES, CITIES, findLabel } from '@/constants/categories'
import { useBusinessesList, useBusinessCategories, businessKeys, type TaxonomyData } from '@/hooks/useBusinesses'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { listHead } from '@/lib/sectionCopy'
import { apiClient } from '@/services/apiClient'
import { fetchBusinesses } from '@/services/businessesService'
import type { ListQuery } from '@/types'
import './BusinessesPage.css'

const MAX_HUB_LINKS = 12

export default function BusinessesPage() {
  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const activeCity = searchParams.get('city') ?? ''
  const categories = useBusinessCategories()
  const categoriesData: TaxonomyData = categories.data
  const categoryLabel = activeCategory
    ? findLabel(categoriesData.categories, activeCategory)
    : ''
  const head = listHead('businesses', categoryLabel || null)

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
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    q: activeSearch.length >= 2 ? activeSearch : undefined,
  }
  const businesses = useBusinessesList(params)
  const items = businesses.data?.items ?? []
  const { isError, error, refetch } = businesses

  const cityHubsQuery = useQuery({
    queryKey: ['sitemap', 'business-cities'],
    queryFn: ({ signal }) =>
      apiClient.get<{ items: Array<{ slug: string }> }>('/sitemap/business-cities', { signal }),
    staleTime: 10 * 60 * 1000,
    retry: false,
  })

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    businesses.data?.nextCursor,
    (cursor) => ({
      queryKey: businessKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchBusinesses({ ...params, cursor }, { signal }),
    }),
    !businesses.isPlaceholderData,
  )

  const filterHref = (key: 'category' | 'city', slug: string) => {
    const rest = new URLSearchParams(search)
    if (slug) rest.set(key, slug)
    else rest.delete(key)
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  const cityPool = categoriesData.locations.length ? categoriesData.locations : CITIES
  const categoryPool = categoriesData.categories.length
    ? categoriesData.categories
    : BUSINESS_CATEGORIES
  const sitemapPairs = (cityHubsQuery.data?.items ?? [])
    .map((entry) => {
      const [citySlug = '', categorySlug = ''] = entry.slug.split('/')
      const city = cityPool.find((c) => c.slug === citySlug)
      const cat = categoryPool.find((c) => c.slug === categorySlug)
      return city && cat ? { citySlug: city.slug, cityLabel: city.label, categorySlug: cat.slug, categoryLabel: cat.label } : null
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))

  const matchingSitemap = activeCategory
    ? sitemapPairs.filter((entry) => entry.categorySlug === activeCategory)
    : sitemapPairs
  const hubLinks = (
    matchingSitemap.length
      ? matchingSitemap
      : cityPool.slice(0, 4).flatMap((city) => {
          const cats = activeCategory
            ? categoryPool.filter((c) => c.slug === activeCategory)
            : categoryPool.slice(0, 3)
          return cats.map((cat) => ({
            citySlug: city.slug,
            cityLabel: city.label,
            categorySlug: cat.slug,
            categoryLabel: cat.label,
          }))
        })
  ).slice(0, MAX_HUB_LINKS)

  return (
    <div className="container page businesses-page">
      <AdSlot placement={PLACEMENT.BUSINESSES_TOP} priority />

      <header className="page-header businesses-page__header">
        <div>
          <h1 className="page-title">{head.title}</h1>
          <p className="page-description">{head.description}</p>
        </div>
        <div className="page-header__actions">
          <BusinessSubmitForm />
        </div>
      </header>

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در کسب‌وکارها"
      >
        {/* دسته‌ها و شهرها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو (مثل کاریابی و آگهی‌ها) */}
        <FilterDropdown
          label="دسته‌های کسب‌وکار"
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
          label="شهر"
          items={[
            { key: 'all', label: 'همه شهرها', to: filterHref('city', ''), active: !activeCity },
            ...cityPool.map((city) => ({
              key: city.slug,
              label: city.label,
              to: filterHref('city', city.slug),
              active: activeCity === city.slug,
            })),
          ]}
        />
      </ListSearch>

      {businesses.isPending && (
        <ListSkeleton variant="business" label="در حال دریافت کسب‌وکارها…" />
      )}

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
          title={
            activeSearch ? 'کسب‌وکاری با این عبارت پیدا نشد' : 'کسب‌وکاری در این دسته نیست'
          }
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید یا کمی بعد سر بزنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <>
          <h2 className="sr-only">فهرست کسب‌وکارها</h2>
          <div
            id="businesses-results"
            tabIndex={-1}
            className={`card-grid${businesses.isPlaceholderData ? ' is-refreshing' : ''}`}
            aria-busy={businesses.isPlaceholderData}
          >
            {items.map((business) => (
              <BusinessCard key={business.id} business={business} highlight={activeSearch} />
            ))}
          </div>
        </>
      )}

      <Pagination
        page={paging.page}
        busy={businesses.isPlaceholderData}
        resultsId="businesses-results"
        hasMore={Boolean(businesses.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={businesses.data?.nextCursor ?? null}
        pageSize={paging.limit}

        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {hubLinks.length > 0 && (
        <nav className="city-hub-strip" aria-label="شهرها و دسته‌های فعال کسب‌وکار">
          <h2 className="city-hub-strip__title">شهرها و دسته‌های فعال</h2>
          <ul className="city-hub-strip__list">
            {hubLinks.map((hub) => (
              <li key={`${hub.citySlug}/${hub.categorySlug}`}>
                <Link
                  className="city-hub-strip__link"
                  to={ROUTES.businessCity(hub.citySlug, hub.categorySlug)}
                >
                  {hub.categoryLabel} در {hub.cityLabel}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* بنر پایین صفحه، بعد از صفحه‌بندی؛ جایگاه مستقل از بنر بالای فهرست. */}
      <AdSlot placement={PLACEMENT.BUSINESSES_BOTTOM} />
    </div>
  )
}
