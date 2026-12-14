import { describe, expect, it } from 'vitest'
import {
  newsAlternates,
  newsCopy,
  newsDetailPath,
  newsHead,
  swedishNewsSlug,
} from '@/lib/newsLocale'
import { NEWS_NOT_FOUND_HEAD } from '@/lib/newsLocale'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'

// نسخهٔ سوئدی اختیاری است: هر جا متن سوئدی کامل نباشد باید همان فارسی بیاید
// (صفحهٔ /sv نباید خالی یا نیمه‌سوئدی باشد) و hreflangها همیشه متقابل بمانند.
// «کامل» یعنی تیتر + خلاصه + متن؛ بدون متن، /sv تیتر سوئدی روی بدنهٔ فارسی
// بود و همین دلیل اضافه شدن bodySv است.

const withSwedish = {
  title: 'خبر فارسی',
  excerpt: 'خلاصهٔ فارسی',
  body: ['پاراگراف اول فارسی'],
  titleSv: 'Svensk rubrik',
  excerptSv: 'Svensk sammanfattning',
  bodySv: ['Första stycket på svenska'],
}

const withoutSwedish = { title: 'خبر فارسی', excerpt: 'خلاصهٔ فارسی', body: ['پاراگراف اول فارسی'] }

describe('newsCopy', () => {
  it('نسخهٔ سوئدی تیتر، خلاصه و متن سوئدی را می‌دهد', () => {
    expect(newsCopy(withSwedish, 'sv')).toEqual({
      title: 'Svensk rubrik',
      excerpt: 'Svensk sammanfattning',
      body: ['Första stycket på svenska'],
      hasSwedish: true,
    })
  })

  it('نسخهٔ سوئدی بدون متن سوئدی به فارسی برمی‌گردد', () => {
    expect(newsCopy(withoutSwedish, 'sv')).toEqual({
      title: 'خبر فارسی',
      excerpt: 'خلاصهٔ فارسی',
      body: ['پاراگراف اول فارسی'],
      hasSwedish: false,
    })
  })

  // قلب این بند: تیتر و خلاصهٔ سوئدی بدون بدنهٔ سوئدی یعنی متن فارسی وسط صفحهٔ
  // /sv — همان چیزی که نباید دوباره برگردد.
  it('تیتر و خلاصهٔ سوئدی بدون متن سوئدی نیمه‌ترجمه است', () => {
    const copy = newsCopy({ ...withSwedish, bodySv: [] }, 'sv')

    expect(copy).toEqual({
      title: 'خبر فارسی',
      excerpt: 'خلاصهٔ فارسی',
      body: ['پاراگراف اول فارسی'],
      hasSwedish: false,
    })
  })

  it('تیتر سوئدی خالی/فاصله مثل نبودنش است', () => {
    expect(newsCopy({ ...withSwedish, titleSv: '   ' }, 'sv').hasSwedish).toBe(false)
    expect(newsCopy({ ...withSwedish, titleSv: '   ' }, 'sv').title).toBe('خبر فارسی')
  })

  it('نسخهٔ فارسی همیشه فارسی می‌ماند، حتی وقتی ترجمه هست', () => {
    expect(newsCopy(withSwedish, 'fa')).toEqual({
      title: 'خبر فارسی',
      excerpt: 'خلاصهٔ فارسی',
      body: ['پاراگراف اول فارسی'],
      hasSwedish: true,
    })
  })

  // قاعدهٔ مستند: نسخهٔ سوئدی فقط با «هر دو» فیلد ساخته می‌شود؛ نیمه‌ترجمه به
  // فارسی برمی‌گردد تا تیتر سوئدی با چکیدهٔ فارسی قاطی نشود.
  it('تیتر سوئدی بدون خلاصهٔ سوئدی نیمه‌ترجمه است و فارسی نمایش می‌شود', () => {
    expect(newsCopy({ ...withSwedish, excerptSv: '' }, 'sv')).toEqual({
      title: 'خبر فارسی',
      excerpt: 'خلاصهٔ فارسی',
      body: ['پاراگراف اول فارسی'],
      hasSwedish: false,
    })
  })

  it('خلاصهٔ سوئدی بدون تیتر سوئدی هم نیمه‌ترجمه است', () => {
    expect(newsCopy({ ...withSwedish, titleSv: '' }, 'sv')).toEqual({
      title: 'خبر فارسی',
      excerpt: 'خلاصهٔ فارسی',
      body: ['پاراگراف اول فارسی'],
      hasSwedish: false,
    })
  })

  it('خلاصهٔ سوئدی فاصله‌دار (whitespace) مثل خالی است', () => {
    expect(newsCopy({ ...withSwedish, excerptSv: '   ' }, 'sv').hasSwedish).toBe(false)
  })
})

describe('newsDetailPath و swedishNewsSlug', () => {
  it('دو نشانی جدا می‌سازد و slug را کدگذاری می‌کند', () => {
    expect(newsDetailPath('my-news', 'fa')).toBe('/news/my-news')
    expect(newsDetailPath('my-news', 'sv')).toBe('/news/my-news/sv')
    expect(newsDetailPath('a b', 'sv')).toBe('/news/a%20b/sv')
  })

  it('فقط مسیر دو‌سگمنتی sv را می‌شناسد', () => {
    expect(swedishNewsSlug('/news/my-news/sv')).toBe('my-news')
    expect(swedishNewsSlug('/news/my-news/sv/')).toBe('my-news')
    expect(swedishNewsSlug('/news/my-news')).toBeNull()
    expect(swedishNewsSlug('/news')).toBeNull()
  })
})

