import { describe, expect, it } from 'vitest'
import { escapeHtml, headTagsHtml } from '../../server/head.mjs'
import { NEWS_NOT_FOUND_HEAD, newsDetailPath, newsHead } from '@/lib/newsLocale'
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_ALT } from '@/lib/siteCopy'
import {
  DEFAULT_OG_IMAGE as SERVER_DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT as SERVER_DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT as SERVER_DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH as SERVER_DEFAULT_OG_IMAGE_WIDTH,
} from '../../server/head.mjs'
import { pageHeadTags, type HeadTag, type PageHeadInput } from '@/lib/pageHead'

/**
 * نگهبان هم‌سانی head بین SSR و کلاینت.
 *
 * دو پیاده‌سازی مستقل داریم: `server/head.mjs` (HTML اولیه) و `src/lib/pageHead.ts`
 * (ناوبری داخل SPA). هر refactor کوچک در یکی می‌تواند canonical/hreflang/og:image
 * را بی‌صدا از دیگری جدا کند؛ نتیجه‌اش صفحهٔ `?` یا کارت اشتراک‌گذاری بدون عکس است.
 * این تست همان ماتریسی را می‌سنجد که دستی تأیید شده بود: خبر ترجمه‌شده fa، همان
 * خبر روی sv، خبر بدون ترجمه و صفحهٔ ۴۰۴ — با صفر اختلاف.
 */

const ORIGIN = 'https://hamvatan.se'

/** امضای head: همان چیزهایی که گوگل/شبکه‌های اجتماعی می‌خوانند. */
interface HeadSignature {
  canonical: string[]
  alternates: string[]
  meta: Record<string, string>
}

