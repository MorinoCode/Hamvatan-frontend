import { Link, useLocation } from 'react-router-dom'
import CardStats from '@/components/CardStats/CardStats'
import HighlightText from '@/components/HighlightText/HighlightText'
import { ROUTES } from '@/config/routes'
import { CITIES, JOB_TYPES, findLabel } from '@/constants/categories'
import { useJobDetailPrefetch } from '@/hooks/useJobDetailPrefetch'
import type { Job } from '@/types'
import { formatDate } from '@/utils/format'
import './JobCard.css'

interface JobCardProps {
  job: Job
  /** عبارت جست‌وجوی فعال؛ فقط برای برجسته‌سازی متن، نه تغییر داده. */
  highlight?: string
}

export default function JobCard({ job, highlight }: JobCardProps) {
  const typeLabel = findLabel(JOB_TYPES, job.type)
  const cityLabel = findLabel(CITIES, job.city?.toLowerCase(), job.city)
  // با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس)، خود آگهی و چانک صفحهٔ جزئیاتش
  // گرم می‌شود تا کلیک بدون لودینگ باز شود (کم‌داده/اتصال کند گارد دارد).
  const { pathname } = useLocation()
  const prefetch = useJobDetailPrefetch(job.slug, { currentPathname: pathname })

  return (
    // هندلرها روی کل کارت‌اند و فوکوس از لینک داخلی حباب می‌کند.
    <article
      className="job-card card"
      onPointerEnter={prefetch.onHover}
      onFocus={prefetch.onHover}
      onPointerDown={prefetch.onPress}
      onTouchStart={prefetch.onPress}
    >
      {/* تیتر و نوع همکاری در یک خط: برچسب روبه‌روی تیتر، تا بالای کارت فضای اضافه نگیرد */}
      <div className="job-card__head">
        <h3 className="job-card__title">
          <Link to={ROUTES.jobDetail(job.slug)}>
            <HighlightText text={job.title} query={highlight} />
          </Link>
        </h3>
        {typeLabel && (
          <span className={`badge badge--accent badge--job-${job.type}`}>{typeLabel}</span>
        )}
      </div>

      <p className="job-card__company">{job.company}</p>

      {/* فهرست فقط summary می‌آورد؛ description برای کش/پاسخ قدیمی fallback است. */}
      <p className="job-card__description">
        <HighlightText text={job.summary ?? job.description} query={highlight} />
      </p>

      {/* ردیف آمار مشترک با کارت خبر: شهر، حقوق، و تاریخ انتشار در انتها (چپ) */}
      <CardStats
        className="job-card__meta"
        items={[
          { label: 'شهر', value: cityLabel },
          { label: 'حقوق', value: job.salary, className: 'job-card__salary' },
          { label: 'انتشار', value: formatDate(job.publishedAt), end: true },
        ]}
      />

      {/* کل کارت در دسکتاپ کلیک‌پذیر است (نه فقط تیتر). لینک تکراری و نامرئی
          است: aria-hidden و tabIndex=-1 تا صفحه‌خوان/صفحه‌کلید یک توقف
          اضافه نبیند؛ در موبایل CSS آن را پنهان می‌کند. */}
      <Link className="card-hit-area" to={ROUTES.jobDetail(job.slug)} aria-hidden="true" tabIndex={-1} />
    </article>
  )
}
