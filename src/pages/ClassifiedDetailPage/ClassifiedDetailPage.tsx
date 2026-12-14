import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import EmptyState from '@/components/EmptyState/EmptyState'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import PageLoader from '@/components/PageLoader/PageLoader'
import ReportContent from '@/components/ReportContent/ReportContent'
import { ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, CLASSIFIED_CATEGORIES, findLabel } from '@/constants/categories'
import { classifiedKeys, useClassifiedItem, useSimilarClassifieds } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { createResponsiveImgProps } from '@/utils/responsiveImage'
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
      : (item?.description ?? '').slice(0, 160) || SITE_DESCRIPTION,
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

  // تماس آگهی‌دهنده بخش جداست؛ آگهی بدون تماس هم باید منتشر شود.
  const hasContact = Boolean(item.contactName || item.contactPhone || item.contactEmail)

  // یک خط خالی بین پاراگراف‌ها، متن کامل آگهی را در صفحه جزئیات می‌شکند.
  const paragraphs = (item.description ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  return (
    <div className="container page classified-detail">
      <AdSlot placement={PLACEMENT.CLASSIFIED_TOP} priority />

      <DetailBreadcrumb kind="classifieds" current={item.title} />

      {item.image && (
        <div className="classified-detail__image">
          <img
            {...createResponsiveImgProps(item.image.url, item.title, { width: item.image.width ?? 800, height: item.image.height ?? 450 })}
            loading="lazy"
            decoding="async"
            width={item.image.width ?? 800}
            height={item.image.height ?? 450}
          />
        </div>
      )}

      {/* سرصفحه: دسته و عنوان در یک ستون، کارت قیمت جدا و پررنگ کنارشان. */}
      <header className="classified-detail__header">
        <div className="classified-detail__headline">
          <span className="badge">{findLabel(CLASSIFIED_CATEGORIES, item.category)}</span>
          <h1 className="classified-detail__title">{item.title}</h1>
        </div>

        {item.price && (
          <div className="classified-detail__price-card">
            <span className="classified-detail__price-label">قیمت</span>
            <p className="classified-detail__price">{item.price}</p>
          </div>
        )}
      </header>

      <dl className="classified-detail__facts">
        <div>
          <dt>دسته</dt>
          <dd>{findLabel(CLASSIFIED_CATEGORIES, item.category)}</dd>
        </div>
        <div>
          <dt>شهر</dt>
          <dd>{findLabel(CITIES, item.city?.toLowerCase(), item.city ?? '—')}</dd>
        </div>
        <div>
          <dt>تاریخ انتشار</dt>
          <dd>{formatDate(item.publishedAt)}</dd>
        </div>
      </dl>

      <section className="classified-detail__section" aria-labelledby="classified-description">
        <h2 id="classified-description" className="classified-detail__section-title">
          توضیحات
        </h2>
        {paragraphs.length ? (
          <div className="classified-detail__description">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        ) : (
          <p className="classified-detail__empty">توضیحی برای این آگهی ثبت نشده است.</p>
        )}
      </section>

      <section className="classified-detail__contact" aria-label="تماس با آگهی‌دهنده">
        <h2 className="classified-detail__contact-title">تماس با آگهی‌دهنده</h2>

        {hasContact ? (
          <dl className="classified-detail__contact-list">
            {item.contactName && (
              <div className="classified-detail__contact-row">
                <dt>نام</dt>
                <dd className="classified-detail__contact-name">{item.contactName}</dd>
              </div>
            )}

            {item.contactPhone && (
              <div className="classified-detail__contact-row">
                <dt>تلفن</dt>
                <dd>
                  <a
                    className="classified-detail__contact-link"
                    href={`tel:${item.contactPhone}`}
                    dir="ltr"
                  >
                    {item.contactPhone}
                  </a>
                </dd>
              </div>
            )}

            {item.contactEmail && (
              <div className="classified-detail__contact-row">
                <dt>ایمیل</dt>
                <dd>
                  <a
                    className="classified-detail__contact-link"
                    href={`mailto:${encodeURIComponent(item.contactEmail)}`}
                    dir="ltr"
                  >
                    {item.contactEmail}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="classified-detail__contact-note">
            راه تماس مستقیمی برای این آگهی ثبت نشده است.
          </p>
        )}
      </section>

      <div className="classified-detail__actions">
        <ReportContent targetType="classified" targetId={item.id} targetTitle={item.title} />

        <Link to={ROUTE_PATTERNS.classifieds} className="btn btn--ghost">
          بازگشت به آگهی‌ها
        </Link>
      </div>

      {/* «آگهی‌های مشابه» پایین‌ترین بخش صفحه است: بعد از دکمه‌ها/لینک بازگشت. */}
      {Boolean(similar.data?.length) && (
        <section className="classified-detail__similar" aria-labelledby="classified-similar">
          <h2 id="classified-similar" className="classified-detail__section-title">
            آگهی‌های مشابه
          </h2>
          <div className="card-grid">
            {similar.data!.map((related) => (
              <ClassifiedCard key={related.id} item={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