function signatureOfHtml(html: string): HeadSignature {
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html><head>${html}</head><body></body></html>`,
    'text/html',
  )

  const canonical = [...doc.querySelectorAll('link[rel="canonical"]')]
    .map((link) => link.getAttribute('href') ?? '')
    .sort()
  const alternates = [...doc.querySelectorAll('link[rel="alternate"][hreflang]')]
    .map((link) => `${link.getAttribute('hreflang')}=${link.getAttribute('href')}`)
    .sort()

  const meta: Record<string, string> = {}
  for (const tag of doc.querySelectorAll('meta')) {
    const key = tag.getAttribute('property') ?? tag.getAttribute('name')
    if (key) meta[key] = tag.getAttribute('content') ?? ''
  }

  return { canonical, alternates, meta }
}

function signatureOfTags(tags: HeadTag[]): HeadSignature {
  const signature: HeadSignature = { canonical: [], alternates: [], meta: {} }

  for (const tag of tags) {
    if (tag.kind === 'link') {
      if (tag.rel === 'canonical') signature.canonical.push(tag.href)
      if (tag.rel === 'alternate' && tag.hreflang) {
        signature.alternates.push(`${tag.hreflang}=${tag.href}`)
      }
      continue
    }
    signature.meta[tag.name] = tag.content
  }

  signature.canonical.sort()
  signature.alternates.sort()
  return signature
}

/** همان داده‌ای که `ssrPrefetch` می‌سازد؛ نه بازنویسی دستی مقادیر. */
function newsFixture(locale: 'fa' | 'sv', item: Parameters<typeof newsHead>[0]) {
  const head = newsHead(item, locale)
  const path = newsDetailPath(item.slug, locale)
  return {
    path,
    ssr: {
      meta: { title: head.title, description: head.description, type: 'article' as const, image: head.image },
      canonicalPath: path,
      locale: head.locale,
      alternates: head.alternates,
      noindex: head.noindex,
      jsonLd: [],
    },
    client: {
      title: head.title,
      description: head.description,
      path,
      type: 'article' as const,
      locale: head.locale,
      alternates: head.alternates,
      image: head.image,
      noindex: head.noindex,
    } satisfies PageHeadInput,
    head,
  }
}

const translated = {
  slug: 'demo-work-permit-processing',
  title: 'زمان بررسی پرونده‌های اقامت کاری در سوئد کوتاه‌تر شد',
  excerpt: 'اداره مهاجرت سوئد اعلام کرد میانگین زمان رسیدگی کاهش یافته است.',
  titleSv: 'Kortare handläggningstider för arbetstillstånd',
  excerptSv: 'Migrationsverket meddelar att handläggningstiderna har kortats.',
  // نسخهٔ سوئدی فقط با متن کامل «واقعی» است (بدنهٔ فارسی در /sv نمایش داده نمی‌شود).
  bodySv: ['Migrationsverket uppger att handläggningstiderna har kortats.'],
  image: '/api/media/news/e6346c66-320e-4a0e-a700-33863eb30ee9.png',
}

const untranslated = {
  slug: 'demo-budget-labor-market',
  title: 'بودجه سال آینده سوئد و اثر آن بر بازار کار',
  excerpt: 'بسته پیشنهادی بودجه با تمرکز بر آموزش بزرگسالان.',
}

function ssrSignature(ssr: Parameters<typeof headTagsHtml>[0], path: string) {
  const tags = headTagsHtml(ssr, { origin: ORIGIN, url: path })
  // `origin.mjs` توضیح صفحه را جای تگ پیش‌فرض قالب می‌گذارد (نه داخل بلوک head)؛
  // برای مقایسه با کلاینت همان یک تگ را هم به امضای SSR اضافه می‌کنیم.
  const description = `<meta name="description" content="${escapeHtml(ssr.meta.description)}">`
  return signatureOfHtml(`${tags}\n${description}`)
}

describe('SSR ↔ client head parity', () => {
  const cases = [
    { name: 'خبر ترجمه‌شده، فارسی', ...newsFixture('fa', translated) },
    { name: 'همان خبر، سوئدی', ...newsFixture('sv', translated) },
    { name: 'خبر بدون ترجمه (فقط فارسی)', ...newsFixture('fa', untranslated) },
  ]

  for (const testCase of cases) {
    it(`${testCase.name}: صفر اختلاف`, () => {
      const ssr = ssrSignature(testCase.ssr, testCase.path)
      const client = signatureOfTags(pageHeadTags({ ...testCase.client, origin: ORIGIN }))
      expect(client).toEqual(ssr)
    })
  }

  it('نسخهٔ سوئدی canonical خودش، og:locale sv_SE و هر سه alternate را دارد', () => {
    const { ssr, path } = newsFixture('sv', translated)
    const signature = ssrSignature(ssr, path)
    const svPath = `${ORIGIN}/news/${translated.slug}/sv`

    expect(signature.canonical).toEqual([svPath])
    expect(signature.alternates).toEqual(
      [
        `fa=${ORIGIN}/news/${translated.slug}`,
        `sv=${svPath}`,
        `x-default=${ORIGIN}/news/${translated.slug}`,
      ].sort(),
    )
    expect(signature.meta['og:locale']).toBe('sv_SE')
    expect(signature.meta['og:locale:alternate']).toBe('fa_IR')
    expect(signature.meta['og:image']).toBe(`${ORIGIN}${translated.image}`)
    expect(signature.meta['twitter:image']).toBe(`${ORIGIN}${translated.image}`)
    expect(signature.meta['twitter:card']).toBe('summary_large_image')
    expect(signature.meta.robots).toBe('index, follow, max-image-preview:large')
  })

  it('صفحهٔ خصوصی/توکن‌دار در هر دو طرف noindex, nofollow می‌گیرد', () => {
    const path = '/post-ad/status/secret-token'
    const ssr = {
      meta: { title: 'مدیریت آگهی', description: 'مدیریت آگهی ثبت‌شده', type: 'website' as const },
      status: 200,
      canonicalPath: null,
      noindex: true,
      jsonLd: [],
    }
    const client: PageHeadInput = {
      title: 'مدیریت آگهی',
      description: 'مدیریت آگهی ثبت‌شده',
      path: null,
      type: 'website',
      noindex: true,
      robots: 'noindex, nofollow',
    }
    const ssrSig = ssrSignature(ssr, path)
    expect(signatureOfTags(pageHeadTags({ ...client, origin: ORIGIN }))).toEqual(ssrSig)
    expect(ssrSig.meta.robots).toBe('noindex, nofollow')
  })

  it('خبر بدون ترجمه هیچ alternate سوئدی و هیچ og:locale:alternate ندارد', () => {
    const { ssr, path } = newsFixture('fa', untranslated)
    const signature = ssrSignature(ssr, path)

    expect(signature.alternates).toEqual(
      [`fa=${ORIGIN}/news/${untranslated.slug}`, `x-default=${ORIGIN}/news/${untranslated.slug}`].sort(),
    )
    expect(signature.meta['og:locale:alternate']).toBeUndefined()
    // خبر بدون کاور کارت خالی ندارد؛ تصویر پیش‌فرض برند می‌آید.
    expect(signature.meta['og:image']).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
    expect(signature.meta['og:image:alt']).toBe(DEFAULT_OG_IMAGE_ALT)
    expect(signature.meta['twitter:card']).toBe('summary_large_image')
  })

  it('صفحهٔ ۴۰۴: بدون canonical/og:url، با noindex، حتی وقتی هر دو طرف یکی می‌گویند', () => {
    const ssr = {
      meta: { ...NEWS_NOT_FOUND_HEAD, type: 'website' as const },
      status: 404,
      canonicalPath: null,
      jsonLd: [],
    }
    const client: PageHeadInput = {
      ...NEWS_NOT_FOUND_HEAD,
      path: null,
      type: 'website',
      noindex: true,
    }

    const ssrSignature404 = ssrSignature(ssr, '/news/does-not-exist')
    expect(signatureOfTags(pageHeadTags({ ...client, origin: ORIGIN }))).toEqual(ssrSignature404)

    expect(ssrSignature404.canonical).toEqual([])
    expect(ssrSignature404.meta['og:url']).toBeUndefined()
    expect(ssrSignature404.meta.robots).toBe('noindex, follow')
    // صفحهٔ ۴۰۴ هم کارت اشتراک‌گذاری بی‌تصویر نمی‌ماند.
    expect(ssrSignature404.meta['og:image']).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
  })

  it('صفحهٔ بدون تصویر (فهرست): هر دو طرف همان تصویر پیش‌فرض و ابعادش را می‌دهند', () => {
    const ssr = {
      meta: { title: 'اخبار سوئد', description: 'خبرهای مهم سوئد', type: 'website' as const },
      status: 200,
      jsonLd: [],
    }
    const path = '/news/category/migration'
    const client = {
      title: 'اخبار سوئد',
      description: 'خبرهای مهم سوئد',
      path,
      type: 'website' as const,
    }

    const ssrSignatureList = ssrSignature(ssr, path)
    expect(signatureOfTags(pageHeadTags({ ...client, origin: ORIGIN }))).toEqual(ssrSignatureList)
    expect(ssrSignatureList.meta['og:image']).toBe(`${ORIGIN}${DEFAULT_OG_IMAGE}`)
    expect(ssrSignatureList.meta['og:image:width']).toBe(String(SERVER_DEFAULT_OG_IMAGE_WIDTH))
    expect(ssrSignatureList.meta['og:image:height']).toBe(String(SERVER_DEFAULT_OG_IMAGE_HEIGHT))
    expect(ssrSignatureList.meta['twitter:image:alt']).toBe(SERVER_DEFAULT_OG_IMAGE_ALT)
  })

  it('ثابت‌های تصویر پیش‌فرض در سرور و کلاینت یکی هستند', () => {
    expect(SERVER_DEFAULT_OG_IMAGE).toBe(DEFAULT_OG_IMAGE)
    expect(SERVER_DEFAULT_OG_IMAGE_ALT).toBe(DEFAULT_OG_IMAGE_ALT)
  })

  it('اختلاف واقعی را می‌گیرد: fa و sv هم‌امضا نیستند', () => {
    const fa = ssrSignature(newsFixture('fa', translated).ssr, newsDetailPath(translated.slug, 'fa'))
    const sv = ssrSignature(newsFixture('sv', translated).ssr, newsDetailPath(translated.slug, 'sv'))
    expect(fa).not.toEqual(sv)
  })

  it('JSON-LD فقط از سرور می‌آید و کلاینت آن را بازنویسی نمی‌کند', () => {
    const { ssr, path } = newsFixture('fa', translated)
    const html = headTagsHtml(
      {
        ...ssr,
        // گره باید @context داشته باشد وگرنه renderJsonLdScript آن را دور می‌ریزد.
        jsonLd: [{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'x' }],
      },
      { origin: ORIGIN, url: path },
    )

    expect(html).toContain('application/ld+json')
    const client = signatureOfTags(pageHeadTags({ ...newsFixture('fa', translated).client, origin: ORIGIN }))
    expect(client.meta['application/ld+json']).toBeUndefined()
  })
})
