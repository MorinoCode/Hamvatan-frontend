import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import JobCard from '@/components/JobCard/JobCard'
import PageLoader from '@/components/PageLoader/PageLoader'
import ReportContent from '@/components/ReportContent/ReportContent'
import { ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, JOB_CATEGORIES, JOB_TYPES, findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { safeTargetUrl } from '@/lib/url'
import { jobKeys, useJobItem, useSimilarJobs } from '@/hooks/useJobs'
import type { ExpiredListingContext, Job } from '@/types'
import { formatDate } from '@/utils/format'
import './JobDetailPage.css'

export default function JobDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const queryClient = useQueryClient()
  const { data: job, isLoading, error, isError, refetch } = useJobItem(slug)
  const similar = useSimilarJobs(slug)
  // در SSR خطا در دسترس صفحه نیست، ولی بستهٔ ۴۱۰ (جزئیات + مشابه‌ها) در کش
  // hydrate شده است تا همان HTML صفحهٔ منقضی با کد ۴۱۰ ساخته شود.
  const cachedExpired = queryClient.getQueryData<ExpiredListingContext<Job>>(
    jobKeys.expired(slug ?? ''),
  )
  const expired = job ? null : (expiredListingDetails(error) ?? cachedExpired?.details ?? null)
  const similarItems = similar.data ?? cachedExpired?.similar ?? []

  useDocumentTitle(expired ? `${expired.title} — آگهی منقضی شده` : job?.title)
  // همان عنوان/توضیح/robotsی که سرور برای این صفحه می‌سازد (خانه و ۴۱۰).
  usePageHead({
    title: expired ? `${expired.title} — آگهی منقضی شده` : job ? `${job.title} — ${job.company}` : '',
    description: expired
      ? 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.'
      : (job?.description ?? '').slice(0, 160) || SITE_DESCRIPTION,
    noindex: Boolean(expired),
  })

  // ۴۱۰ یک پاسخ نهایی است؛ حتی اگر کوئری هم‌زمان در حال retry باشد صفحهٔ
  // منقضی را نشان می‌دهیم (و در SSR همان HTML با کد ۴۱۰ می‌آید).
  if (expired) {
    return <ExpiredListing details={expired} similar={similarItems} />
  }

  if (isLoading) return <PageLoader label="در حال دریافت آگهی…" />

  if (isError) {
    return (
      <div className="container page">
        <DetailErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={false}
          onRetry={() => refetch()}
          title="خطا در بارگذاری آگهی"
          description="نمی‌توانم آگهی را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      </div>
    )
  }

  if (!job) {
    return (
      <div className="container page">
        <EmptyState
          title="این آگهی پیدا نشد"
          description="ممکن است آدرس اشتباه باشد یا آگهی منقضی شده باشد."
        />
      </div>
    )
  }

  // یک خط خالی بین پاراگراف‌ها، متن کامل آگهی را در صفحه جزئیات می‌شکند.
  const paragraphs = (job.description ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
  // فقط http(s)؛ `javascript:` و `data:` هرگز href نمی‌شوند.
  const applyHref = safeTargetUrl(job.applyUrl)

  return (
    <div className="container page job-detail">
      <AdSlot placement={PLACEMENT.JOB_TOP} priority />

      {/* همان مسیر BreadcrumbList: خانه → آگهی‌های کاری → آگهی. */}
      <DetailBreadcrumb kind="jobs" current={job.title} />

      <header className="job-detail__header">
        {findLabel(JOB_TYPES, job.type) && (
          <span className="badge badge--accent">{findLabel(JOB_TYPES, job.type)}</span>
        )}
        <div className="job-detail__headline">
          <h1 className="job-detail__title">{job.title}</h1>
          <p className="job-detail__company">{job.company}</p>
        </div>
      </header>

      <dl className="job-detail__facts">
        <div>
          <dt>دسته شغلی</dt>
          <dd>{findLabel(JOB_CATEGORIES, job.category, '—')}</dd>
        </div>
        <div>
          <dt>شهر</dt>
          <dd>{findLabel(CITIES, job.city?.toLowerCase(), job.city ?? '—')}</dd>
        </div>
        <div>
          <dt>حقوق</dt>
          <dd>{job.salary ?? 'توافقی'}</dd>
        </div>
        <div>
          <dt>تاریخ انتشار</dt>
          <dd>{formatDate(job.publishedAt)}</dd>
        </div>
      </dl>

      <section className="job-detail__section">
        <h2 className="job-detail__section-title">شرح موقعیت شغلی</h2>
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </section>

      {Boolean(job.languages?.length) && (
        <section className="job-detail__section">
          <h2 className="job-detail__section-title">زبان مورد نیاز</h2>
          <p>{job.languages?.join(' · ')}</p>
        </section>
      )}

      <div className="job-detail__actions">
        {applyHref ? (
          <a
            className="btn btn--primary"
            href={applyHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            ارسال درخواست
            <span aria-hidden="true">↗</span>
          </a>
        ) : job.contactEmail ? (
          <a className="btn btn--primary" href={`mailto:${encodeURIComponent(job.contactEmail)}`}>
            ارسال درخواست با ایمیل
          </a>
        ) : null}

        {/* گزارش محتوا حالا یک دکمه است و کنار «ارسال درخواست» می‌نشیند؛ فرم
            باز شده زیر همین ردیف تمام‌عرض باز می‌شود. */}
        <ReportContent targetType="job" targetId={job.id} targetTitle={job.title} />

        <Link to={ROUTE_PATTERNS.jobs} className="btn btn--ghost">
          بازگشت به آگهی‌های کاری
        </Link>
      </div>

      {/* «آگهی‌های مشابه» پایین‌ترین بخش صفحه است: بعد از ردیف دکمه‌ها
          (ارسال درخواست/گزارش/بازگشت) می‌آید تا دکمه‌ها بالای آن بمانند. */}
      {Boolean(similar.data?.length) && (
        <section className="job-detail__section">
          <h2 className="job-detail__section-title">آگهی‌های مشابه</h2>
          <div className="card-grid">
            {similar.data!.map((item) => (
              <JobCard key={item.id} job={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
