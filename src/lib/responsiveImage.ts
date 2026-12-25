// نسخه‌های چنداندازهٔ تصویرهای آپلودی از روی همان URL ذخیره‌شده ساخته می‌شوند:
//   /api/media/ads/<uuid>.png  →  /api/media/ads/<uuid>-640.webp
// سرور هر نسخه را (اگر هنگام آپلود ساخته نشده باشد) در اولین درخواست می‌سازد
// و کش می‌کند؛ پس فهرست اندازه‌ها باید فقط شامل اندازه‌های مجاز سرور باشد:
// نردبان `UPLOAD_VARIANT_WIDTHS` (پیش‌فرض ۶۴…۱۹۲۰) یا خود عرض اصلی تصویر.
// تصویر خارجی یا داده‌ای (http، data:) دست‌نخورده می‌ماند.

import { resolveMediaUrl } from '@/lib/mediaUrl'
import { safeTargetUrl } from '@/lib/url'

export const BANNER_WIDTHS = [320, 640, 960, 1280, 1920] as const
export const LOGO_WIDTHS = [64, 128, 256] as const

/**
 * عرض نمایش کاور خبر: `.container` (۱۱۸۰px) منهای padding افقی (۲×۱۶px).
 *
 * یک منبع برای هر دو مصرف: `sizes` تگ `<picture>` صفحه و `imagesizes` تگ
 * `<link rel="preload">` سرور. اگر این دو یکی نباشند، مرورگر دو کاندید مختلف
 * انتخاب می‌کند و preload هدر می‌رود.
 */
export const NEWS_COVER_SIZES = '(max-width: 1180px) 100vw, 1148px'

/**
 * عرض نمایش کاور در کارت فهرست خبر.
 *
 * `.card-grid` ستون‌های `minmax(280px, 1fr)` دارد (روی دسکتاپ ~۳۷۲px) و همان
 * کارت در ستون کنارِ کارت ویژهٔ صفحهٔ اول تا ~۵۲۷px پهن می‌شود؛ ۴۸۰px میانهٔ
 * خوبی است تا هم ستون باریک کاندید ۶۴۰px نگیرد و هم ستون پهن تار نشود.
 */
export const NEWS_CARD_SIZES = '(max-width: 720px) calc(100vw - 32px), 480px'

/**
 * عرض نمایش کاور کارت ویژه (تیتر اصلی صفحهٔ اول): ستون `1.15fr` از عرض ۱۱۴۸px
 * منهای gap، یعنی ~۶۰۵px؛ زیر ۹۰۰px تک‌ستون و تمام‌عرض (منهای padding).
 */
export const NEWS_FEATURED_SIZES = '(max-width: 720px) 320px, (max-width: 900px) calc(100vw - 32px), 605px'

export interface PreloadImage {
  /** همان `src` تصویر؛ fallback مرورگرهای بدون `imagesrcset`. */
  href: string
  /** کاندیدهای AVIF؛ هم‌ارز `<source type="image/avif">` در `<picture>`. */
  srcSet?: string
  sizes?: string
  type?: string
}

const MEDIA_PATH =
  /^(\/api\/media\/(?:ads|businesses|classifieds|ad-requests|news)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)$/i

export interface ResponsiveSources {
  src: string
  sizes?: string
  webpSrcSet?: string
  avifSrcSet?: string
}

export function responsiveSources(
  url: string,
  {
    sizes,
    naturalWidth,
    ladder = BANNER_WIDTHS,
  }: { sizes: string; naturalWidth?: number; ladder?: readonly number[] },
): ResponsiveSources {
  const media = MEDIA_PATH.exec(url)
  if (!media) return { src: resolveMediaUrl(url) }

  const widths =
    naturalWidth && naturalWidth > 1
      ? [
          ...new Set([
            ...ladder.filter((width) => width < naturalWidth),
            Math.round(naturalWidth),
          ]),
        ].sort((a, b) => a - b)
      : [...new Set(ladder)]

  if (!widths.length) return { src: resolveMediaUrl(url) }

  const mediaBase = resolveMediaUrl(media[1])
  const srcSetFor = (format: 'webp' | 'avif') =>
    widths.map((width) => `${mediaBase}-${width}.${format} ${width}w`).join(', ')

  return {
    src: resolveMediaUrl(url),
    sizes,
    webpSrcSet: srcSetFor('webp'),
    avifSrcSet: srcSetFor('avif'),
  }
}

/**
 * ورودی `<link rel="preload" as="image">` برای کاور LCP.
 *
 * فقط کاندید اول `<picture>` (AVIF) preload می‌شود؛ مرورگری که AVIF را نمی‌شناسد
 * با `type` این preload را رد می‌کند و همان مسیر عادی WebP را می‌رود — پس هیچ‌وقت
 * دو فرمت هم‌زمان دانلود نمی‌شود. تصویر خارجی (یا غیرآپلودی) فقط `href` می‌گیرد
 * چون `responsiveSources` برایش srcset نمی‌سازد.
 */
const SAFE_DATA_RASTER_IMAGE = /^data:image\/(?:png|jpeg|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/i

export function coverPreload(
  url: string | undefined,
  sizes: string = NEWS_COVER_SIZES,
): PreloadImage | undefined {
  if (!url) return undefined
  const trimmed = url.trim()
  const isSafeRelative = trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')
  const safeUrl = isSafeRelative || SAFE_DATA_RASTER_IMAGE.test(trimmed) ? trimmed : safeTargetUrl(trimmed)
  if (!safeUrl) return undefined
  const sources = responsiveSources(safeUrl, { sizes })
  if (!sources.avifSrcSet) return { href: safeUrl }
  return { href: sources.src, srcSet: sources.avifSrcSet, sizes: sources.sizes, type: 'image/avif' }
}
