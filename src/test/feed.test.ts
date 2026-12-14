import { describe, expect, it } from 'vitest'
import { renderAtomFeed } from '../../server/feed.mjs'
import { newsDetailPath } from '@/lib/newsLocale'

/**
 * فید Atom خبر: کانال توزیع و مکمل hreflang.
 *
 * نگهبان‌های مهم: XML معتبر و escapeشده، شناسهٔ پایدار برابر نشانی canonical،
 * ورودی سوئدی فقط وقتی ترجمهٔ کامل هست، و تاریخ ISO واقعی (بدون Date بی‌اعتبار).
 */

const ORIGIN = 'https://hamvatan.se'

const persian = {
  slug: 'demo-budget-labor-market',
  title: 'بودجه سال آینده سوئد و اثر آن بر بازار کار',
  excerpt: 'بسته پیشنهادی بودجه با تمرکز بر آموزش بزرگسالان و مشاغل فصلی.',
  publishedAt: '2026-11-16T10:02:29.861Z',
  category: 'economy',
}

const translated = {
  slug: 'demo-work-permit-processing',
  title: 'زمان بررسی پرونده‌های اقامت کاری در سوئد کوتاه‌تر شد',
  excerpt: 'اداره مهاجرت سوئد اعلام کرد میانگین زمان رسیدگی کاهش یافته است.',
  publishedAt: '2026-11-17T10:02:29.861Z',
  category: 'migration',
  titleSv: 'Kortare handläggningstider för arbetstillstånd',
  excerptSv: 'Migrationsverket meddelar att handläggningstiderna har kortats.',
  bodySv: ['Migrationsverket uppger att handläggningstiderna har kortats.'],
}

function render(items: unknown[], extra: Partial<Parameters<typeof renderAtomFeed>[0]> = {}) {
  return renderAtomFeed({
    origin: ORIGIN,
    items: items as Parameters<typeof renderAtomFeed>[0]['items'],
    title: 'Hamvatan.se — اخبار سوئد به فارسی',
    subtitle: 'اخبار روز سوئد به فارسی.',
    ...extra,
  })
}

function parse(xml: string) {
  return new DOMParser().parseFromString(xml, 'application/xml')
}

function entryIds(xml: string) {
  return [...parse(xml).querySelectorAll('entry > id')].map((node) => node.textContent)
}

