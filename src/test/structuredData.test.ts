import { describe, expect, it } from 'vitest'
import {
  breadcrumbNode,
  itemListNode,
  jobPostingNode,
  localBusinessNode,
  newsArticleNode,
  organizationNode,
  websiteNode,
  type JsonLdNode,
} from '@/lib/structuredData'
import type { Business, Job, NewsItem } from '@/types'

// داده ساختاریافته: فقط فیلدهای واقعی، نوع درست و نشانی مطلق.

const ORIGIN = 'https://example.test'
const target = { origin: `${ORIGIN}/`, url: '/news/example' }

const news: NewsItem = {
  id: 1,
  slug: 'example',
  title: 'خبر نمونه',
  excerpt: 'خلاصهٔ خبر',
  category: 'migration',
  publishedAt: '2026-11-07T14:05:21.995Z',
  updatedAt: '2026-11-08T09:00:00.000Z',
  image: '/media/news/example.jpg',
}

const job: Job = {
  id: 2,
  slug: 'driver',
  title: 'راننده',
  company: 'شرکت نمونه',
  category: 'transport',
  type: 'full-time',
  city: 'malmo',
  description: 'شرح کامل موقعیت',
  publishedAt: '2026-11-19T14:05:21.995Z',
  expiresAt: '2026-12-19T14:05:21.995Z',
  salaryMin: 32000,
  salaryMax: 38000,
  salaryCurrency: 'SEK',
  salaryPeriod: 'month',
}

const business: Business = {
  id: 3,
  slug: 'cafe',
  name: 'کافهٔ نمونه',
  description: ['پاراگراف اول', 'پاراگراف دوم'],
  city: 'stockholm',
  cityLabel: 'استکهلم',
  websiteUrl: 'https://example.se',
  logoUrl: '/media/logo.png',
  contactEmail: 'info@example.se',
  publishedAt: '2026-11-01T00:00:00.000Z',
}

describe('newsArticleNode', () => {
  it('builds an absolute NewsArticle with every Google-recommended property it can source', () => {
    const node = newsArticleNode(news, target, 'مهاجرت و اقامت')

    expect(node['@type']).toBe('NewsArticle')
    expect(node.headline).toBe('خبر نمونه')
    expect(node.url).toBe(`${ORIGIN}/news/example`)
    expect(node.image).toBe(`${ORIGIN}/media/news/example.jpg`)
    expect(node.mainEntityOfPage).toEqual({
      '@type': 'WebPage',
      '@id': `${ORIGIN}/news/example`,
    })
    expect(node.datePublished).toBe('2026-11-07T14:05:21.995Z')
    expect(node.dateModified).toBe('2026-11-08T09:00:00.000Z')
    expect(node.articleSection).toBe('مهاجرت و اقامت')
    expect(node.inLanguage).toBe('fa-IR')
    expect(node.author).toMatchObject({ '@type': 'Organization', name: 'Hamvatan.se' })
    expect(node.publisher).toMatchObject({
      '@type': 'Organization',
      name: 'Hamvatan.se',
      logo: { '@type': 'ImageObject', url: `${ORIGIN}/brand-logo.png`, width: 512, height: 512 },
    })
  })

  it('attributes a translated article to its original source as CreativeWork', () => {
    const node = newsArticleNode(
      {
        ...news,
        sourceUrl: 'https://www.migrationsverket.se/nyhet',
        source: 'Migrationsverket',
      },
      target,
      'مهاجرت و اقامت',
    )

    // schema.org برای این دو ویژگی دامنهٔ CreativeWork می‌خواهد، نه رشتهٔ خالی.
    expect(node.isBasedOn).toEqual({
      '@type': 'CreativeWork',
      url: 'https://www.migrationsverket.se/nyhet',
      name: 'Migrationsverket',
    })
    expect(node.citation).toEqual({
      '@type': 'CreativeWork',
      url: 'https://www.migrationsverket.se/nyhet',
      name: 'Migrationsverket',
    })
  })

  it('keeps the CreativeWork url-only when no real source name is stored', () => {
    const node = newsArticleNode(
      { ...news, sourceUrl: 'https://www.svt.se/nyhet', source: '   ' },
      target,
    )

    // نام منبع حدس زده نمی‌شود؛ فقط همان نشانی واقعی می‌ماند.
    expect(node.isBasedOn).toEqual({ '@type': 'CreativeWork', url: 'https://www.svt.se/nyhet' })
    expect(node.citation).toEqual({ '@type': 'CreativeWork', url: 'https://www.svt.se/nyhet' })
  })

  it('makes a same-origin source absolute and never rewrites an external one', () => {
    const internal = newsArticleNode({ ...news, sourceUrl: '/media/source.pdf' }, target)
    expect(internal.isBasedOn).toEqual({
      '@type': 'CreativeWork',
      url: `${ORIGIN}/media/source.pdf`,
    })

    const external = newsArticleNode({ ...news, sourceUrl: 'https://www.svt.se/a?b=1#x' }, target)
    expect((external.isBasedOn as { url: string }).url).toBe('https://www.svt.se/a?b=1#x')
  })

  it('omits attribution when the row has no source URL instead of inventing one', () => {
    const node = newsArticleNode({ ...news, sourceUrl: undefined, source: 'SVT' }, target)
    expect('isBasedOn' in node).toBe(false)
    expect('citation' in node).toBe(false)
  })

  it('drops invalid dates, empty description and a missing cover image', () => {
    const node = newsArticleNode(
      { ...news, publishedAt: 'not-a-date', updatedAt: '', excerpt: '', image: undefined },
      target,
    )
    expect('datePublished' in node).toBe(false)
    expect('dateModified' in node).toBe(false)
    expect('description' in node).toBe(false)
    expect('articleSection' in node).toBe(false)
    expect('image' in node).toBe(false)
  })
})