describe('newsAlternates', () => {
  it('خبر دارای متن سوئدی: سه تگ متقابل fa/sv/x-default با x-default روی فارسی', () => {
    expect(newsAlternates('my-news', true)).toEqual([
      { hreflang: 'fa', path: '/news/my-news' },
      { hreflang: 'sv', path: '/news/my-news/sv' },
      { hreflang: 'x-default', path: '/news/my-news' },
    ])
  })

  it('خبر بدون متن سوئدی: هیچ تگ sv و هیچ تگ خالی/تکراری', () => {
    const alternates = newsAlternates('my-news', false)
    expect(alternates).toEqual([
      { hreflang: 'fa', path: '/news/my-news' },
      { hreflang: 'x-default', path: '/news/my-news' },
    ])
    expect(alternates.some((alternate) => alternate.hreflang === 'sv')).toBe(false)
    expect(new Set(alternates.map((alternate) => alternate.hreflang)).size).toBe(alternates.length)
    expect(alternates.every((alternate) => alternate.path.length > 1)).toBe(true)
  })

  it('x-default همیشه به نسخهٔ فارسی (self-referencing) اشاره می‌کند', () => {
    for (const complete of [true, false]) {
      const alternates = newsAlternates('my-news', complete)
      const fa = alternates.find((alternate) => alternate.hreflang === 'fa')
      const xDefault = alternates.find((alternate) => alternate.hreflang === 'x-default')
      expect(fa?.path).toBe('/news/my-news')
      expect(xDefault?.path).toBe(fa?.path)
    }
  })
})

// همین تابع هم در SSR و هم در <head> کلاینتی صدا زده می‌شود؛ تست‌ها قرارداد
// هر حالت خبر (هر دو فیلد / هیچ‌کدام / فقط یکی) را قفل می‌کنند.
describe('newsHead', () => {
  const slug = 'demo-work-permit-processing'

  it('هر دو فیلد سوئدی: متای سوئدی، سه alternate و بدون noindex', () => {
    const head = newsHead({ ...withSwedish, slug }, 'sv')

    expect(head).toEqual({
      title: 'Svensk rubrik',
      description: 'Svensk sammanfattning',
      locale: 'sv',
      alternates: [
        { hreflang: 'fa', path: `/news/${slug}` },
        { hreflang: 'sv', path: `/news/${slug}/sv` },
        { hreflang: 'x-default', path: `/news/${slug}` },
      ],
      noindex: false,
    })
  })

  it('همان خبر روی مسیر فارسی: متای فارسی، ولی هر سه alternate می‌مانند', () => {
    const head = newsHead({ ...withSwedish, slug }, 'fa')

    expect(head.title).toBe('خبر فارسی')
    expect(head.description).toBe('خلاصهٔ فارسی')
    expect(head.locale).toBe('fa')
    expect(head.alternates.map((alternate) => alternate.hreflang)).toEqual(['fa', 'sv', 'x-default'])
    expect(head.noindex).toBe(false)
  })

  it('بدون فیلد سوئدی: فقط fa و x-default، locale فارسی و /sv با noindex', () => {
    const fa = newsHead({ ...withoutSwedish, slug }, 'fa')
    const sv = newsHead({ ...withoutSwedish, slug }, 'sv')

    expect(fa.alternates.map((alternate) => alternate.hreflang)).toEqual(['fa', 'x-default'])
    expect(sv.alternates.map((alternate) => alternate.hreflang)).toEqual(['fa', 'x-default'])
    expect(sv.title).toBe('خبر فارسی')
    expect(sv.locale).toBe('fa')
    expect(sv.noindex).toBe(true)
    expect(fa.noindex).toBe(false)
  })

  it('نیمه‌ترجمه در SSR/کلاینت همان رفتار «بدون ترجمه» را دارد', () => {
    const titleOnly = newsHead({ ...withSwedish, excerptSv: '', slug }, 'sv')
    const excerptOnly = newsHead({ ...withSwedish, titleSv: '', slug }, 'sv')

    for (const head of [titleOnly, excerptOnly]) {
      expect(head.title).toBe('خبر فارسی')
      expect(head.locale).toBe('fa')
      expect(head.noindex).toBe(true)
      expect(head.alternates.map((alternate) => alternate.hreflang)).toEqual(['fa', 'x-default'])
    }
  })

  it('سرصفحهٔ خبر ناموجود متن واقعی است، نه خالی/«null»', () => {
    expect(NEWS_NOT_FOUND_HEAD.title.length).toBeGreaterThan(3)
    expect(NEWS_NOT_FOUND_HEAD.description.length).toBeGreaterThan(20)
    expect(`${NEWS_NOT_FOUND_HEAD.title} ${NEWS_NOT_FOUND_HEAD.description}`).not.toMatch(/null|undefined/)
  })

  it('خلاصهٔ خالی به توضیح پیش‌فرض سایت برمی‌گردد (نه رشتهٔ خالی)', () => {
    const head = newsHead({ title: 'خبر بدون خلاصه', slug }, 'fa')

    expect(head.description).toBe(SITE_DESCRIPTION)
    expect(head.description.length).toBeGreaterThan(20)
  })
})
