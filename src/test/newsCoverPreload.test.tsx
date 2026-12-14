import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { NEWS_COVER_SIZES, coverPreload } from '@/lib/responsiveImage'
import { headTagsHtml, type HeadSource, type HeadSourceMeta } from '../../server/head.mjs'

// کاور خبر همان تصویر LCP است. سه رگرسیون این‌جا گران است:
//   ۱) نبود preload → مرورگر تا پارس مارک‌آپ صبر می‌کند؛
//   ۲) واگرایی imagesrcset/imagesizes از `<picture>` → دو کاندید، دو دانلود؛
//   ۳) preload تصویری که در صفحه نیست → بایت هدر.
// تست، تگ سرور را با خروجی واقعی همان کامپوننت مقایسه می‌کند (نه با رشتهٔ دستی).

const ORIGIN = 'https://hamvatan.se'
const IMAGE = '/api/media/news/e6346c66-320e-4a0e-a700-33863eb30ee9.png'

const newsMeta: HeadSourceMeta = {
  title: 'زمان بررسی پرونده‌های اقامت کاری کوتاه‌تر شد',
  description: 'اداره مهاجرت سوئد اعلام کرد میانگین زمان رسیدگی کاهش یافته است.',
  type: 'article',
  image: IMAGE,
  preloadImage: coverPreload(IMAGE),
}

function head(meta: HeadSourceMeta, extra: Partial<HeadSource> = {}) {
  return headTagsHtml(
    { meta, canonicalPath: '/news/demo', locale: 'fa', jsonLd: [], ...extra },
    { origin: ORIGIN, url: '/news/demo' },
  )
}

function preload(html: string): HTMLAnchorElement | null {
  const parsed = new DOMParser().parseFromString(
    `<!doctype html><html><head>${html}</head><body></body></html>`,
    'text/html',
  )
  return parsed.querySelector('link[rel="preload"][as="image"]')
}

/** همان props صفحهٔ خبر؛ خروجی‌اش مرجع برابری است. */
function renderCover() {
  return render(
    <ResponsiveImage
      className="news-detail__cover"
      src={IMAGE}
      alt="کاور خبر"
      sizes={NEWS_COVER_SIZES}
      width={1200}
      height={675}
      loading="eager"
      fetchPriority="high"
    />,
  )
}

describe('preload تصویر LCP صفحهٔ خبر', () => {
  it('imagesrcset/imagesizes دقیقاً همان کاندید AVIF کامپوننت است', () => {
    const { container } = renderCover()
    const source = container.querySelector('source[type="image/avif"]')
    const image = container.querySelector('img')
    expect(source).toHaveAttribute('srcset')

    const link = preload(head(newsMeta))
    expect(link).not.toBeNull()
    expect(link?.getAttribute('imagesrcset')).toBe(source?.getAttribute('srcset'))
    expect(link?.getAttribute('imagesizes')).toBe(source?.getAttribute('sizes'))
    expect(link?.getAttribute('imagesizes')).toBe(NEWS_COVER_SIZES)
    // href همان src تصویر صفحه است (fallback مرورگرهای بدون imagesrcset).
    expect(link?.getAttribute('href')).toBe(`${ORIGIN}${image?.getAttribute('src')}`)
    expect(link?.getAttribute('type')).toBe('image/avif')
    expect(link?.getAttribute('fetchpriority')).toBe('high')
  })

  it('قبل از canonical می‌آید و یک‌بار منتشر می‌شود', () => {
    const html = head(newsMeta)

    expect(html.match(/rel="preload" as="image"/g)).toHaveLength(1)
    expect(html.indexOf('as="image"')).toBeLessThan(html.indexOf('rel="canonical"'))
  })

  it('بدون کاور هیچ preloadی نمی‌سازد (فهرست، ۴۰۴، ۴۱۰، آگهی)', () => {
    const list = preload(head({ ...newsMeta, image: undefined, preloadImage: undefined, type: 'website' }))
    expect(list).toBeNull()

    const gone = preload(
      head(
        { ...newsMeta, image: undefined, preloadImage: undefined },
        { status: 410, canonicalPath: null, noindex: true },
      ),
    )
    expect(gone).toBeNull()

    // پیش‌فرض og:image تصویر LCP صفحه نیست و preload نمی‌گیرد.
    const plain = head({ ...newsMeta, image: undefined, preloadImage: undefined })
    expect(preload(plain)).toBeNull()
    expect(plain).toContain(`<meta property="og:image" content="${ORIGIN}/og-default.png">`)
  })

  it('تصویر خارجی/CDN فقط href می‌گیرد (srcset ساختگی ندارد)', () => {
    const external = 'https://cdn.example.test/news/cover.png'
    const link = preload(head({ ...newsMeta, image: external, preloadImage: coverPreload(external) }))

    expect(link?.getAttribute('href')).toBe(external)
    expect(link?.getAttribute('imagesrcset')).toBeNull()
    expect(link?.getAttribute('type')).toBeNull()
  })

  it('تصویر آپلودی بدون نسخه‌های سرور، srcset نمی‌گیرد', () => {
    expect(coverPreload('data:image/png;base64,AAAA')).toEqual({ href: 'data:image/png;base64,AAAA' })
    expect(coverPreload(undefined)).toBeUndefined()
  })
})