describe('jobPostingNode', () => {
  it('maps employment type and city with absolute URL', () => {
    const node = jobPostingNode(job, { origin: ORIGIN, url: '/jobs/driver' }, 'مالمو')

    expect(node['@type']).toBe('JobPosting')
    expect(node.title).toBe('راننده')
    expect(node.description).toBe('شرح کامل موقعیت')
    expect(node.datePosted).toBe('2026-11-19T14:05:21.995Z')
    expect(node.validThrough).toBe('2026-12-19T14:05:21.995Z')
    expect(node.employmentType).toBe('FULL_TIME')
    expect(node.url).toBe(`${ORIGIN}/jobs/driver`)
    expect(node.hiringOrganization).toEqual({ '@type': 'Organization', name: 'شرکت نمونه' })
    expect(node.jobLocation).toEqual({
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'مالمو',
        addressCountry: 'SE',
      },
    })
    expect(node.baseSalary).toEqual({
      '@type': 'MonetaryAmount',
      currency: 'SEK',
      value: { '@type': 'QuantitativeValue', unitText: 'MONTH', minValue: 32000, maxValue: 38000 },
    })
    expect('jobLocationType' in node).toBe(false)
  })

  it('شناسهٔ پایدار آگهی را به identifier می‌دهد', () => {
    const node = jobPostingNode(job, target, 'مالمو')
    expect(node.identifier).toEqual({
      '@type': 'PropertyValue',
      name: 'Hamvatan.se job id',
      value: String(job.id),
    })

    // id رشته‌ای هم همان‌طور کار می‌کند (API برای آگهی تازه UUID هم می‌دهد).
    const uuid = jobPostingNode({ ...job, id: 'job-uuid-1' }, target, 'مالمو')
    expect((uuid.identifier as Record<string, unknown>).value).toBe('job-uuid-1')
  })

  it('directApply را اعلام نمی‌کند چون درخواست بیرونی است', () => {
    // جریان واقعی (JobDetailPage): اگر applyUrl هست دکمه به سایت کارفرما باز
    // می‌شود و اگر نه، mailto به contactEmail. فرم درخواست داخلی وجود ندارد،
    // پس directApply: true این‌جا مجاز نیست (سیاست Google Jobs).
    const external = jobPostingNode(
      { ...job, applyUrl: 'https://example.se/apply', contactEmail: 'hr@example.se' },
      target,
      'مالمو',
    )
    expect('directApply' in external).toBe(false)
    expect('directApply' in jobPostingNode(job, target, 'مالمو')).toBe(false)
  })

  it('omits negotiated salary and a missing expiry instead of inventing them', () => {
    const node = jobPostingNode(
      { ...job, salaryMin: null, salaryMax: null, salaryPeriod: undefined, expiresAt: undefined },
      target,
      'مالمو',
    )
    expect('baseSalary' in node).toBe(false)
    expect('validThrough' in node).toBe(false)
  })

  it('declares remote jobs as TELECOMMUTE without a fake employment type', () => {
    const node = jobPostingNode({ ...job, type: 'remote', city: undefined }, target)
    expect('employmentType' in node).toBe(false)
    expect(node.jobLocationType).toBe('TELECOMMUTE')
    expect(node.applicantLocationRequirements).toEqual({ '@type': 'Country', name: 'Sweden' })
    expect('jobLocation' in node).toBe(false)
  })
})

