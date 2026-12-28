import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  canonicalPath,
  isSearchResultPath,
  pageHeadTags,
  resetPageHead,
  resetPageJsonLd,
  setPageHead,
  setPageJsonLd,
  summarizeDescription,
  type HeadTag,
} from '@/lib/pageHead'
import { usePageHead } from '@/hooks/usePageHead'
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_DESCRIPTION,
} from '@/lib/siteCopy'
import { docLanguage } from '@/lib/pageHead'
import { NEWS_NOT_FOUND_HEAD } from '@/lib/newsLocale'
import { readFileSync } from 'node:fs'

// <head> کلاینتی باید همان چیزی را بدهد که server/origin.mjs در HTML اولیه
// می‌گذارد؛ وگرنه ناوبری داخل SPA canonical/hreflang صفحهٔ قبلی را نگه می‌دارد.

const ORIGIN = 'https://hamvatan.se'

function links(tags: HeadTag[]) {
  return tags.filter((tag) => tag.kind === 'link') as Array<Extract<HeadTag, { kind: 'link' }>>
}

function metaContent(tags: HeadTag[], name: string) {
  return tags
    .filter((tag): tag is Extract<HeadTag, { kind: 'meta' }> => tag.kind === 'meta')
    .find((tag) => tag.name === name)?.content
}

const newsAlternates = [
  { hreflang: 'fa', path: '/news/demo-work-permit-processing' },
  { hreflang: 'sv', path: '/news/demo-work-permit-processing/sv' },
  { hreflang: 'x-default', path: '/news/demo-work-permit-processing' },
]

beforeEach(() => {
  resetPageHead()
  document.head.innerHTML = `<meta name="description" content="${SITE_DESCRIPTION}">`
})

describe('docLanguage', () => {
  it('سند فارسی rtl و سند سوئدی ltr است، بدون locale هم فارسی', () => {
    expect(docLanguage('fa')).toEqual({ lang: 'fa', dir: 'rtl' })
    expect(docLanguage('sv')).toEqual({ lang: 'sv', dir: 'ltr' })
    expect(docLanguage(undefined)).toEqual({ lang: 'fa', dir: 'rtl' })
  })

  it('همان جدولی است که سرور در ssrEngine.mjs اعمال می‌کند', () => {
    const server = readFileSync('server/ssrEngine.mjs', 'utf8')
    expect(server).toContain('`<html lang="${result.locale === \'sv\' ? \'sv\' : \'fa\'}"')
    expect(server).toContain('dir="${result.locale === \'sv\' ? \'ltr\' : \'rtl\'}"')
  })
})

