import type { ImgHTMLAttributes } from 'react'
import { BANNER_WIDTHS, responsiveSources } from '@/lib/responsiveImage'
import './ResponsiveImage.css'

interface ResponsiveImageProps
  extends Omit<
    ImgHTMLAttributes<HTMLImageElement>,
    'src' | 'srcSet' | 'sizes' | 'width' | 'height'
  > {
  src: string
  sizes: string
  /** عرض واقعی فایل (اگر معلوم است) تا فقط اندازه‌های معنادار پیشنهاد شوند. */
  naturalWidth?: number
  ladder?: readonly number[]
  /** عرض/ارتفاع نمایش در HTML (برای جلوگیری از پرش چیدمان). */
  width?: number
  height?: number
  /**
   * تصویر کاندید LCP صفحه (اولین تصویر بالای صفحه/بنر بالای فهرست):
   * `loading="eager"` و `fetchpriority="high"` می‌گیرد. پیش‌فرض `false` است تا
   * تصویرهای پایین صفحه تنبل و کم‌اولویت بمانند.
   */
  priority?: boolean
}

/**
 * تصویر آپلودی با نسخه‌های WebP/AVIF و `srcset`.
 *
 * اگر URL از مسیر تصاویر خودمان نباشد (یا فایل اصلی PNG/JPEG نباشد)، همان
 * `<img>` ساده رندر می‌شود. `<picture>` با `display: contents` جعبه نمی‌سازد،
 * پس چیدمان دقیقاً مثل قبل می‌ماند و کلاس‌های CSS روی خودِ `<img>` می‌نشینند.
 */
export default function ResponsiveImage({
  src,
  sizes,
  naturalWidth,
  ladder = BANNER_WIDTHS,
  width,
  height,
  priority = false,
  loading,
  decoding = 'async',
  fetchPriority,
  ...imgProps
}: ResponsiveImageProps) {
  const sources = responsiveSources(src, { sizes, naturalWidth, ladder })
  // priority فقط پیش‌فرض را عوض می‌کند؛ مقدار صریح مصرف‌کننده همیشه مقدم است.
  const resolvedLoading = loading ?? (priority ? 'eager' : 'lazy')
  const resolvedFetchPriority = fetchPriority ?? (priority ? 'high' : undefined)

  const image = (
    <img
      {...imgProps}
      src={sources.src}
      srcSet={sources.webpSrcSet}
      sizes={sources.sizes}
      width={width}
      height={height}
      loading={resolvedLoading}
      decoding={decoding}
      fetchPriority={resolvedFetchPriority}
    />
  )

  if (!sources.avifSrcSet) return image

  return (
    <picture className="responsive-image">
      <source type="image/avif" srcSet={sources.avifSrcSet} sizes={sources.sizes} />
      <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sources.sizes} />
      {image}
    </picture>
  )
}
