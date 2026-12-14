/**
 * تولید مجموعه `srcset` و `sizes` برای تصاویر واکنش‌گرا.
 * با یک URL پایه، چند نسخه با عرض‌های مختلف تولید می‌کند (Cloudflare Images / Imgix
 * یا هر CDN دیگری که پارامتر `width`/`quality` را می‌پذیرد).
 * اگر CDN پیکربندی نشده باشد، همان URL پایه برگردانده می‌شود.
 */
export function responsiveImage(
  baseUrl: string,
  alt: string,
  options: { widths?: number[]; sizes?: string } = {},
): { src: string; srcSet: string; sizes: string; alt: string } {
  const { widths = [320, 640, 960, 1280, 1600], sizes = '(max-width: 768px) 100vw, 50vw' } = options

  // اگر URL از CDN شناخته‌شده است، پارامترهای تغییر اندازه اضافه می‌شوند.
  // در غیر این صورت، همان URL پایه برگردانده می‌شود (fallback).
  const isExternal = /^https?:\/\//.test(baseUrl)
  const hasParams = baseUrl.includes('?')

  if (!isExternal) {
    return {
      src: baseUrl,
      srcSet: '',
      sizes: '',
      alt,
    }
  }

  // برای CDNهایی که پارامتر width/q پشتیبانی می‌کنند (Cloudflare Images, Imgix, Cloudinary, Bunny, ...)
  const srcSet = widths
    .map((w) => {
      const sep = hasParams ? '&' : '?'
      return `${baseUrl}${sep}width=${w}&quality=80 ${w}w`
    })
    .join(', ')

  return {
    src: baseUrl,
    srcSet,
    sizes,
    alt,
  }
}

/**
 * ساده‌ترین رندر: فقط `<img>` با srcset/sizes اگر موجود باشد.
 * استفاده: `<img {...createResponsiveImgProps(url, alt)} />`
 */
export function createResponsiveImgProps(
  baseUrl: string,
  alt: string,
  options?: { widths?: number[]; sizes?: string; width?: number; height?: number },
): React.ImgHTMLAttributes<HTMLImageElement> {
  const { src, srcSet, sizes, alt: imgAlt } = responsiveImage(baseUrl, alt, options ?? {})
  return {
    src,
    srcSet,
    sizes,
    alt: imgAlt,
    loading: 'lazy' as const,
    decoding: 'async' as const,
    width: options?.width,
    height: options?.height,
  }
}