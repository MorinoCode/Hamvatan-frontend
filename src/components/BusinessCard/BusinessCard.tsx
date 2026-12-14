import { Link, useLocation } from 'react-router-dom'
import HighlightText from '@/components/HighlightText/HighlightText'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES } from '@/config/routes'
import { useBusinessDetailPrefetch } from '@/hooks/useBusinessDetailPrefetch'
import { LOGO_WIDTHS } from '@/lib/responsiveImage'
import type { Business } from '@/types'
import { businessInitials } from '@/utils/business'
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
          <ResponsiveImage
            className="business-card__logo"
            src={business.logoUrl}
            alt=""
            width={56}
            height={56}
            sizes="56px"
            ladder={LOGO_WIDTHS}
            loading="lazy"
          />
        ) : (
          <span className="business-card__avatar" aria-hidden="true">
            {businessInitials(business.name)}
          </span>
        )}

        <div className="business-card__title-wrap">
          <h3 className="business-card__title">
            <Link to={ROUTES.businessDetail(business.slug)}>
              <HighlightText text={business.name} query={highlight} />
            </Link>
          </h3>
          <div className="business-card__meta meta">
            {business.categoryLabel && (
              <span className="badge">{business.categoryLabel}</span>
            )}
            {business.cityLabel && <span>{business.cityLabel}</span>}
            {business.isVerified && (
              <span className="business-card__verified">تأییدشده</span>
            )}
          </div>
        </div>
      </div>

      {summary && (
        <p className="business-card__summary">
          <HighlightText text={summary} query={highlight} />
        </p>
      )}

      <Link to={ROUTES.businessDetail(business.slug)} className="business-card__link">
        مشاهده پروفایل
        <span aria-hidden="true">←</span>
      </Link>
    </article>
  )
}
