import { Link, useLocation } from 'react-router-dom'
import HighlightText from '@/components/HighlightText/HighlightText'
import { ROUTES } from '@/config/routes'
import { CITIES, CLASSIFIED_CATEGORIES, findLabel } from '@/constants/categories'
import { useClassifiedDetailPrefetch } from '@/hooks/useClassifiedDetailPrefetch'
import { createResponsiveImgProps } from '@/utils/responsiveImage'
import type { Classified } from '@/types'
import { formatDate } from '@/utils/format'
import './ClassifiedCard.css'

interface ClassifiedCardProps {
  item: Classified
  highlight?: string
}

export default function ClassifiedCard({ item, highlight }: ClassifiedCardProps) {
  const categoryLabel = findLabel(CLASSIFIED_CATEGORIES, item.category)
  const cityLabel = findLabel(CITIES, item.city?.toLowerCase(), item.city)
  // هاور/فوکوس یا فشردن کارت ⇒ پیش‌واکشی داده و چانک صفحهٔ جزئیات (گاردهای مشترک).
  const { pathname } = useLocation()
  const prefetch = useClassifiedDetailPrefetch(item.slug, { currentPathname: pathname })

  return (
    <article
      className="classified-card card"
      onPointerEnter={prefetch.onHover}
      onFocus={prefetch.onHover}
      onPointerDown={prefetch.onPress}
      onTouchStart={prefetch.onPress}
    >
      {item.image && (
        <div className="classified-card__image">
          <img
            {...createResponsiveImgProps(item.image.url, item.title, { width: item.image.width ?? 400, height: item.image.height ?? 300 })}
            loading="lazy"
            decoding="async"
            width={item.image.width ?? 400}
            height={item.image.height ?? 300}
          />
        </div>
      )}
      <div className="classified-card__head">
        <span className="badge">{categoryLabel}</span>
        {cityLabel && <span className="classified-card__city">{cityLabel}</span>}
      </div>

      <h3 className="classified-card__title">
        <Link to={ROUTES.classifiedDetail(item.slug)}>
          <HighlightText text={item.title} query={highlight} />
        </Link>
      </h3>

      {/* فهرست فقط summary می‌آورد؛ description برای کش/پاسخ قدیمی fallback است. */}
      <p className="classified-card__description">
        <HighlightText text={item.summary ?? item.description} query={highlight} />
      </p>

      <div className="classified-card__footer">
        {item.price && <span className="classified-card__price">{item.price}</span>}
        <span className="classified-card__date">{formatDate(item.publishedAt)}</span>
      </div>

      {/* کل کارت در دسکتاپ کلیک‌پذیر است (نه فقط تیتر)؛ لینک تکراری، نامرئی و
          از ترتیب tab بیرون است. در موبایل CSS پنهانش می‌کند. */}
      <Link
        className="card-hit-area"
        to={ROUTES.classifiedDetail(item.slug)}
        aria-hidden="true"
        tabIndex={-1}
      />
    </article>
  )
}
