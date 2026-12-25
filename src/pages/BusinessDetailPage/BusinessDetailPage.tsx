import { Link, Navigate, useParams } from 'react-router-dom'
import { BadgeCheck, CalendarDays, ExternalLink, Globe, Mail, MapPin, Phone, Store } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import DetailFacts from '@/components/DetailFacts/DetailFacts'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import RelatedSection from '@/components/RelatedSection/RelatedSection'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import AdSlot from '@/components/AdSlot/AdSlot'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import PageLoader from '@/components/PageLoader/PageLoader'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { LOGO_WIDTHS } from '@/lib/responsiveImage'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { BUSINESS_CATEGORIES, CITIES } from '@/constants/categories'
import { useBusinessItem, useBusinessesList } from '@/hooks/useBusinesses'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { summarizeDescription } from '@/lib/pageHead'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { movedListingPath } from '@/lib/slugMoved'
import { safePhoneHref, safeTargetUrl } from '@/lib/url'
import { formatDate } from '@/utils/format'
import './BusinessDetailPage.css'

const RELATED_LIMIT = 3

export default function BusinessDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: business, isLoading, isError, error, refetch } = useBusinessItem(slug)
  // «کسب‌وکارهای دیگر همین دسته» از همان فهرست عمومی؛ فقط بعد از رسیدن پروفایل.
  const related = useBusinessesList(
    { category: business?.category, limit: RELATED_LIMIT + 1 },
    { enabled: Boolean(business?.category) },
  )
  const relatedItems = (related.data?.items ?? [])
    .filter((entry) => entry.slug !== business?.slug)
    .slice(0, RELATED_LIMIT)

  useDocumentTitle(business?.name)
  // پروفایل کسب‌وکار: canonical + og با نوع profile، دقیقاً مثل خروجی سرور.
  usePageHead({
    title: business?.name ?? '',
    description: business
      ? summarizeDescription(business.tagline?.trim() || business.description?.[0]) || SITE_DESCRIPTION
      : '',
    type: 'profile',
    image: business?.logoUrl,
  })

  // هندل کردن slug منتقل‌شده (moved): سرور ۴۰۴ با code='moved' برمی‌گرداند.
  const movedTo = movedListingPath(error)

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
          <ArrowFillButton to={ROUTE_PATTERNS.businesses}>
            بازگشت به فهرست کسب‌وکارها
          </ArrowFillButton>
        </div>
      </div>
    )
  }

  const websiteHref = safeTargetUrl(business.websiteUrl)
  const phoneHref = safePhoneHref(business.contactPhone)
  const hasContact = Boolean(websiteHref || business.contactEmail || business.contactPhone)

  const hasDirectContact = Boolean(business.contactEmail || business.contactPhone)

  return (
    <article className="container page business-detail">
      <AdSlot placement={PLACEMENT.BUSINESS_TOP} priority />

      {/* با «خانه» شروع می‌شود تا با BreadcrumbList (سه سطح) یکی باشد. */}
      <DetailBreadcrumb kind="businesses" current={business.name} />

      <ArticleHeader
        className="business-detail__header"
        title={business.name}
        lead={business.tagline || undefined}
        media={
          business.logoUrl ? (
            <span className="business-detail__logo">
              <ResponsiveImage
                src={business.logoUrl}
                alt=""
                width={80}
                height={80}
                sizes="80px"
                ladder={LOGO_WIDTHS}
                loading="eager"
              />
            </span>
          ) : (
            // بدون لوگو: آیکون فروشگاه (حروف اول فارسی به هم می‌چسبیدند).
            <span className="business-detail__avatar" aria-hidden="true">
              <Store size={34} strokeWidth={1.8} />
            </span>
          )
        }
        eyebrow={
          <>
            {business.categoryLabel &&
              (business.category ? (
                <Link
                  className="badge business-detail__category-link"
                  to={ROUTES.businesses(business.category)}
                >
                  {business.categoryLabel}
                </Link>
              ) : (
                <span className="badge">{business.categoryLabel}</span>
              ))}
            {business.isVerified && (
              <span className="badge business-detail__verified">
                <BadgeCheck size={14} aria-hidden="true" />
                تأییدشده
              </span>
            )}
          </>
        }
        meta={[
          ...(business.cityLabel
            ? [
                {
                  key: 'city',
                  icon: <MapPin size={16} aria-hidden="true" />,
                  text:
                    business.city &&
                    business.category &&
                    CITIES.some((c) => c.slug === business.city) &&
                    BUSINESS_CATEGORIES.some((c) => c.slug === business.category) ? (
                      <Link
                        className="business-detail__city-link"
                        to={ROUTES.businessCity(business.city, business.category)}
                      >
                        {business.cityLabel}
                      </Link>
                    ) : (
                      business.cityLabel
                    ),
                },
              ]
            : []),
          ...(business.publishedAt
            ? [
                {
                  key: 'date',
                  icon: <CalendarDays size={16} aria-hidden="true" />,
                  text: `معرفی‌شده در ${formatDate(business.publishedAt)}`,
                },
              ]
            : []),
        ]}
        aside={
          // بازگشت به فهرست بالای صفحه و روبه‌روی تیتر، مثل بقیهٔ صفحه‌های جزئیات
          <ArrowFillButton to={ROUTE_PATTERNS.businesses} className="business-detail__back-link">
            بازگشت به کسب‌وکارها
          </ArrowFillButton>
        }
      />

      {/* ستون کناری: وب‌سایت (دکمهٔ اصلی) و کارت تماس با کسب‌وکار. */}
      <DetailLayout
        asideClassName="business-detail__aside"
        aside={
          <>
            {websiteHref && (
              <a className="btn btn--primary business-detail__website" href={websiteHref} target="_blank" rel="noopener noreferrer">
                <Globe size={17} aria-hidden="true" />
                وب‌سایت کسب‌وکار
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            )}

            {(hasDirectContact || !hasContact) && (
              <DetailFacts
                title="ارتباط با این کسب‌وکار"
                empty="راه تماس مستقیمی برای این پروفایل ثبت نشده است."
                items={[
                  ...(phoneHref && business.contactPhone
                    ? [
                        {
                          key: 'phone',
                          label: 'تلفن',
                          value: (
                            <a className="detail-facts__link" href={phoneHref} dir="ltr">
                              {business.contactPhone}
                            </a>
                          ),
                          icon: <Phone size={17} />,
                        },
                      ]
                    : business.contactPhone
                      ? [{ key: 'phone', label: 'تلفن', value: business.contactPhone, icon: <Phone size={17} /> }]
                      : []),
                  ...(business.contactEmail
                    ? [
                        {
                          key: 'email',
                          label: 'ایمیل',
                          value: (
                            <a
                              className="detail-facts__link"
                              href={`mailto:${encodeURIComponent(business.contactEmail)}`}
                              dir="ltr"
                            >
                              {business.contactEmail}
                            </a>
                          ),
                          icon: <Mail size={17} />,
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </>
        }
      >
        <section className="business-detail__section" aria-labelledby="business-about">
          <h2 id="business-about" className="business-detail__section-title">
            دربارهٔ کسب‌وکار
          </h2>
          {business.description?.length ? (
            business.description.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="business-detail__empty">این کسب‌وکار هنوز متن معرفی کامل منتشر نکرده است.</p>
          )}
        </section>
      </DetailLayout>

      {/* کسب‌وکارهای دیگر همین دسته، تمام‌عرض؛ در صفحهٔ پهن کنار هم، در موبایل زیر هم. */}
      {relatedItems.length > 0 && (
        <RelatedSection id="business-related" title="کسب‌وکارهای مشابه">
          <div className="card-grid">
            {relatedItems.map((entry) => (
              <BusinessCard key={entry.id} business={entry} />
            ))}
          </div>
        </RelatedSection>
      )}
    </article>
  )
}
