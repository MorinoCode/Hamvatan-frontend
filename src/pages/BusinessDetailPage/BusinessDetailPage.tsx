import { useMemo } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BadgeCheck, CalendarDays, MapPin, Store } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import DetailContactAside from '@/components/DetailContactAside/DetailContactAside'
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
import { detailCrumbs } from '@/lib/detailCrumbs'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { movedListingPath } from '@/lib/slugMoved'
import { breadcrumbNode, localBusinessNode } from '@/lib/structuredData'
import { formatDate } from '@/utils/format'
import { buildBusinessExtraFacts } from './businessDetailFacts'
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

  const missing = !isLoading && !business
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => {
    if (!business) return undefined
    const canonical = ROUTES.businessDetail(business.slug)
    return [
      breadcrumbNode(detailCrumbs('businesses', canonical, business.name), origin),
      localBusinessNode(business, { origin, url: canonical }),
    ]
  }, [business, origin])

  useDocumentTitle(missing ? 'کسب‌وکار پیدا نشد' : business?.name)
  // پروفایل کسب‌وکار: canonical + og با نوع profile و JSON-LD، دقیقاً مثل خروجی سرور.
  usePageHead({
    title: missing ? 'کسب‌وکار پیدا نشد' : (business?.name ?? ''),
    description: business
      ? summarizeDescription(business.tagline?.trim() || business.description?.[0]) || SITE_DESCRIPTION
      : missing
        ? 'این کسب‌وکار وجود ندارد یا هنوز منتشر نشده است.'
        : '',
    path: missing ? null : business ? ROUTES.businessDetail(business.slug) : undefined,
    type: missing ? 'website' : 'profile',
    image: missing ? undefined : business?.logoUrl,
    noindex: missing,
    jsonLd,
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

  const { websiteHref, hasContact, hasDirectContact, extraFacts: extraBusinessFacts } =
    buildBusinessExtraFacts(business)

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

      {/* ستون کناری مشترک: کارت تماس و زیر آن دکمه‌های وب‌سایت و گزارش محتوا. */}
      <DetailLayout
        asideClassName="business-detail__aside"
        aside={
          <DetailContactAside
            factsTitle="ارتباط با این کسب‌وکار"
            factsEmpty="راه تماس مستقیمی برای این پروفایل ثبت نشده است."
            showFactsCard={hasDirectContact || !hasContact}
            leadingFacts={extraBusinessFacts}
            contactPhone={business.contactPhone}
            contactEmail={business.contactEmail}
            primaryAction={
              websiteHref
                ? {
                    href: websiteHref,
                    label: 'وب‌سایت کسب‌وکار',
                    external: true,
                    className: 'business-detail__website',
                  }
                : null
            }
            report={{ targetType: 'business', targetId: business.id, targetTitle: business.name }}
          />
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
