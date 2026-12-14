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
  const cityLabel = findLabel(CITIES, citySlug, citySlug)
  const categoryLabel = findLabel(
    isJobs ? JOB_CATEGORIES : BUSINESS_CATEGORIES,
    categorySlug,
    categorySlug,
  )
  const title = landingTitle(kind, cityLabel, categoryLabel)
  const sectionPath = isJobs ? ROUTES.jobs() : ROUTES.businesses()
  const categoryPath = isJobs ? ROUTES.jobs(categorySlug) : ROUTES.businesses(categorySlug)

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
    </header>
  )
}