describe('renderAtomFeed', () => {
  it('فید Atom معتبر با xml:lang=fa، self link و updated تازه‌ترین خبر', () => {
    const xml = render([persian, translated])
    const doc = parse(xml)

    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.documentElement.getAttribute('xmlns')).toBe('http://www.w3.org/2005/Atom')
    expect(doc.documentElement.getAttribute('xml:lang')).toBe('fa')

    const self = doc.querySelector('feed > link[rel="self"]')
    expect(self?.getAttribute('href')).toBe(`${ORIGIN}/feed.xml`)
    expect(self?.getAttribute('type')).toBe('application/atom+xml')
    // تازه‌ترین publishedAt، نه ساعت ساخت فید.
    expect(doc.querySelector('feed > updated')?.textContent).toBe('2026-11-17T10:02:29.861Z')
  })

  it('خبر فارسی یک ورودی با شناسهٔ canonical و تاریخ ISO می‌گیرد', () => {
    const doc = parse(render([persian]))
    const entries = doc.querySelectorAll('entry')

    expect(entries).toHaveLength(1)
    expect(entries[0].getAttribute('xml:lang')).toBe('fa')
    expect(entries[0].querySelector('id')?.textContent).toBe(newsDetailPath(persian.slug, 'fa').replace(/^\//, `${ORIGIN}/`))
    expect(entries[0].querySelector('published')?.textContent).toBe(persian.publishedAt)
    expect(entries[0].querySelector('updated')?.textContent).toBe(persian.publishedAt)
    expect(entries[0].querySelector('summary')?.textContent).toBe(persian.excerpt)
    // بدون ترجمه، فقط لینک fa است.
    expect(entries[0].querySelectorAll('link[rel="alternate"]')).toHaveLength(1)
  })

  it('خبر ترجمه‌شده دو ورودی fa و sv با لینک‌های متقابل می‌دهد', () => {
    const xml = render([translated])
    const doc = parse(xml)
    const entries = [...doc.querySelectorAll('entry')]

    expect(entries.map((entry) => entry.getAttribute('xml:lang'))).toEqual(['fa', 'sv'])
    expect(entries.map((entry) => entry.querySelector('title')?.textContent)).toEqual([
      translated.title,
      translated.titleSv,
    ])
    expect(entries.map((entry) => entry.querySelector('summary')?.textContent)).toEqual([
      translated.excerpt,
      translated.excerptSv,
    ])

    const faId = `${ORIGIN}${newsDetailPath(translated.slug, 'fa')}`
    const svId = `${ORIGIN}${newsDetailPath(translated.slug, 'sv')}`
    expect(entries.map((entry) => entry.querySelector('id')?.textContent)).toEqual([faId, svId])

    // هر دو ورودی هر دو نشانی را اعلام می‌کنند (مکمل hreflang، نه جانشین آن).
    for (const entry of entries) {
      const links = [...entry.querySelectorAll('link[rel="alternate"]')].map(
        (link) => `${link.getAttribute('hreflang')}=${link.getAttribute('href')}`,
      )
      expect(links.sort()).toEqual([`fa=${faId}`, `sv=${svId}`].sort())
    }
  })

  it('نیمه‌ترجمه ورودی سوئدی نمی‌سازد', () => {
    const partial = { ...persian, titleSv: 'Bara rubrik' }
    expect(entryIds(render([partial]))).toEqual([`${ORIGIN}${newsDetailPath(partial.slug, 'fa')}`])

    // تیتر و خلاصهٔ سوئدی بدون متن: صفحهٔ /sv وجود ندارد، پس ورودی sv هم نیست.
    const noBody = { ...persian, titleSv: 'Rubrik', excerptSv: 'Sammanfattning' }
    expect(entryIds(render([noBody]))).toEqual([`${ORIGIN}${newsDetailPath(noBody.slug, 'fa')}`])
  })

  it('متن‌های XML را escape می‌کند و ورودی بدون تاریخ/شناسه را کنار می‌گذارد', () => {
    const tricky = {
      ...persian,
      slug: 'a&b',
      title: 'A & B <script>',
      excerpt: `متن "نقل‌شده" & <tag>`,
    }
    const xml = render([tricky, { ...persian, slug: 'no-date', publishedAt: 'not-a-date' }, { ...persian, slug: '' }])
    const doc = parse(xml)

    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.querySelectorAll('entry')).toHaveLength(1)

    const entry = doc.querySelector('entry')
    expect(entry?.querySelector('title')?.textContent).toBe('A & B <script>')
    expect(entry?.querySelector('summary')?.textContent).toBe('متن "نقل‌شده" & <tag>')
    // شناسه با slug کدگذاری‌شده ساخته می‌شود، پس مسیر با & نمی‌شکند.
    expect(entry?.querySelector('id')?.textContent).toBe(`${ORIGIN}${newsDetailPath('a&b', 'fa')}`)
    expect(xml).not.toContain('<script>')
  })

  it('سقف خبر را رعایت می‌کند و ورودی تکراری نمی‌سازد', () => {
    const xml = render([translated, translated, persian], { limit: 1 })
    // یک خبر (دو ورودی) حداکثر؛ تکرار slug هم dedupe می‌شود.
    expect(entryIds(xml)).toEqual([
      `${ORIGIN}${newsDetailPath(translated.slug, 'fa')}`,
      `${ORIGIN}${newsDetailPath(translated.slug, 'sv')}`,
    ])
  })

  it('فید بدون خبر همچنان XML معتبر با updated فعلی است', () => {
    const now = new Date('2026-01-02T03:04:05.000Z')
    const doc = parse(render([], { now }))

    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.querySelector('feed > updated')?.textContent).toBe(now.toISOString())
    expect(doc.querySelectorAll('entry')).toHaveLength(0)
  })
})
