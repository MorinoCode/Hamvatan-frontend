import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import EmptyState from '@/components/EmptyState/EmptyState'
import JobCard from '@/components/JobCard/JobCard'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import NewsCard from '@/components/NewsCard/NewsCard'
import PageLoader from '@/components/PageLoader/PageLoader'
import { ROUTES } from '@/config/routes'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { fetchGlobalSearch } from '@/services/searchService'
import './SearchPage.css'

type SearchTab = 'all' | 'news' | 'jobs' | 'classifieds' | 'businesses'

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeQuery = (searchParams.get('q') ?? '').trim()
  const [draft, setDraft] = useState(activeQuery)
  const [activeTab, setActiveTab] = useState<SearchTab>('all')

  const [lastUrlQuery, setLastUrlQuery] = useState(activeQuery)
  if (activeQuery !== lastUrlQuery) {
    setLastUrlQuery(activeQuery)
    setDraft(activeQuery)
    setActiveTab('all')
  }

  useDocumentTitle(activeQuery ? `جست‌وجو: ${activeQuery}` : 'جست‌وجوی سراسری')
  usePageHead({
    title: activeQuery ? `جست‌وجو: ${activeQuery}` : 'جست‌وجوی سراسری',
    description: 'جست‌وجوی یکپارچه در اخبار سوئد، آگهی‌های کاری، نیازمندی‌ها و کسب‌وکارهای ایرانی در سوئد.',
    path: null,
    noindex: true,
    type: 'website',
  })

  const enabled = activeQuery.length >= 2
  const search = useQuery({
    queryKey: ['global-search', activeQuery],
    queryFn: ({ signal }) => fetchGlobalSearch(activeQuery, 8, { signal }),
    enabled,
    staleTime: 60_000,
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const clean = draft.trim()
    if (!clean) {
      setSearchParams({}, { replace: true })
      return
    }
    setSearchParams({ q: clean }, { replace: true })
  }

  const data = search.data
  const tabs: Array<{ key: SearchTab; label: string; count: number }> = [
    { key: 'all', label: 'همه', count: data?.total ?? 0 },
    { key: 'news', label: 'اخبار', count: data?.news.length ?? 0 },
    { key: 'jobs', label: 'کاریابی', count: data?.jobs.length ?? 0 },
    { key: 'classifieds', label: 'آگهی‌ها', count: data?.classifieds.length ?? 0 },
    { key: 'businesses', label: 'کسب‌وکارها', count: data?.businesses.length ?? 0 },
  ]

  const showSection = (key: Exclude<SearchTab, 'all'>) =>
    activeTab === 'all' || activeTab === key

  return (
    <div className="container page search-page">
      <header className="page-header">
        <h1 className="page-title">جست‌وجوی سراسری</h1>
        <p className="page-description">
          در میان اخبار سوئد، آگهی‌های کاری، نیازمندی‌ها و کسب‌وکارهای هم‌وطن جست‌وجو کنید.
        </p>
      </header>

      <form className="search-page__form" role="search" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="global-search-input">
          عبارت جست‌وجو
        </label>
        <input
          id="global-search-input"
          className="search-page__input"
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="مثلاً: استکهلم، برنامه‌نویس، رستوران، آپارتمان…"
          maxLength={80}
        />
        <button type="submit" className="btn btn--primary">
          جست‌وجو
        </button>
      </form>

      {!enabled && (
        <EmptyState
          title="عبارت مورد نظرتان را وارد کنید"
          description="حداقل ۲ نویسه بنویسید تا نتایج هر چهار بخش سایت یک‌جا نمایش داده شوند."
        />
      )}

      {enabled && search.isPending && <PageLoader label="در حال جست‌وجو در همهٔ بخش‌ها…" />}

      {enabled && search.isError && (
        <ListErrorBoundary
          error={search.error}
          isError={search.isError}
          isPlaceholderData={false}
          onRetry={() => search.refetch()}
          title="جست‌وجو انجام نشد"
          description="در دریافت نتایج مشکلی پیش آمد؛ دوباره تلاش کنید."
        />
      )}

      {enabled && data && (
        <>
          <div className="search-page__tabs" role="tablist" aria-label="فیلتر بخش نتایج">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`search-page__tab${activeTab === tab.key ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {data.total === 0 && (
            <EmptyState
              title={`نتیجه‌ای برای «${activeQuery}» پیدا نشد`}
              description="املای عبارت را بررسی کنید یا واژهٔ ساده‌تری را جست‌وجو کنید."
            />
          )}

          {showSection('news') && data.news.length > 0 && (
            <section className="search-page__section">
              <div className="search-page__section-head">
                <h2>اخبار ({data.news.length})</h2>
                <Link to={`${ROUTES.news()}?q=${encodeURIComponent(activeQuery)}`}>
                  همهٔ نتایج اخبار
                </Link>
              </div>
              <div className="card-grid">
                {data.news.map((item) => (
                  <NewsCard key={item.id} item={item} highlight={activeQuery} />
                ))}
              </div>
            </section>
          )}

          {showSection('jobs') && data.jobs.length > 0 && (
            <section className="search-page__section">
              <div className="search-page__section-head">
                <h2>آگهی‌های کاری ({data.jobs.length})</h2>
                <Link to={`${ROUTES.jobs()}?q=${encodeURIComponent(activeQuery)}`}>
                  همهٔ نتایج کاریابی
                </Link>
              </div>
              <div className="card-grid">
                {data.jobs.map((job) => (
                  <JobCard key={job.id} job={job} highlight={activeQuery} />
                ))}
              </div>
            </section>
          )}

          {showSection('classifieds') && data.classifieds.length > 0 && (
            <section className="search-page__section">
              <div className="search-page__section-head">
                <h2>آگهی‌های متفرقه ({data.classifieds.length})</h2>
                <Link to={`${ROUTES.classifieds()}?q=${encodeURIComponent(activeQuery)}`}>
                  همهٔ نتایج نیازمندی‌ها
                </Link>
              </div>
              <div className="card-grid">
                {data.classifieds.map((ad) => (
                  <ClassifiedCard key={ad.id} item={ad} highlight={activeQuery} />
                ))}
              </div>
            </section>
          )}

          {showSection('businesses') && data.businesses.length > 0 && (
            <section className="search-page__section">
              <div className="search-page__section-head">
                <h2>کسب‌وکارها ({data.businesses.length})</h2>
                <Link to={`${ROUTES.businesses()}?q=${encodeURIComponent(activeQuery)}`}>
                  همهٔ نتایج کسب‌وکارها
                </Link>
              </div>
              <div className="card-grid">
                {data.businesses.map((business) => (
                  <BusinessCard key={business.id} business={business} highlight={activeQuery} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
