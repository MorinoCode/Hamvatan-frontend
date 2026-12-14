import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import type { AdContentProps } from '@/types'
import { safeTargetUrl } from '@/lib/url'
import './AdSponsoredCard.css'

// کارت «محتوای حمایت‌شده»: شبیه کارت محتوا دیده می‌شود اما با برچسب تبلیغ
// تا از خبر و آگهی واقعی قابل تفکیک باشد. هیچ فیلدی اجباری نیست؛ اگر لینک
// نباشد کارت فقط خواندنی می‌ماند.
export default function AdSponsoredCard({ ad, containerRef, onClick }: AdContentProps) {
  const title = ad.title ?? ad.sponsor ?? 'تبلیغ'
  const safeUrl = safeTargetUrl(ad.targetUrl)

  return (
    <article className="ad-card" ref={containerRef}>
      <div className="ad-card__head">
        <span className="badge badge--accent">تبلیغ</span>
        {ad.sponsor && <span className="ad-card__sponsor">{ad.sponsor}</span>}
      </div>

      {ad.imageUrl && (
        <ResponsiveImage
          className="ad-card__image"
          src={ad.imageUrl}
          alt={title}
          naturalWidth={ad.imageWidth}
          width={ad.imageWidth ?? 16}
          height={ad.imageHeight ?? 9}
          sizes="(max-width: 720px) 100vw, 480px"
        />
      )}

      <h3 className="ad-card__title">
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            onClick={onClick}
          >
            {title}
          </a>
        ) : (
          <span>{title}</span>
        )}
      </h3>

      {ad.description && <p className="ad-card__description">{ad.description}</p>}

      {safeUrl && (
        <a
          className="ad-card__cta"
          href={safeUrl}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={onClick}
        >
          {ad.ctaLabel ?? 'اطلاعات بیشتر'}
        </a>
      )}
    </article>
  )
}
