import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Briefcase, Building2, CalendarDays, MapPin, Wallet } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import DetailContactAside from '@/components/DetailContactAside/DetailContactAside'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import RelatedSection from '@/components/RelatedSection/RelatedSection'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import JobCard from '@/components/JobCard/JobCard'
import PageLoader from '@/components/PageLoader/PageLoader'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, JOB_CATEGORIES, JOB_TYPES, findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useListingView } from '@/hooks/useListingView'
import { usePageHead } from '@/hooks/usePageHead'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { detailCrumbs } from '@/lib/detailCrumbs'
import { summarizeDescription } from '@/lib/pageHead'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { breadcrumbNode, jobPostingNode } from '@/lib/structuredData'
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

  const missing = !isLoading && !job && !expired
  const pageTitle = expired
    ? `${expired.title} — آگهی منقضی شده`
    : job
      ? `${job.title} — ${job.company}`
      : missing
        ? 'آگهی پیدا نشد'
        : ''
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => {
    if (!job || expired) return undefined
    const canonical = ROUTES.jobDetail(job.slug)
    return [
      breadcrumbNode(detailCrumbs('jobs', canonical, job.title), origin),
      jobPostingNode(
        job,
        { origin, url: canonical },
        findLabel(CITIES, job.city?.toLowerCase(), job.city ?? ''),
      ),
    ]
  }, [expired, job, origin])

  useDocumentTitle(pageTitle || undefined)
  useListingView('job', job?.slug, Boolean(job && !expired))
  // همان عنوان/توضیح/robots و JSON-LD که سرور برای این صفحه می‌سازد (۲۰۰، ۴۰۴ و ۴۱۰).
  usePageHead({
    title: pageTitle,
    description: expired
      ? 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.'
      : missing
        ? 'این آگهی وجود ندارد یا منقضی شده است.'
        : summarizeDescription(job?.description) || SITE_DESCRIPTION,
    path: expired || missing ? null : job ? ROUTES.jobDetail(job.slug) : undefined,
    type: expired || missing ? 'website' : 'article',
    image: expired || missing ? undefined : job?.companyLogoUrl,
    noindex: Boolean(expired || missing),
    jsonLd,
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

  const typeLabel = findLabel(JOB_TYPES, job.type)
  const categoryLabel = findLabel(JOB_CATEGORIES, job.category)
  const citySlug = job.city?.toLowerCase() ?? ''
  const cityKnown = Boolean(citySlug && CITIES.some((c) => c.slug === citySlug))
  const cityLabel = job.city ? findLabel(CITIES, citySlug, job.city) : null

  return (
    <div className="container page job-detail">
      <AdSlot placement={PLACEMENT.JOB_TOP} priority />

      {/* همان مسیر BreadcrumbList: خانه → آگهی‌های کاری → آگهی. */}
      <DetailBreadcrumb kind="jobs" current={job.title} />

      <ArticleHeader
        className="job-detail__header"
        title={job.title}
        eyebrow={
          typeLabel ? (
            <span className={`badge badge--accent badge--job-${job.type}`}>{typeLabel}</span>
          ) : null
        }
        meta={[
          { key: 'company', icon: <Building2 size={16} aria-hidden="true" />, text: job.company },
          { key: 'date', icon: <CalendarDays size={16} aria-hidden="true" />, text: formatDate(job.publishedAt) },
        ]}
        aside={
          // بازگشت به فهرست بالای صفحه و روبه‌روی تیتر، مثل صفحهٔ خبر
          <ArrowFillButton to={ROUTE_PATTERNS.jobs} className="job-detail__back-link">
            بازگشت به آگهی‌های کاری
          </ArrowFillButton>
        }
      />

      {/* ستون کناری مشترک: خلاصهٔ مشخصات و تماس، بعد «ارسال درخواست» و زیرش «گزارش این محتوا». */}
      <DetailLayout
        asideClassName="job-detail__actions"
        aside={
          <DetailContactAside
            leadingFacts={[
              {
                key: 'category',
                label: 'دسته شغلی',
                value: categoryLabel ? (
                  <Link className="detail-facts__link" to={ROUTES.jobs(job.category)}>
                    {categoryLabel}
                  </Link>
                ) : (
                  '—'
                ),
                icon: <Briefcase size={17} />,
              },
              {
                key: 'city',
                label: 'شهر',
                value:
                  cityLabel && cityKnown && categoryLabel ? (
                    <Link
                      className="detail-facts__link"
                      to={ROUTES.jobCity(citySlug, job.category)}
                    >
                      {cityLabel}
                    </Link>
                  ) : (
                    (cityLabel ?? '—')
                  ),
                icon: <MapPin size={17} />,
              },
              { key: 'salary', label: 'حقوق', value: job.salary ?? 'توافقی', icon: <Wallet size={17} /> },
            ]}
            contactEmail={job.contactEmail}
            contactPhone={job.contactPhone}
            emailLabel="ایمیل آگهی‌دهنده"
            phoneLabel="تلفن آگهی‌دهنده"
            primaryAction={
              applyHref
                ? { href: applyHref, label: 'ارسال درخواست', external: true }
                : job.contactEmail
                  ? {
                      href: `mailto:${encodeURIComponent(job.contactEmail)}`,
                      label: 'ارسال درخواست با ایمیل',
                    }
                  : null
            }
            report={{ targetType: 'job', targetId: job.id, targetTitle: job.title }}
            hideKind="job"
          />
        }
      >
        <section className="job-detail__section">
          <h2 className="job-detail__section-title">شرح موقعیت شغلی</h2>
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>

        {Boolean(job.languages?.length) && (
          <section className="job-detail__section">
            <h2 className="job-detail__section-title">زبان مورد نیاز</h2>
            <p className="job-detail__languages">{job.languages?.join(' · ')}</p>
          </section>
        )}
      </DetailLayout>

      {/* «آگهی‌های مشابه» تمام‌عرض پایین صفحه؛ card-grid در صفحهٔ پهن کنار هم و
          در موبایل زیر هم است. */}
      {Boolean(similar.data?.length) && (
        <RelatedSection id="job-similar" title="آگهی‌های مشابه">
          <div className="card-grid">
            {similar.data!.map((item) => (
              <JobCard key={item.id} job={item} />
            ))}
          </div>
        </RelatedSection>
      )}

      <AdSlot placement={PLACEMENT.JOB_BOTTOM} />
    </div>
  )
}