describe('localBusinessNode', () => {
  it('builds a LocalBusiness with address, contacts and absolute image', () => {
    const node = localBusinessNode(business, { origin: ORIGIN, url: '/businesses/cafe' })

    expect(node['@type']).toBe('LocalBusiness')
    expect(node['@id']).toBe(`${ORIGIN}/businesses/cafe`)
    expect(node.name).toBe('کافهٔ نمونه')
    expect(node.description).toBe('پاراگراف اول\n\nپاراگراف دوم')
    expect(node.image).toBe(`${ORIGIN}/media/logo.png`)
    expect(node.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: 'استکهلم',
      addressCountry: 'SE',
    })
    expect(node.email).toBe('info@example.se')
    expect(node.sameAs).toEqual(['https://example.se'])
    expect('telephone' in node).toBe(false)
  })
})

describe('breadcrumbNode', () => {
  it('numbers positions and resolves every item against the origin', () => {
    const node = breadcrumbNode(
      [
        { name: 'خانه', path: '/' },
        { name: 'اخبار', path: '/news' },
        { name: 'خبر نمونه', path: '/news/example' },
      ],
      `${ORIGIN}/`,
    )

    expect(node['@type']).toBe('BreadcrumbList')
    expect(node.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'خانه', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'اخبار', item: `${ORIGIN}/news` },
      {
        '@type': 'ListItem',
        position: 3,
        name: 'خبر نمونه',
        item: `${ORIGIN}/news/example`,
      },
    ])
  })

  it('keeps relative paths when the origin is unknown', () => {
    const node = breadcrumbNode([{ name: 'خانه', path: '/' }], '') as JsonLdNode
    expect((node.itemListElement as Array<{ item: string }>)[0].item).toBe('/')
  })
})

describe('websiteNode', () => {
  it('declares the site with a SearchAction on the real q search', () => {
    const node = websiteNode(ORIGIN) as JsonLdNode & {
      potentialAction: {
        '@type': string
        target: { urlTemplate: string }
        'query-input': string
      }
    }

    expect(node['@type']).toBe('WebSite')
    expect(node['@id']).toBe(`${ORIGIN}/#website`)
    expect(node.url).toBe(ORIGIN)
    expect(node.inLanguage).toBe('fa-IR')
    // موجودیت برند فقط یک‌بار تعریف می‌شود و WebSite به همان ارجاع می‌دهد.
    expect(node.publisher).toEqual({ '@id': `${ORIGIN}/#organization` })
    expect(node.potentialAction['@type']).toBe('SearchAction')
    expect(node.potentialAction.target.urlTemplate).toBe(
      `${ORIGIN}/news?q={search_term_string}`,
    )
    expect(node.potentialAction['query-input']).toBe('required name=search_term_string')
  })
})

describe('organizationNode', () => {
  it('fixes the brand entity with a stable @id, logo and honest coverage', () => {
    const node = organizationNode(`${ORIGIN}/`)

    expect(node['@type']).toBe('Organization')
    expect(node['@id']).toBe(`${ORIGIN}/#organization`)
    expect(node.name).toBe('Hamvatan.se')
    expect(node.url).toBe(ORIGIN)
    expect(node.logo).toEqual({
      '@type': 'ImageObject',
      url: `${ORIGIN}/brand-logo.png`,
      width: 512,
      height: 512,
    })
    expect(node.areaServed).toEqual({ '@type': 'Country', name: 'Sweden' })
    expect(node.knowsLanguage).toEqual(['fa-IR', 'sv-SE'])
    // هیچ ادعای تأییدنشده (sameAs، شماره تماس، نشانی) ساخته نمی‌شود.
    expect('sameAs' in node).toBe(false)
    expect('telephone' in node).toBe(false)
  })
})

describe('itemListNode', () => {
  it('numbers the rendered cards in order with absolute URLs', () => {
    const node = itemListNode('اخبار سوئد', `${ORIGIN}/news`, [
      { url: `${ORIGIN}/news/first`, name: 'خبر اول' },
      { url: `${ORIGIN}/news/second` },
    ])

    expect(node?.['@type']).toBe('ItemList')
    expect(node?.name).toBe('اخبار سوئد')
    expect(node?.url).toBe(`${ORIGIN}/news`)
    expect(node?.numberOfItems).toBe(2)
    expect(node?.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, url: `${ORIGIN}/news/first`, name: 'خبر اول' },
      // عنوان خالی حذف می‌شود، نه رشتهٔ تهی.
      { '@type': 'ListItem', position: 2, url: `${ORIGIN}/news/second` },
    ])
  })

  it('returns null for an empty list instead of an empty ItemList', () => {
    expect(itemListNode('اخبار سوئد', `${ORIGIN}/news`, [])).toBeNull()
  })
})
