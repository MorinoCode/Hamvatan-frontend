import { Link } from 'react-router-dom'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import JobCard from '@/components/JobCard/JobCard'
import { ROUTES } from '@/config/routes'
import { CLASSIFIED_CATEGORIES, JOB_CATEGORIES, findLabel } from '@/constants/categories'
import type { Classified, ExpiredListingDetails, Job } from '@/types'
import { formatDate } from '@/utils/format'
import './ExpiredListing.css'

interface ExpiredListingProps {
  details: ExpiredListingDetails
  similar: Job[] | Classified[]
}

/**
 * صفحهٔ دوستانهٔ آگهی منقضی.
 *
 * API برای این URL کد ۴۱۰ می‌دهد؛ اینجا کاربر به‌جای صفحهٔ خالی، علت را
 * می‌بیند و آگهی‌های زندهٔ همان دسته را باز می‌کند. محتوای آگهی منقضی (متن و
 * تماس) عمداً نمایش داده نمی‌شود.
 */
export default function ExpiredListing({ details, similar }: ExpiredListingProps) {
  const isJob = details.kind === 'job'
  const categoryLabel = details.category
    ? findLabel(isJob ? JOB_CATEGORIES : CLASSIFIED_CATEGORIES, details.category, details.category)
    : null
  const listUrl = isJob ? ROUTES.jobs(details.category || undefined) : ROUTES.classifieds(details.category || undefined)
  const sectionLabel = isJob ? 'آگهی‌های کاری' : 'آگهی‌های متفرقه'

  return (
    <div className="container page expired-listing">
      <section className="expired-listing__notice" aria-labelledby="expired-listing-title">
        <span className="badge expired-listing__badge">منقضی شده</span>
        <h1 id="expired-listing-title" className="expired-listing__title">
          این آگهی منقضی شده است
        </h1>
        <p className="expired-listing__text">
          «{details.title}» دیگر روی سایت فعال نیست و امکان تماس یا درخواست برای آن وجود
          ندارد. آگهی‌های تازهٔ همین دسته را ببینید.
        </p>

        <p className="expired-listing__meta meta">
          {categoryLabel && <span>دسته: {categoryLabel}</span>}
          {details.expiredAt && <span>تاریخ انقضا: {formatDate(details.expiredAt)}</span>}
        </p>

        <div className="expired-listing__actions">
          <Link to={listUrl} className="btn btn--primary">
            مشاهده {sectionLabel} تازه
          </Link>
        </div>
      </section>

      <section className="expired-listing__similar" aria-labelledby="expired-similar-title">
        <h2 id="expired-similar-title" className="expired-listing__similar-title">
          {categoryLabel ? `آگهی‌های مشابه در ${categoryLabel}` : 'آگهی‌های تازهٔ همین بخش'}
        </h2>

        {similar.length > 0 ? (
          <div className="card-grid">
            {isJob
              ? (similar as Job[]).map((job) => <JobCard key={job.id} job={job} />)
              : (similar as Classified[]).map((item) => (
                  <ClassifiedCard key={item.id} item={item} />
                ))}
          </div>
        ) : (
          <p className="expired-listing__empty">
            هنوز آگهی تازه‌ای در این دسته ثبت نشده است. از فهرست کامل {sectionLabel} دیدن کنید.
          </p>
        )}
      </section>

      <Link to={listUrl} className="expired-listing__back">
        ← بازگشت به {sectionLabel}
      </Link>
    </div>
  )
}
