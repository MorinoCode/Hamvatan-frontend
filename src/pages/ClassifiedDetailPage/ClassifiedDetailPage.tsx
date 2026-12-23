import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, Mail, MapPin, Phone, UserRound } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import DetailFacts from '@/components/DetailFacts/DetailFacts'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import RelatedSection from '@/components/RelatedSection/RelatedSection'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import AdSlot from '@/components/AdSlot/AdSlot'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import PageLoader from '@/components/PageLoader/PageLoader'
import ReportContent from '@/components/ReportContent/ReportContent'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, CLASSIFIED_CATEGORIES, findLabel } from '@/constants/categories'
import { classifiedKeys, useClassifiedItem, useSimilarClassifieds } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { summarizeDescription } from '@/lib/pageHead'
import { NEWS_COVER_SIZES } from '@/lib/responsiveImage'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { safePhoneHref } from '@/lib/url'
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

  useDocumentTitle(expired ? `${expired.title} — آگهی منقضی شده` : item?.title)
  // همان عنوان/توضیح/robotsی که سرور برای این صفحه می‌سازد (خانه و ۴۱۰).
  usePageHead({
    title: expired ? `${expired.title} — آگهی منقضی شده` : (item?.title ?? ''),
    description: expired
      ? 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.'
      : summarizeDescription(item?.description) || SITE_DESCRIPTION,
    path: expired ? null : undefined,
    type: expired ? 'website' : 'article',
    image: expired ? undefined : (item?.image?.url ?? item?.imageUrl),
    noindex: Boolean(expired),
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
  const phoneHref = safePhoneHref(item.contactPhone)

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
          <ArrowFillButton to={ROUTE_PATTERNS.classifieds} tone="light" className="classified-detail__back-link">
            بازگشت به آگهی‌ها
          </ArrowFillButton>
        }
      />

      {item.image && (
        <div className="classified-detail__image">
          <ResponsiveImage
            src={item.image.url}
            alt={item.title}
            sizes={NEWS_COVER_SIZES}
            naturalWidth={item.image.width ?? undefined}
            width={item.image.width ?? 800}
            height={item.image.height ?? 450}
            priority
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
            <DetailFacts
              className="classified-detail__contact"
              title="تماس با آگهی‌دهنده"
              empty="راه تماس مستقیمی برای این آگهی ثبت نشده است."
              items={[
                ...(item.contactName
                  ? [{ key: 'name', label: 'نام', value: item.contactName, icon: <UserRound size={17} /> }]
                  : []),
                ...(phoneHref && item.contactPhone
                  ? [
                      {
                        key: 'phone',
                        label: 'تلفن',
                        value: (
                          <a className="detail-facts__link" href={phoneHref} dir="ltr">
                            {item.contactPhone}
                          </a>
                        ),
                        icon: <Phone size={17} />,
                      },
                    ]
                  : item.contactPhone
                    ? [{ key: 'phone', label: 'تلفن', value: item.contactPhone, icon: <Phone size={17} /> }]
                    : []),
                ...(item.contactEmail
                  ? [
                      {
                        key: 'email',
                        label: 'ایمیل',
                        value: (
                          <a
                            className="detail-facts__link"
                            href={`mailto:${encodeURIComponent(item.contactEmail)}`}
                            dir="ltr"
                          >
                            {item.contactEmail}
                          </a>
                        ),
                        icon: <Mail size={17} />,
                      },
                    ]
                  : []),
              ]}
            />

            <ReportContent targetType="classified" targetId={item.id} targetTitle={item.title} />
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
    </div>
  )
}
