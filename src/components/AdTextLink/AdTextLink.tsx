import type { AdContentProps } from '@/types'
import { safeTargetUrl } from '@/lib/url'
import './AdTextLink.css'

// لینک متنی؛ مناسب جایگاه‌های کوچک و لینک شرکای تجاری/بکلینک.
// عنوان و لینک اختیاری‌اند: بدون لینک، متن بدون کلیک نمایش داده می‌شود.
export default function AdTextLink({ ad, containerRef, onClick }: AdContentProps) {
  const content = (
    <>
      <span className="ad-text-link__label">تبلیغ</span>
      <span className="ad-text-link__title">{ad.title ?? ad.sponsor ?? 'تبلیغ'}</span>
      {ad.sponsor && <span className="ad-text-link__sponsor">{ad.sponsor}</span>}
    </>
  )

  const safeUrl = safeTargetUrl(ad.targetUrl)

  if (!safeUrl) {
    return (
      <div ref={containerRef} className="ad-text-link">
        {content}
      </div>
    )
  }

  return (
    <a
      ref={containerRef}
      className="ad-text-link"
      href={safeUrl}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={onClick}
    >
      {content}
    </a>
  )
}
