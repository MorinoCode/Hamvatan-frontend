import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, MapPin } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import DetailContactAside from '@/components/DetailContactAside/DetailContactAside'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import RelatedSection from '@/components/RelatedSection/RelatedSection'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import AdSlot from '@/components/AdSlot/AdSlot'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import ImageGallery from '@/components/ImageGallery/ImageGallery'
import PageLoader from '@/components/PageLoader/PageLoader'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, CLASSIFIED_CATEGORIES, findLabel } from '@/constants/categories'
import { classifiedKeys, useClassifiedItem, useSimilarClassifieds } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useListingView } from '@/hooks/useListingView'
import { usePageHead } from '@/hooks/usePageHead'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { detailCrumbs } from '@/lib/detailCrumbs'
import { summarizeDescription } from '@/lib/pageHead'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { breadcrumbNode, productOfferNode } from '@/lib/structuredData'
import type { Classified, ExpiredListingContext } from '@/types'
import { formatDate } from '@/utils/format'
import './ClassifiedDetailPage.css'

export default function ClassifiedDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const queryClient = useQueryClient()
  const { data: item, isLoading, error, isError, refetch } = useClassifiedItem(slug)
  const similar = useSimilarClassifieds(slug)
  const cachedExpired = queryClient.getQueryData<ExpiredListingContext<Classified>>(
    classifiedKeys.expired(slug ?? ''),
  )
  const expired = item
    ? null
    : (expiredListingDetails(error) ?? cachedExpired?.details ?? null)
  const similarItems = similar.data ?? cachedExpired?.similar ?? []

  const missing = !isLoading && !item && !expired
  const pageTitle = expired
    ? `${expired.title} — آگهی منقضی شده`
    : item
      ? item.title
      : missing
        ? 'آگهی پیدا نشد'
        : ''
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => {
    if (!item || expired) return undefined
    const canonical = ROUTES.classifiedDetail(item.slug)
    const cityLabel = findLabel(CITIES, item.city?.toLowerCase(), item.city ?? '')
    return [
      breadcrumbNode(detailCrumbs('classifieds', canonical, item.title), origin),
      productOfferNode(item, { origin, url: canonical }, cityLabel || undefined),
    ]
  }, [expired, item, origin])

  useDocumentTitle(pageTitle || undefined)
  useListingView('classified', item?.slug, Boolean(item && !expired))
  // همان عنوان/توضیح/robots و JSON-LD که سرور برای این صفحه می‌سازد (۲۰۰، ۴۰۴ و ۴۱۰).
  usePageHead({
    title: pageTitle,
    description: expired
      ? 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.'
      : missing
        ? 'این آگهی وجود ندارد یا منقضی شده است.'
        : summarizeDescription(item?.description) || SITE_DESCRIPTION,
    path: expired || missing ? null : item ? ROUTES.classifiedDetail(item.slug) : undefined,
    type: expired || missing ? 'website' : 'article',
    image: expired || missing ? undefined : (item?.image?.url ?? item?.imageUrl),
    noindex: Boolean(expired || missing),
    jsonLd,
  })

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

  if (!item) {
    return (
      <div className="container page">
        <EmptyState
          title="این آگهی پیدا نشد"
          description="ممکن است آدرس اشتباه باشد یا آگهی حذف شده باشد."
        />
      </div>
    )
  }

  // یک خط خالی بین پاراگراف‌ها، متن کامل آگهی را در صفحه جزئیات می‌شکند.
  const paragraphs = (item.description ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  const categoryLabel = findLabel(CLASSIFIED_CATEGORIES, item.category)
  const cityLabel = findLabel(CITIES, item.city?.toLowerCase(), item.city ?? '—')

  return (
    <div className="container page classified-detail">
      <AdSlot placement={PLACEMENT.CLASSIFIED_TOP} priority />

      <DetailBreadcrumb kind="classifieds" current={item.title} />

      <ArticleHeader
        className="classified-detail__header"
        title={item.title}
        eyebrow={
          categoryLabel ? (
            <Link className="badge classified-detail__category-link" to={ROUTES.classifieds(item.category)}>
              {categoryLabel}
            </Link>
          ) : null
        }
        meta={[
          { key: 'city', icon: <MapPin size={16} aria-hidden="true" />, text: cityLabel },
          { key: 'date', icon: <CalendarDays size={16} aria-hidden="true" />, text: formatDate(item.publishedAt) },
        ]}
        aside={
          // بازگشت به فهرست بالای صفحه و روبه‌روی تیتر، مثل صفحهٔ خبر و آگهی کاری
          <ArrowFillButton to={ROUTE_PATTERNS.classifieds} className="classified-detail__back-link">
            بازگشت به آگهی‌ها
          </ArrowFillButton>
        }
      />

      {((item.images && item.images.length > 0) || item.image) && (
        <div className="classified-detail__image">
          <ImageGallery
            images={
              item.images && item.images.length > 0
                ? item.images
                : item.image
                  ? [item.image]
                  : []
            }
            alt={item.title}
          />
        </div>
      )}

      {/* ستون کناری: قیمت پررنگ، کارت تماس با آگهی‌دهنده و زیرش «گزارش این محتوا». */}
      <DetailLayout
        asideClassName="classified-detail__actions"
        aside={
          <>
            {item.price && (
              <div className="classified-detail__price-card">
                <span className="classified-detail__price-label">قیمت</span>
                <p className="classified-detail__price">{item.price}</p>
              </div>
            )}

            {/* آگهی بدون تماس هم منتشر می‌شود؛ آن وقت فقط یک یادداشت می‌آید. */}
            <DetailContactAside
              factsClassName="classified-detail__contact"
              factsTitle="تماس با آگهی‌دهنده"
              factsEmpty="راه تماس مستقیمی برای این آگهی ثبت نشده است."
              contactName={item.contactName}
              contactPhone={item.contactPhone}
              contactEmail={item.contactEmail}
              report={{ targetType: 'classified', targetId: item.id, targetTitle: item.title }}
              hideKind="classified"
            />
          </>
        }
      >
        <section className="classified-detail__section" aria-labelledby="classified-description">
          <h2 id="classified-description" className="classified-detail__section-title">
            توضیحات
          </h2>
          {paragraphs.length ? (
            paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="classified-detail__empty">توضیحی برای این آگهی ثبت نشده است.</p>
          )}
        </section>
      </DetailLayout>

      {/* «آگهی‌های مشابه» تمام‌عرض پایین صفحه؛ در صفحهٔ پهن کنار هم، در موبایل زیر هم. */}
      {Boolean(similar.data?.length) && (
        <RelatedSection id="classified-similar" title="آگهی‌های مشابه">
          <div className="card-grid">
            {similar.data!.map((related) => (
              <ClassifiedCard key={related.id} item={related} />
            ))}
          </div>
        </RelatedSection>
      )}

      <AdSlot placement={PLACEMENT.CLASSIFIED_BOTTOM} />
    </div>
  )
}
