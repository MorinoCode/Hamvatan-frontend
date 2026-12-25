import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, MapPin, Store } from 'lucide-react'
import HighlightText from '@/components/HighlightText/HighlightText'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES } from '@/config/routes'
import { useBusinessDetailPrefetch } from '@/hooks/useBusinessDetailPrefetch'
import { LOGO_WIDTHS } from '@/lib/responsiveImage'
import type { Business } from '@/types'
import './BusinessCard.css'

interface BusinessCardProps {
  business: Business
  highlight?: string
}

export default function BusinessCard({ business, highlight }: BusinessCardProps) {
  const summary = business.tagline ?? business.description?.[0] ?? ''
  // هاور/فوکوس یا فشردن کارت ⇒ پیش‌واکشی پروفایل و چانک صفحهٔ جزئیات (گاردهای مشترک).
  const { pathname } = useLocation()
  const prefetch = useBusinessDetailPrefetch(business.slug, { currentPathname: pathname })

  return (
    <article
      className="business-card card"
      onPointerEnter={prefetch.onHover}
      onFocus={prefetch.onHover}
      onPointerDown={prefetch.onPress}
      onTouchStart={prefetch.onPress}
    >
      <div className="business-card__head">
        {business.logoUrl ? (
          <span className="business-card__logo">
            <ResponsiveImage
              src={business.logoUrl}
              alt=""
              width={56}
              height={56}
              sizes="56px"
              ladder={LOGO_WIDTHS}
              loading="lazy"
            />
          </span>
        ) : (
          // بدون لوگو: آیکون فروشگاه روی زمینهٔ آبی/زرد (حروف اول فارسی به هم
          // می‌چسبیدند و کلمهٔ بی‌معنی می‌ساختند).
          <span className="business-card__avatar" aria-hidden="true">
            <Store size={24} strokeWidth={2} />
          </span>
        )}

        <div className="business-card__title-wrap">
          <h3 className="business-card__title">
            <Link to={ROUTES.businessDetail(business.slug)}>
              <HighlightText text={business.name} query={highlight} />
            </Link>
          </h3>
          {business.categoryLabel && <p className="business-card__category">{business.categoryLabel}</p>}
        </div>

        {business.isVerified && (
          <span className="badge business-card__verified">
            <BadgeCheck size={14} aria-hidden="true" />
            تأییدشده
          </span>
        )}
      </div>

      {summary && (
        <p className="business-card__summary">
          <HighlightText text={summary} query={highlight} />
        </p>
      )}

      <div className="business-card__footer">
        {business.cityLabel ? (
          <span className="business-card__city">
            <MapPin size={15} aria-hidden="true" />
            {business.cityLabel}
          </span>
        ) : (
          <span />
        )}
        <Link to={ROUTES.businessDetail(business.slug)} className="business-card__link">
          مشاهده پروفایل
          <ArrowLeft size={15} aria-hidden="true" />
        </Link>
      </div>

      {/* کل کارت در دسکتاپ کلیک‌پذیر است؛ لینک تکراری نامرئی مثل کارت آگهی کاری. */}
      <Link
        className="card-hit-area"
        to={ROUTES.businessDetail(business.slug)}
        aria-hidden="true"
        tabIndex={-1}
      />
    </article>
  )
}