describe('pageHeadTags', () => {
  it('خبر دارای ترجمه: fa/sv/x-default مطلق + عنوان سوئدی و og:locale:alternate', () => {
    const tags = pageHeadTags({
      title: 'Svensk rubrik',
      description: 'Svensk text',
      path: '/news/demo-work-permit-processing/sv',
      locale: 'sv',
      alternates: newsAlternates,
      origin: ORIGIN,
    })

    expect(links(tags).find((tag) => tag.rel === 'canonical')?.href).toBe(
      `${ORIGIN}/news/demo-work-permit-processing/sv`,
    )
    expect(links(tags).filter((tag) => tag.rel === 'alternate').map((tag) => tag.hreflang)).toEqual([
      'fa',
      'sv',
      'x-default',
    ])
    expect(links(tags).every((tag) => tag.href.startsWith(`${ORIGIN}/`))).toBe(true)
    expect(metaContent(tags, 'og:title')).toBe('Svensk rubrik')
    expect(metaContent(tags, 'og:locale')).toBe('sv_SE')
    expect(metaContent(tags, 'og:locale:alternate')).toBe('fa_IR')
    expect(metaContent(tags, 'robots')).toBe('index, follow, max-image-preview:large')
  })

  it('robots صریح noindex, nofollow را عیناً صادر می‌کند', () => {
    const tags = pageHeadTags({
      title: 'مدیریت آگهی',
      description: 'صفحهٔ خصوصی',
      path: null,
      robots: 'noindex, nofollow',
      origin: ORIGIN,
    })
    expect(metaContent(tags, 'robots')).toBe('noindex, nofollow')
  })

  it('خبر با کاور: og:image و twitter:image مطلق، کارت بزرگ و alt=عنوان', () => {
    const tags = pageHeadTags({
      title: 'Svensk rubrik',
      description: 'Svensk text',
      path: '/news/demo-work-permit-processing/sv',
      locale: 'sv',
      image: '/api/media/news/abc.png',
      alternates: newsAlternates,
      origin: ORIGIN,
    })

    expect(metaContent(tags, 'og:image')).toBe(`${ORIGIN}/api/media/news/abc.png`)
    expect(metaContent(tags, 'twitter:image')).toBe(`${ORIGIN}/api/media/news/abc.png`)
    expect(metaContent(tags, 'twitter:card')).toBe('summary_large_image')
    expect(metaContent(tags, 'og:image:alt')).toBe('Svensk rubrik')
    expect(metaContent(tags, 'twitter:image:alt')).toBe('Svensk rubrik')
    // ابعاد کاور خبر را نمی‌دانیم؛ فقط تصویر پیش‌فرض ابعاد اعلام می‌کند.
    expect(metaContent(tags, 'og:image:width')).toBeUndefined()
  })

  it('بدون کاور: تصویر پیش‌فرض برند با ابعاد و alt ثابت', () => {
    const tags = pageHeadTags({
      title: 'خبر فارسی',
      description: 'خلاصه',
      path: '/news/demo-budget-labor-market',
      origin: ORIGIN,
    })

    expect(metaContent(tags, 'og:image')).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
    expect(metaContent(tags, 'twitter:image')).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
    expect(metaContent(tags, 'og:image:width')).toBe(String(DEFAULT_OG_IMAGE_WIDTH))
    expect(metaContent(tags, 'og:image:height')).toBe(String(DEFAULT_OG_IMAGE_HEIGHT))
    expect(metaContent(tags, 'og:image:alt')).toBe(DEFAULT_OG_IMAGE_ALT)
    expect(metaContent(tags, 'twitter:image:alt')).toBe(DEFAULT_OG_IMAGE_ALT)
    expect(metaContent(tags, 'twitter:card')).toBe('summary_large_image')
  })

  it('خبر بدون ترجمه: فقط fa و x-default؛ هیچ تگ sv یا og:locale:alternate', () => {
    const tags = pageHeadTags({
      title: 'خبر فارسی',
      description: 'خلاصه',
      path: '/news/demo-budget-labor-market',
      alternates: [
        { hreflang: 'fa', path: '/news/demo-budget-labor-market' },
        { hreflang: 'x-default', path: '/news/demo-budget-labor-market' },
      ],
      origin: ORIGIN,
    })

    expect(links(tags).filter((tag) => tag.rel === 'alternate').map((tag) => tag.hreflang)).toEqual([
      'fa',
      'x-default',
    ])
    expect(metaContent(tags, 'og:locale:alternate')).toBeUndefined()
    expect(metaContent(tags, 'og:locale')).toBe('fa_IR')
  })

  it('صفحهٔ تک‌زبانهٔ آگهی: canonical بدون هیچ alternate و og:type مقاله', () => {
    const tags = pageHeadTags({
      title: 'آگهی کاری',
      description: 'شرح',
      path: '/jobs/demo-job',
      origin: ORIGIN,
    })

    expect(links(tags)).toEqual([
      { kind: 'link', rel: 'canonical', href: `${ORIGIN}/jobs/demo-job` },
    ])
    expect(metaContent(tags, 'og:type')).toBe('article')
    expect(metaContent(tags, 'og:locale:alternate')).toBeUndefined()
  })

  it('پروفایل کسب‌وکار با og:type=profile و مسیر بدون اسلش انتهایی', () => {
    const tags = pageHeadTags({
      title: 'کسب‌وکار',
      description: 'معرفی',
      path: '/businesses/demo-business/',
      type: 'profile',
      origin: ORIGIN,
    })

    expect(links(tags)[0]?.href).toBe(`${ORIGIN}/businesses/demo-business`)
    expect(metaContent(tags, 'og:type')).toBe('profile')
  })

  it('صفحهٔ فهرست: og:type=website و canonical شامل فیلتر همین صفحه', () => {
    const tags = pageHeadTags({
      title: 'اخبار سوئد',
      description: 'خبرهای مهم سوئد',
      path: '/news?category=housing',
      type: 'website',
      origin: ORIGIN,
    })

    expect(links(tags)).toEqual([
      { kind: 'link', rel: 'canonical', href: `${ORIGIN}/news?category=housing` },
    ])
    expect(metaContent(tags, 'og:type')).toBe('website')
    expect(metaContent(tags, 'og:url')).toBe(`${ORIGIN}/news?category=housing`)
    // فهرست تصویر خودش را ندارد، پس کارت اشتراک‌گذاری تصویر برند می‌گیرد.
    expect(metaContent(tags, 'og:image')).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
  })

  it('صفحهٔ ۴۰۴: بدون canonical و بدون og:url، با noindex', () => {
    const tags = pageHeadTags({
      title: NEWS_NOT_FOUND_HEAD.title,
      description: NEWS_NOT_FOUND_HEAD.description,
      path: null,
      type: 'website',
      noindex: true,
      origin: ORIGIN,
    })

    expect(links(tags)).toEqual([])
    expect(metaContent(tags, 'og:url')).toBeUndefined()
    expect(metaContent(tags, 'og:title')).toBe(NEWS_NOT_FOUND_HEAD.title)
    expect(metaContent(tags, 'robots')).toBe('noindex, follow')
  })

  it('صفحهٔ نتیجهٔ جست‌وجو: canonical خودش را دارد ولی noindex, follow است', () => {
    const tags = pageHeadTags({
      title: 'اخبار سوئد',
      description: 'خبرهای مهم سوئد',
      path: '/news?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1',
      type: 'website',
      origin: ORIGIN,
    })

    expect(metaContent(tags, 'robots')).toBe('noindex, follow')
    // canonical دست‌نخورده است: صفحه خودش را تکرار نمی‌کند، فقط ایندکس نمی‌شود.
    expect(links(tags)[0]?.href).toBe(`${ORIGIN}/news?q=%D8%A8%D8%A7%D8%B2%D8%A7%D8%B1`)
  })

  it('فیلتر دسته بدون جست‌وجو ایندکس‌پذیر می‌ماند (q فقط با مقدار واقعی)', () => {
    const run = (path: string) =>
      pageHeadTags({ title: 'اخبار', description: 'خبر', path, type: 'website', origin: ORIGIN })

    expect(metaContent(run('/news?category=housing'), 'robots')).toBe(
      'index, follow, max-image-preview:large',
    )
    expect(metaContent(run('/news?q='), 'robots')).toBe('index, follow, max-image-preview:large')
    expect(metaContent(run('/news?q=%20'), 'robots')).toBe(
      'index, follow, max-image-preview:large',
    )
    expect(metaContent(run('/news?q=a&category=housing'), 'robots')).toBe('noindex, follow')
    expect(metaContent(run('/news?cursor=abc'), 'robots')).toBe(
      'index, follow, max-image-preview:large',
    )
  })

  it('گروه‌های دیگر پارامترها را با q اشتباه نمی‌گیرد', () => {
    expect(isSearchResultPath('/news?q=test')).toBe(true)
    expect(isSearchResultPath('/news?q=test&cursor=abc#top')).toBe(true)
    expect(isSearchResultPath('/news?category=q')).toBe(false)
    expect(isSearchResultPath('/news?query=test')).toBe(false)
    expect(isSearchResultPath('/jobs/stockholm?q=')).toBe(false)
    expect(isSearchResultPath('/news')).toBe(false)
  })

  it('canonicalPath اسلش انتهایی را حذف می‌کند و ریشه را نگه می‌دارد', () => {
    expect(canonicalPath('/news/a/')).toBe('/news/a')
    expect(canonicalPath('/news/a')).toBe('/news/a')
    expect(canonicalPath('/')).toBe('/')
    expect(canonicalPath('')).toBe('/')
  })
})

