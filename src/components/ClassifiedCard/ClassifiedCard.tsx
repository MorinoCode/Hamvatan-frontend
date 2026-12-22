import { Link, useLocation } from 'react-router-dom'
import CardStats from '@/components/CardStats/CardStats'
import HighlightText from '@/components/HighlightText/HighlightText'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES } from '@/config/routes'
import { CITIES, CLASSIFIED_CATEGORIES, findLabel } from '@/constants/categories'
import { useClassifiedDetailPrefetch } from '@/hooks/useClassifiedDetailPrefetch'
import { NEWS_CARD_SIZES } from '@/lib/responsiveImage'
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
          <ResponsiveImage
            src={item.image.url}
            alt={item.title}
            sizes={NEWS_CARD_SIZES}
            naturalWidth={item.image.width ?? undefined}
            width={item.image.width ?? 400}
            height={item.image.height ?? 300}
          />
        </div>
      )}
      {/* تیتر و دستهٔ آگهی در یک خط: برچسب روبه‌روی تیتر، تا بالای کارت فضای اضافه نگیرد */}
      <div className="classified-card__head">
        <h3 className="classified-card__title">
          <Link to={ROUTES.classifiedDetail(item.slug)}>
            <HighlightText text={item.title} query={highlight} />
          </Link>
        </h3>
        {categoryLabel && <span className="badge">{categoryLabel}</span>}
      </div>

      {/* فهرست فقط summary می‌آورد؛ description برای کش/پاسخ قدیمی fallback است. */}
      <p className="classified-card__description">
        <HighlightText text={item.summary ?? item.description} query={highlight} />
      </p>

      {/* ردیف آمار مشترک با کارت خبر و کار: شهر، قیمت، و تاریخ در انتها (چپ) */}
      <CardStats
        className="classified-card__footer"
        items={[
          { label: 'شهر', value: cityLabel, className: 'classified-card__city' },
          { label: 'قیمت', value: item.price, className: 'classified-card__price' },
          { label: 'انتشار', value: formatDate(item.publishedAt), end: true },
        ]}
      />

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
