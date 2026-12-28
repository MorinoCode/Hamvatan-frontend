import { describe, expect, it } from 'vitest'
import {
  absoluteUrl,
  breadcrumbNode,
  itemListNode,
  jobPostingNode,
  localBusinessNode,
  newsArticleNode,
  organizationNode,
  productOfferNode,
  websiteNode,
  type JsonLdNode,
} from '@/lib/structuredData'
import type { Business, Classified, Job, NewsItem } from '@/types'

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
    expect(node.author).toEqual({ '@id': `${ORIGIN}/#organization` })
    expect(node.publisher).toEqual({ '@id': `${ORIGIN}/#organization` })
  })

  it('uses categoryNameSv on Swedish articles and does not double-prefix external images', () => {
    const node = newsArticleNode(
      {
        ...news,
        categoryNameSv: 'Migration och uppehållstillstånd',
        image: 'https://cdn.example.se/cover.jpg',
      },
      target,
      'مهاجرت و اقامت',
      'sv',
    )

    expect(node.inLanguage).toBe('sv-SE')
    expect(node.articleSection).toBe('Migration och uppehållstillstånd')
    expect(node.image).toBe('https://cdn.example.se/cover.jpg')
  })

  it('falls back to categoryLabel when categoryNameSv is blank and drops unsafe image URLs', () => {
    const node = newsArticleNode(
      { ...news, categoryNameSv: '   ', image: 'javascript:alert(1)', excerpt: '   ' },
      target,
      'مهاجرت و اقامت',
      'sv',
    )
    expect(node.articleSection).toBe('مهاجرت و اقامت')
    expect('image' in node).toBe(false)
    expect('description' in node).toBe(false)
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
    expect(node.description).toBe('<p>شرح کامل موقعیت</p>')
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

  it('supports isRemote on full_time, formats HTML paragraphs safely, adds addressRegion and companyWebsiteUrl', () => {
    const node = jobPostingNode(
      {
        ...job,
        type: 'full_time',
        isRemote: true,
        cityCounty: 'Skåne län',
        companyWebsiteUrl: 'https://company.example.se',
        companyLogoUrl: 'https://cdn.example.se/logo.png',
        description: 'پاراگراف اول <script>\n\nپاراگراف دوم & سوم',
      },
      target,
      'مالمو',
    )
    expect(node.employmentType).toBe('FULL_TIME')
    expect(node.jobLocationType).toBe('TELECOMMUTE')
    expect(node.applicantLocationRequirements).toEqual({ '@type': 'Country', name: 'Sweden' })
    expect(node.description).toBe('<p>پاراگراف اول &lt;script&gt;</p><p>پاراگراف دوم &amp; سوم</p>')
    expect(node.jobLocation).toEqual({
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'مالمو',
        addressRegion: 'Skåne län',
        addressCountry: 'SE',
      },
    })
    expect(node.hiringOrganization).toEqual({
      '@type': 'Organization',
      name: 'شرکت نمونه',
      sameAs: 'https://company.example.se',
      logo: { '@type': 'ImageObject', url: 'https://cdn.example.se/logo.png' },
    })
  })

  it('emits Sweden Place fallback for non-remote jobs without a city and rejects unsafe company URLs', () => {
    const node = jobPostingNode(
      {
        ...job,
        city: undefined,
        companyWebsiteUrl: 'javascript:alert(1)',
        companyLogoUrl: 'javascript:alert(1)',
      },
      target,
    )
    expect(node.jobLocation).toEqual({
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'SE',
      },
    })
    expect(node.hiringOrganization).toEqual({ '@type': 'Organization', name: 'شرکت نمونه' })
  })
})

describe('localBusinessNode', () => {
  it('builds a LocalBusiness with address, contacts and absolute image and logo', () => {
    const node = localBusinessNode(business, { origin: ORIGIN, url: '/businesses/cafe' })

    expect(node['@type']).toBe('LocalBusiness')
    expect(node['@id']).toBe(`${ORIGIN}/businesses/cafe`)
    expect(node.name).toBe('کافهٔ نمونه')
    expect(node.description).toBe('پاراگراف اول\n\nپاراگراف دوم')
    expect(node.image).toBe(`${ORIGIN}/media/logo.png`)
    expect(node.logo).toBe(`${ORIGIN}/media/logo.png`)
    expect(node.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: 'استکهلم',
      addressCountry: 'SE',
    })
    expect(node.email).toBe('info@example.se')
    expect(node.sameAs).toEqual(['https://example.se'])
    expect('telephone' in node).toBe(false)
  })

  it('normalizes websiteUrl in sameAs and strips unsafe schemes', () => {
    const trimmed = localBusinessNode(
      { ...business, websiteUrl: '  https://example.se/about  ' },
      { origin: ORIGIN, url: '/businesses/cafe' },
    )
    expect(trimmed.sameAs).toEqual(['https://example.se/about'])

    const unsafe = localBusinessNode(
      { ...business, websiteUrl: 'javascript:alert(1)' },
      { origin: ORIGIN, url: '/businesses/cafe' },
    )
    expect('sameAs' in unsafe).toBe(false)
  })

  it('maps business categories to schema.org subtypes and includes addressRegion', () => {
    const cases: Array<[string, string]> = [
      ['restaurant', 'Restaurant'],
      ['beauty', 'BeautySalon'],
      ['finance', 'AccountingService'],
      ['accounting', 'AccountingService'],
      ['health', 'MedicalClinic'],
      ['shopping', 'Store'],
      ['market', 'Store'],
      ['retail', 'Store'],
      ['education', 'EducationalOrganization'],
      ['other', 'LocalBusiness'],
    ]
    for (const [category, expectedType] of cases) {
      const node = localBusinessNode(
        { ...business, category, cityCounty: 'Stockholms län' },
        { origin: ORIGIN, url: '/businesses/cafe' },
      )
      expect(node['@type']).toBe(expectedType)
      expect(node.address).toEqual({
        '@type': 'PostalAddress',
        addressLocality: 'استکهلم',
        addressRegion: 'Stockholms län',
        addressCountry: 'SE',
      })
    }
  })
})

