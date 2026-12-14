import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import type { AdContentProps } from '@/types'
import { safeTargetUrl } from '@/lib/url'
import './AdBanner.css'

interface AdBannerProps extends AdContentProps {
  /** بنر بالای صفحه: تصویر کاندید LCP است (eager + fetchpriority=high). */
  priority?: boolean
}

export default function AdBanner({ ad, containerRef, onClick, priority = false }: AdBannerProps) {
  const label = ad.sponsor ? `تبلیغ ${ad.sponsor}` : 'تبلیغ'
  const safeUrl = safeTargetUrl(ad.targetUrl)

  const content = (
    <>
      <span className="ad-banner__label">تبلیغ</span>

      {ad.imageUrl ? (
        <ResponsiveImage
          className="ad-banner__image"
          src={ad.imageUrl}
          alt={ad.title ?? ad.sponsor ?? 'تبلیغ'}
          priority={priority}
          naturalWidth={ad.imageWidth}
          width={ad.imageWidth}
          height={ad.imageHeight}
          sizes="(max-width: 720px) 100vw, 970px"
        />
      ) : (
        <span className="ad-banner__fallback">{ad.title ?? ad.sponsor ?? 'تبلیغ'}</span>
      )}
    </>
  )

  // لینک اختیاری است؛ تبلیغ بدون لینک فقط نمایش داده می‌شود و کلیک ثبت نمی‌کند.
  if (!safeUrl) {
    return (
      <div ref={containerRef} className="ad-banner" aria-label={label}>
        {content}
      </div>
    )
  }

  return (
    <a
      ref={containerRef}
      className="ad-banner"
      href={safeUrl}
      target="_blank"
      rel="sponsored noopener noreferrer"
      aria-label={label}
      onClick={onClick}
    >
      {content}
    </a>
  )
}