/**
 * فایل واقعی تصویر پیش‌فرض: اگر کسی آن را با نسخهٔ اشتباه (مثلاً ۱۲۰۰×۶۳۰
 * نبودن) جابه‌جا کند، متا درست می‌ماند ولی کارت اشتراک‌گذاری بریده/ناقص
 * می‌شود. ابعاد از هدر PNG (IHDR) خوانده می‌شود، بدون هیچ وابستگی.
 */
describe('تصویر پیش‌فرض کارت اشتراک‌گذاری', () => {
  it('فایل در public هست و واقعاً ۱۲۰۰×۶۳۰ است', () => {
    const png = readFileSync(`public${DEFAULT_OG_IMAGE}`)

    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(png.readUInt32BE(16)).toBe(DEFAULT_OG_IMAGE_WIDTH)
    expect(png.readUInt32BE(20)).toBe(DEFAULT_OG_IMAGE_HEIGHT)
    // کلیدهای دیگر شبکه‌های اجتماعی: فایل باید سبک بماند (بودجهٔ تصویر ۱۲۰KB).
    expect(png.byteLength).toBeLessThan(120 * 1024)
  })
})

describe('setPageHead / resetPageHead', () => {
  it('تگ‌ها را جایگزین می‌کند و با تغییر صفحه تکرار نمی‌سازد', () => {
    setPageHead(pageHeadTags({ title: 'خبر', description: 'خلاصه', path: '/news/a', origin: ORIGIN }))
    setPageHead(pageHeadTags({ title: 'خبر ۲', description: 'خلاصه ۲', path: '/news/b', origin: ORIGIN }))

    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${ORIGIN}/news/b`,
    )
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('خبر ۲')
  })

  it('هنگام خروج، تگ‌ها حذف و توضیح پیش‌فرض سایت بازگردانده می‌شود', () => {
    setPageHead(
      pageHeadTags({
        title: 'Svensk rubrik',
        description: 'Svensk text',
        path: '/news/a/sv',
        locale: 'sv',
        alternates: newsAlternates,
        origin: ORIGIN,
      }),
    )
    expect(document.querySelectorAll('link[rel="alternate"]')).toHaveLength(3)

    resetPageHead()

    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(0)
    expect(document.querySelectorAll('link[rel="alternate"]')).toHaveLength(0)
    expect(document.querySelectorAll('meta[property^="og:"]')).toHaveLength(0)
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      SITE_DESCRIPTION,
    )
  })
})

describe('summarizeDescription', () => {
  it('فاصله‌ها و خط‌های جدید را یکی می‌کند و متن کوتاه را دست‌نخورده برمی‌گرداند', () => {
    expect(summarizeDescription('پاراگراف اول\n\n  پاراگراف   دوم')).toBe('پاراگراف اول پاراگراف دوم')
    expect(summarizeDescription(null)).toBe('')
  })

  it('متن بلند را روی مرز واژه در سقف ۱۶۰ نویسه می‌برد و وسط واژه نمی‌برد', () => {
    const words = Array.from({ length: 30 }, (_, index) => `کلمه${index}`).join(' ')
    const result = summarizeDescription(words, 160)
    expect(result.endsWith('…')).toBe(true)
    expect(result.length).toBeLessThanOrEqual(160)
    const body = result.slice(0, -1)
    expect(words.startsWith(`${body} `)).toBe(true)
  })

  it('وقتی درست پس از سقف فاصله باشد یا یک واژهٔ بدون فاصله بیاید درست کوتاه می‌کند', () => {
    const exactBoundary = `${'a'.repeat(159)} bbbb`
    expect(summarizeDescription(exactBoundary, 160)).toBe(`${'a'.repeat(159)}…`)

    const singleLongWord = 'x'.repeat(200)
    const cutLong = summarizeDescription(singleLongWord, 160)
    expect(cutLong).toBe(`${'x'.repeat(159)}…`)
    expect(cutLong.length).toBe(160)
  })
})

describe('setPageJsonLd / usePageHead jsonLd sync', () => {
  it('JSON-LD کلاینتی را ایمن می‌نویسد، اسکریپت‌های SSR مشابه را تکرار نمی‌کند و هنگام خروج پاک می‌کند', () => {
    const ssrNode = {
      '@context': 'https://schema.org' as const,
      '@type': 'WebSite',
      name: 'Hamvatan.se',
    }
    const ssrScript = document.createElement('script')
    ssrScript.type = 'application/ld+json'
    ssrScript.textContent = JSON.stringify(ssrNode)
    document.head.appendChild(ssrScript)

    const xssNode = {
      '@context': 'https://schema.org' as const,
      '@type': 'NewsArticle',
      headline: '</script><img src=x>&',
    }
    setPageJsonLd([ssrNode, xssNode])

    const allScripts = document.head.querySelectorAll('script[type="application/ld+json"]')
    expect(allScripts).toHaveLength(2)
    const clientScripts = document.head.querySelectorAll('script[data-hv-jsonld="1"]')
    expect(clientScripts).toHaveLength(1)
    expect(clientScripts[0]?.textContent).not.toContain('</script>')
    expect(clientScripts[0]?.textContent).toContain('\\u003c/script\\u003e')

    resetPageJsonLd()
    expect(document.head.querySelectorAll('script[data-hv-jsonld="1"]')).toHaveLength(0)
    expect(document.head.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(1)
  })

  it('usePageHead هنگام ناوبری SPA اسکریپت data-hv-jsonld="1" را هم‌گام و پاک‌سازی می‌کند', () => {
    const nodeA = { '@context': 'https://schema.org' as const, '@type': 'Offer', name: 'A' }
    const nodeB = { '@context': 'https://schema.org' as const, '@type': 'Offer', name: 'B' }
    const { rerender, unmount } = renderHook(
      ({ jsonLd }) => usePageHead({ title: 'T', description: 'D', jsonLd }),
      { initialProps: { jsonLd: [nodeA] as Array<typeof nodeA> | undefined } },
    )

    expect(document.head.querySelectorAll('script[data-hv-jsonld="1"]')).toHaveLength(1)
    expect(document.head.querySelector('script[data-hv-jsonld="1"]')?.textContent).toContain('"A"')

    rerender({ jsonLd: [nodeB] })
    expect(document.head.querySelectorAll('script[data-hv-jsonld="1"]')).toHaveLength(1)
    expect(document.head.querySelector('script[data-hv-jsonld="1"]')?.textContent).toContain('"B"')

    rerender({ jsonLd: undefined })
    expect(document.head.querySelectorAll('script[data-hv-jsonld="1"]')).toHaveLength(0)

    rerender({ jsonLd: [nodeA] })
    unmount()
    expect(document.head.querySelectorAll('script[data-hv-jsonld="1"]')).toHaveLength(0)
  })
})