describe('productOfferNode', () => {
  const baseClassified: Classified = {
    id: 10,
    slug: 'sofa',
    title: 'مبل دست‌دوم',
    description: 'مبل تمیز',
    category: 'market',
    publishedAt: '2026-11-10T00:00:00.000Z',
    image: { url: '/media/sofa.jpg', width: 800, height: 600 },
  }

  it('emits Product+Offer for market items with a real numeric price', () => {
    const node = productOfferNode(
      {
        ...baseClassified,
        priceType: 'fixed',
        priceAmount: 2500,
        currency: 'SEK',
        expiresAt: '2026-12-10T00:00:00.000Z',
        cityCounty: 'Stockholms län',
      },
      { origin: ORIGIN, url: '/classifieds/sofa' },
      'استکهلم',
    )
    expect(node['@type']).toBe('Product')
    expect(node.image).toBe(`${ORIGIN}/media/sofa.jpg`)
    expect(node.offers).toMatchObject({
      '@type': 'Offer',
      url: `${ORIGIN}/classifieds/sofa`,
      price: 2500,
      priceCurrency: 'SEK',
      priceValidUntil: '2026-12-10T00:00:00.000Z',
      availability: 'https://schema.org/InStock',
    })
    expect('aggregateRating' in node).toBe(false)
  })

  it('emits price 0 for free items and UnitPriceSpecification for per_month', () => {
    const freeNode = productOfferNode(
      { ...baseClassified, priceType: 'free', priceAmount: null },
      { origin: ORIGIN, url: '/classifieds/sofa' },
    )
    expect(freeNode['@type']).toBe('Product')
    expect((freeNode.offers as Record<string, unknown>).price).toBe(0)
    expect((freeNode.offers as Record<string, unknown>).priceCurrency).toBe('SEK')

    const monthlyNode = productOfferNode(
      { ...baseClassified, category: 'housing', priceType: 'per_month', priceAmount: 12000 },
      { origin: ORIGIN, url: '/classifieds/apt' },
    )
    expect(monthlyNode['@type']).toBe('Offer')
    expect(monthlyNode.priceSpecification).toEqual({
      '@type': 'UnitPriceSpecification',
      price: 12000,
      priceCurrency: 'SEK',
      unitCode: 'MON',
    })
  })

  it('emits Service+Offer for services and Offer without fabricated prices when missing', () => {
    const service = productOfferNode(
      { ...baseClassified, category: 'services', priceType: 'negotiable', priceAmount: null },
      { origin: ORIGIN, url: '/classifieds/svc' },
      'مالمو',
    )
    expect(service['@type']).toBe('Service')
    expect('price' in (service.offers as Record<string, unknown>)).toBe(false)
    expect('priceCurrency' in (service.offers as Record<string, unknown>)).toBe(false)

    const plainOffer = productOfferNode(
      { ...baseClassified, category: 'market', priceType: undefined, priceAmount: undefined },
      { origin: ORIGIN, url: '/classifieds/sofa' },
    )
    expect(plainOffer['@type']).toBe('Offer')
    expect('price' in plainOffer).toBe(false)
  })
})

describe('absoluteUrl', () => {
  it('normalizes external http(s) URLs without double-prefixing origin', () => {
    expect(absoluteUrl(ORIGIN, 'https://cdn.example.se/img.jpg')).toBe('https://cdn.example.se/img.jpg')
    expect(absoluteUrl(ORIGIN, 'HTTP://EXAMPLE.SE/a?b=1')).toBe('http://example.se/a?b=1')
    expect(absoluteUrl(ORIGIN, 'https://bad url[')).toBe('https://bad url[')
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

    expect(node['@type']).toEqual(['Organization', 'NewsMediaOrganization'])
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
