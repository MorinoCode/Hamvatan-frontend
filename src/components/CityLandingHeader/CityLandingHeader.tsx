import { Link } from 'react-router-dom'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import {
  BUSINESS_CATEGORIES,
  CITIES,
  JOB_CATEGORIES,
  findLabel,
} from '@/constants/categories'
import { ROUTES } from '@/config/routes'
import { landingIntro, landingTitle, type LandingKind } from '@/lib/landingCopy'
import './CityLandingHeader.css'

interface CityLandingHeaderProps {
  kind: LandingKind
  citySlug: string
  categorySlug: string
  /** تعداد واقعی نتایج؛ تا رسیدن داده `undefined` است و متن بدون عدد می‌آید. */
  total?: number
  /** نام یک نتیجهٔ واقعی برای یکتاشدن متن معرفی. */
  sample?: string
}

export default function CityLandingHeader({
  kind,
  citySlug,
  categorySlug,
  total,
  sample,
}: CityLandingHeaderProps) {
  const isJobs = kind === 'jobs'
  const categoryList = isJobs ? JOB_CATEGORIES : BUSINESS_CATEGORIES
  const cityLabel = findLabel(CITIES, citySlug, citySlug)
  const categoryLabel = findLabel(categoryList, categorySlug, categorySlug)
  const title = landingTitle(kind, cityLabel, categoryLabel)
  const sectionPath = isJobs ? ROUTES.jobs() : ROUTES.businesses()
  const categoryPath = isJobs ? ROUTES.jobs(categorySlug) : ROUTES.businesses(categorySlug)
  const landingPath = isJobs ? ROUTES.jobCity : ROUTES.businessCity

  const knownCity = CITIES.some((c) => c.slug === citySlug)
  const knownCategory = categoryList.some((c) => c.slug === categorySlug)
  const otherCities = knownCategory
    ? CITIES.filter((c) => c.slug !== citySlug).slice(0, 6)
    : []
  const otherCategories = knownCity
    ? categoryList.filter((c) => c.slug !== categorySlug).slice(0, 6)
    : []

  return (
    <header className="city-landing__header">
      {/* همان سه سطح `landingCrumbs` در JSON-LD؛ آخرین سطح = عنوان h1. */}
      <DetailBreadcrumb kind={isJobs ? 'jobs' : 'businesses'} current={title} />

      <h1 className="page-title">{title}</h1>
      <p className="page-description city-landing__lead">
        {landingIntro({ kind, cityLabel, categoryLabel, total, sample })}
      </p>

      <div className="city-landing__links">
        <Link className="btn btn--ghost" to={sectionPath}>
          {isJobs ? 'همهٔ آگهی‌های کاری' : 'همهٔ کسب‌وکارها'}
        </Link>
        <Link className="btn btn--ghost" to={categoryPath}>
          همهٔ {categoryLabel}
        </Link>
      </div>

      {(otherCities.length > 0 || otherCategories.length > 0) && (
        <div className="city-landing__siblings">
          {otherCities.length > 0 && (
            <nav
              className="city-landing__sibling-group"
              aria-label={`${categoryLabel} در شهرهای دیگر سوئد`}
            >
              <span className="city-landing__sibling-label">شهرهای دیگر:</span>
              <div className="city-landing__sibling-pills">
                {otherCities.map((city) => (
                  <Link
                    key={city.slug}
                    className="city-landing__pill"
                    to={landingPath(city.slug, categorySlug)}
                  >
                    {city.label}
                  </Link>
                ))}
              </div>
            </nav>
          )}

          {otherCategories.length > 0 && (
            <nav
              className="city-landing__sibling-group"
              aria-label={`دسته‌های دیگر در ${cityLabel}`}
            >
              <span className="city-landing__sibling-label">دسته‌های دیگر در {cityLabel}:</span>
              <div className="city-landing__sibling-pills">
                {otherCategories.map((cat) => (
                  <Link
                    key={cat.slug}
                    className="city-landing__pill"
                    to={landingPath(citySlug, cat.slug)}
                  >
                    {cat.label}
                  </Link>
                ))}
              </div>
            </nav>
          )}
        </div>
      )}
    </header>
  )
}
