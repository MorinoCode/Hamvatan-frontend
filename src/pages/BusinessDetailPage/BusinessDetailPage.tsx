import { Link, Navigate, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import PageLoader from '@/components/PageLoader/PageLoader'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { LOGO_WIDTHS } from '@/lib/responsiveImage'
import { ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useBusinessItem } from '@/hooks/useBusinesses'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { safeTargetUrl } from '@/lib/url'
import { businessInitials } from '@/utils/business'
import { formatDate } from '@/utils/format'
import { ApiError } from '@/services/apiClient'
import './BusinessDetailPage.css'

export default function BusinessDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: business, isLoading, isError, error, refetch } = useBusinessItem(slug)

  useDocumentTitle(business?.name)
  // پروفایل کسب‌وکار: canonical + og با نوع profile، دقیقاً مثل خروجی سرور.
  usePageHead({
    title: business?.name ?? '',
    description: business
      ? (business.tagline ?? business.description?.[0] ?? SITE_DESCRIPTION)
      : '',
    type: 'profile',
  })

  // هندل کردن slug منتقل‌شده (moved): سرور ۴۰۴ با code='moved' برمی‌گرداند.
  // در SPA باید به slug جدید ریدایرکت کنیم تا قيمت ارجاع/SEO حفظ شود.
  const movedTo = isError && error instanceof ApiError && error.code === 'moved'
    ? (error.details as { movedTo?: string } | undefined)?.movedTo
    : null

  if (movedTo) {
    return <Navigate to={movedTo} replace />
  }

  if (isLoading) return <PageLoader label="در حال دریافت پروفایل کسب‌وکار…" />

  if (isError) {
    return (
      <div className="container page">
        <DetailErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={false}
          onRetry={() => refetch()}
          title="خطا در بارگذاری پروفایل کسب‌وکار"
          description="نمی‌توانم پروفایل را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      </div>
    )
  }

  if (!business) {
    return (
      <div className="container page">
        <EmptyState
          title="این کسب‌وکار پیدا نشد"
          description="ممکن است آدرس اشتباه باشد یا پروفایل هنوز منتشر نشده باشد."
        />
        <div className="business-detail__back">
          <Link to={ROUTE_PATTERNS.businesses} className="btn btn--ghost">
            بازگشت به فهرست کسب‌وکارها
          </Link>
        </div>
      </div>
    )
  }

  const websiteHref = safeTargetUrl(business.websiteUrl)
  const hasContact = Boolean(websiteHref || business.contactEmail || business.contactPhone)

  return (
    <article className="container page business-detail">
      <AdSlot placement={PLACEMENT.BUSINESS_TOP} priority />

      {/* با «خانه» شروع می‌شود تا با BreadcrumbList (سه سطح) یکی باشد. */}
      <DetailBreadcrumb kind="businesses" current={business.name} />

      <header className="business-detail__header">
        {business.logoUrl ? (
          <ResponsiveImage
            className="business-detail__logo"
            src={business.logoUrl}
            alt=""
            width={96}
            height={96}
            sizes="96px"
            ladder={LOGO_WIDTHS}
            loading="eager"
          />
        ) : (
          <span className="business-detail__avatar" aria-hidden="true">
            {businessInitials(business.name)}
          </span>
        )}

        <div className="business-detail__headline">
          <div className="business-detail__badges">
            {business.categoryLabel && (
              <span className="badge">{business.categoryLabel}</span>
            )}
            {business.isVerified && (
              <span className="business-detail__verified">تأییدشده</span>
            )}
          </div>

          <h1 className="business-detail__title">{business.name}</h1>

          {business.tagline && (
            <p className="business-detail__tagline">{business.tagline}</p>
          )}

          <div className="meta">
            {business.cityLabel && <span>{business.cityLabel}</span>}
            {business.publishedAt && (
              <span>معرفی‌شده در {formatDate(business.publishedAt)}</span>
            )}
          </div>
        </div>
      </header>

      <div className="business-detail__layout">
        <div className="business-detail__body">
          {business.description?.length ? (
            business.description.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p>این کسب‌وکار هنوز متن معرفی کامل منتشر نکرده است.</p>
          )}

          <Link to={ROUTE_PATTERNS.businesses} className="business-detail__back-link">
            ← بازگشت به فهرست کسب‌وکارها
          </Link>
        </div>

        <aside className="business-detail__aside card">
          <h2 className="business-detail__aside-title">ارتباط با این کسب‌وکار</h2>

          {websiteHref && (
            <>
              <a
                className="btn btn--primary business-detail__website"
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                وب‌سایت کسب‌وکار
                <span aria-hidden="true">↗</span>
              </a>
              <p className="business-detail__aside-note">
                این پیوند به وب‌سایت رسمی کسب‌وکار می‌رود.
              </p>
            </>
          )}

          {business.contactPhone && (
            <a className="business-detail__contact" href={`tel:${business.contactPhone}`} dir="ltr">
              {business.contactPhone}
            </a>
          )}

          {business.contactEmail && (
            <a className="business-detail__contact" href={`mailto:${encodeURIComponent(business.contactEmail)}`} dir="ltr">
              {business.contactEmail}
            </a>
          )}

          {!hasContact && (
            <p className="business-detail__aside-note">
              راه تماس مستقیمی برای این پروفایل ثبت نشده است.
            </p>
          )}
        </aside>
      </div>
    </article>
  )
}
