import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LIST_PAGE_SECTIONS,
  SITEMAP_FILES,
  STATIC_PAGES,
  escapeXml,
  normalizeLastmod,
  renderSitemapIndex,
  renderUrlset,
  robotsTxt,
  sectionEntries,
  sectionLatest,
  staticEntries,
} from './sitemap.mjs'

// سازندهٔ XML نقشهٔ سایت: escape، lastmod معتبر، نشانی مطلق و صفحه‌های مجاز.

test('escapeXml escapes every XML-sensitive character', () => {
  assert.equal(escapeXml(`a&b<c>d"e'f`), 'a&amp;b&lt;c&gt;d&quot;e&apos;f')
})

test('normalizeLastmod keeps valid dates as ISO and drops anything else', () => {
  assert.equal(normalizeLastmod('2024-05-01T10:20:30Z'), '2024-05-01T10:20:30.000Z')
  assert.equal(normalizeLastmod(null), null)
  assert.equal(normalizeLastmod(''), null)
  assert.equal(normalizeLastmod('not-a-date'), null)
})

test('staticEntries uses the public origin and only public pages', () => {
  const entries = staticEntries('https://hamvatan.se/')
  const locs = entries.map((entry) => entry.loc)

  assert.ok(locs.includes('https://hamvatan.se/'))
  assert.ok(locs.includes('https://hamvatan.se/news'))
  // آرشیو موضوعی خبر نشانی مسیرمحور دارد ولی در فایل `pages` نیست؛ از بخش
  // داده‌محور `news-categories` می‌آید (تست پایین همهٔ آرشیوها را حذف کرده است).
  assert.ok(!locs.includes('https://hamvatan.se/news/category/migration'))
  assert.ok(locs.includes('https://hamvatan.se/businesses'))
  for (const privatePath of ['/login', '/signup', '/post-ad']) {
    assert.ok(!locs.includes(`https://hamvatan.se${privatePath}`), `${privatePath} نباید در نقشه باشد`)
  }
  for (const entry of entries) assert.equal(entry.lastmod, undefined)
})

test('list pages carry the newest real lastmod and never a fabricated date', () => {
  const entries = staticEntries('https://hamvatan.se', {
    news: '2024-05-02T08:00:00Z',
    jobs: 'not-a-date',
    businesses: '2024-04-01T00:00:00Z',
  })
  const byLoc = new Map(entries.map((entry) => [entry.loc, entry]))

  assert.equal(byLoc.get('https://hamvatan.se/news').lastmod, '2024-05-02T08:00:00.000Z')
  assert.equal(byLoc.get('https://hamvatan.se/businesses').lastmod, '2024-04-01T00:00:00.000Z')
  // بخش بدون تاریخ معتبر یا بی‌داده → بدون lastmod، نه «امروز».
  assert.equal(byLoc.get('https://hamvatan.se/jobs').lastmod, undefined)
  assert.equal(byLoc.get('https://hamvatan.se/classifieds').lastmod, undefined)
  // صفحهٔ خانه و /advertise هیچ‌وقت lastmod نمی‌گیرند.
  assert.equal(byLoc.get('https://hamvatan.se/').lastmod, undefined)
  assert.equal(byLoc.get('https://hamvatan.se/advertise').lastmod, undefined)

  // در XML هم فقط همان‌جا که تاریخ واقعی هست درج می‌شود.
  const xml = renderUrlset(entries)
  assert.ok(xml.includes('<loc>https://hamvatan.se/news</loc>\n    <lastmod>2024-05-02T08:00:00.000Z</lastmod>'))
  assert.ok(!/<loc>https:\/\/hamvatan\.se\/advertise<\/loc>\n\s*<lastmod>/.test(xml))
})

test('LIST_PAGE_SECTIONS stays in sync with the pages that declare lastmodFrom', () => {
  assert.deepEqual(LIST_PAGE_SECTIONS, ['news', 'jobs', 'classifieds', 'businesses'])
  assert.deepEqual(
    STATIC_PAGES.filter((page) => page.lastmodFrom).map((page) => page.path),
    ['/news', '/jobs', '/classifieds', '/businesses'],
  )
})

test('sectionLatest picks the newest valid date and ignores the rest', () => {
  assert.equal(sectionLatest([]), null)
  assert.equal(sectionLatest(null), null)
  assert.equal(sectionLatest([{ lastmod: null }, { lastmod: 'nope' }, {}]), null)
  assert.equal(
    sectionLatest([
      { lastmod: '2024-01-01T00:00:00Z' },
      { lastmod: '2024-03-01T00:00:00Z' },
      { lastmod: '2024-02-01T00:00:00Z' },
      { lastmod: null },
    ]),
    '2024-03-01T00:00:00.000Z',
  )
})

test('sectionEntries builds canonical detail URLs and drops empty or duplicate slugs', () => {
  const entries = sectionEntries('https://hamvatan.se', 'news', [
    { slug: 'first-post', lastmod: '2024-01-01T00:00:00Z' },
    { slug: 'first-post', lastmod: '2024-01-02T00:00:00Z' },
    { slug: '   ' },
    { slug: null },
    {},
  ])

  assert.equal(entries.length, 1)
  assert.equal(entries[0].loc, 'https://hamvatan.se/news/first-post')
  assert.equal(entries[0].lastmod, '2024-01-01T00:00:00.000Z')

  assert.equal(sectionEntries('https://hamvatan.se', 'businesses', [{ slug: 'café' }])[0].loc, 'https://hamvatan.se/businesses/caf%C3%A9')
  assert.equal(sectionEntries('https://hamvatan.se', 'news', null).length, 0)
  assert.throws(() => sectionEntries('https://hamvatan.se', 'unknown', []), /ناشناخته/)
})

test('compound city/category sections keep two encoded path segments', () => {
  const entries = sectionEntries('https://hamvatan.se', 'job-cities', [
    { slug: 'stockholm/it', lastmod: '2024-01-01T00:00:00Z' },
    { slug: 'stockholm/it', lastmod: '2024-01-02T00:00:00Z' },
    { slug: 'stockholm' },
    { slug: 'stockholm//it' },
    { slug: 'malmö/restaurang' },
  ])

  assert.deepEqual(
    entries.map((entry) => entry.loc),
    [
      'https://hamvatan.se/jobs/stockholm/it',
      'https://hamvatan.se/jobs/malm%C3%B6/restaurang',
    ],
  )
  assert.equal(entries[0].lastmod, '2024-01-01T00:00:00.000Z')
  assert.equal(
    sectionEntries('https://hamvatan.se', 'business-cities', [{ slug: 'stockholm/restaurant' }])[0]
      .loc,
    'https://hamvatan.se/businesses/stockholm/restaurant',
  )
})

test('renderUrlset emits valid XML without fabricated lastmod', () => {
  const xml = renderUrlset([
    { loc: 'https://hamvatan.se/news/a&b', lastmod: '2024-01-01T00:00:00.000Z', changefreq: 'daily', priority: '0.8' },
    { loc: 'https://hamvatan.se/jobs/x' },
    { loc: '' },
  ])

  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'))
  assert.ok(xml.includes('<loc>https://hamvatan.se/news/a&amp;b</loc>'))
  assert.ok(xml.includes('<lastmod>2024-01-01T00:00:00.000Z</lastmod>'))
  assert.ok(xml.includes('<changefreq>daily</changefreq>'))
  assert.ok(xml.includes('<priority>0.8</priority>'))
  // URL بدون تاریخ نباید lastmod تزریقی بگیرد.
  const jobs = xml.slice(xml.indexOf('<loc>https://hamvatan.se/jobs/x</loc>'))
  assert.ok(!jobs.slice(0, 80).includes('<lastmod>'))
  assert.equal((xml.match(/<url>/g) ?? []).length, 2)
})

test('renderSitemapIndex lists each sitemap file, normalizes lastmod/latest and escapes locations', () => {
  const xml = renderSitemapIndex([
    { loc: 'https://hamvatan.se/sitemaps/pages.xml', lastmod: '2024-05-01T10:00:00Z' },
    { loc: 'https://hamvatan.se/sitemaps/jobs.xml', latest: '2024-05-02T12:00:00Z' },
    { loc: 'https://hamvatan.se/sitemaps/news.xml?a=1&b=2', lastmod: 'invalid' },
  ])

  assert.ok(xml.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'))
  assert.ok(xml.includes('<loc>https://hamvatan.se/sitemaps/pages.xml</loc>\n    <lastmod>2024-05-01T10:00:00.000Z</lastmod>'))
  assert.ok(xml.includes('<loc>https://hamvatan.se/sitemaps/jobs.xml</loc>\n    <lastmod>2024-05-02T12:00:00.000Z</lastmod>'))
  assert.ok(xml.includes('<loc>https://hamvatan.se/sitemaps/news.xml?a=1&amp;b=2</loc>'))
  assert.ok(!xml.includes('invalid'))
  assert.equal((xml.match(/<sitemap>/g) ?? []).length, 3)
  assert.equal((xml.match(/<lastmod>/g) ?? []).length, 2)
})

test('robotsTxt points at the absolute sitemap, allows public media, and keeps private api closed', () => {
  const text = robotsTxt('https://hamvatan.se/')

  assert.ok(text.includes('User-agent: *'))
  assert.ok(text.includes('Allow: /'))

  const disallowApiIndex = text.indexOf('Disallow: /api/')
  assert.ok(disallowApiIndex !== -1)

  for (const mediaPath of [
    '/api/media/news/',
    '/api/media/businesses/',
    '/api/media/classifieds/',
    '/api/media/ads/',
  ]) {
    const allowRule = `Allow: ${mediaPath}`
    const allowIndex = text.indexOf(allowRule)
    assert.ok(allowIndex !== -1, `expected ${allowRule} in robots.txt`)
    assert.ok(allowIndex < disallowApiIndex, `expected ${allowRule} before Disallow: /api/`)
  }

  assert.ok(!text.includes('/post-ad'))
  assert.ok(!text.includes('/advertise/status/'))
  assert.ok(!text.includes('/alerts/'))
  assert.ok(text.includes('Sitemap: https://hamvatan.se/sitemap.xml'))
  assert.equal((text.match(/Sitemap:/g) ?? []).length, 1)
})

test('news cover images go into the image sitemap extension, only for news', () => {
  const entries = sectionEntries('https://hamvatan.se', 'news', [
    {
      slug: 'with-image',
      lastmod: '2024-05-01T00:00:00.000Z',
      swedish: true,
      image: '/api/media/news/a.png',
    },
    { slug: 'absolute-image', image: 'https://cdn.example.test/b.jpg' },
    { slug: 'no-image', lastmod: null, image: '' },
  ])

  const xml = renderUrlset(entries)
  assert.ok(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'))
  assert.ok(xml.includes('<image:loc>https://hamvatan.se/api/media/news/a.png</image:loc>'))
  assert.ok(xml.includes('<image:loc>https://cdn.example.test/b.jpg</image:loc>'))

  // کاور در هر دو نسخهٔ زبانی خبر تکرار می‌شود تا هر دو نشانی عکس داشته باشند.
  const swedish = entries.find((entry) => entry.loc.endsWith('/with-image/sv'))
  assert.deepEqual(swedish.images, ['https://hamvatan.se/api/media/news/a.png'])
  // خبر بدون تصویر هیچ <image:image> ندارد.
  const plain = entries.find((entry) => entry.loc.endsWith('/no-image'))
  assert.equal(plain.images, undefined)
  assert.ok(!renderUrlset([plain]).includes('xmlns:image'))

  // بخش‌های دیگر (مثل آگهی کاری) فیلد image را نادیده می‌گیرند.
  const jobs = sectionEntries('https://hamvatan.se', 'jobs', [
    { slug: 'job-1', image: '/api/media/news/a.png' },
  ])
  assert.equal(jobs[0].images, undefined)

  // آگهی‌های متفرقه و کسب‌وکارها هم تصویر/لوگو را در افزونهٔ image sitemap می‌برند.
  const classifieds = sectionEntries('https://hamvatan.se', 'classifieds', [
    { slug: 'cls-1', image: '/api/media/classifieds/item.webp' },
  ])
  assert.deepEqual(classifieds[0].images, ['https://hamvatan.se/api/media/classifieds/item.webp'])
  assert.ok(
    renderUrlset(classifieds).includes(
      '<image:loc>https://hamvatan.se/api/media/classifieds/item.webp</image:loc>',
    ),
  )

  const businesses = sectionEntries('https://hamvatan.se', 'businesses', [
    { slug: 'biz-1', image: '/api/media/businesses/logo.webp' },
  ])
  assert.deepEqual(businesses[0].images, ['https://hamvatan.se/api/media/businesses/logo.webp'])
  assert.ok(
    renderUrlset(businesses).includes(
      '<image:loc>https://hamvatan.se/api/media/businesses/logo.webp</image:loc>',
    ),
  )
})

test('news with Swedish text gets both variants with reciprocal xhtml:link alternates', () => {
  const entries = sectionEntries('https://hamvatan.se', 'news', [
    { slug: 'med-svenska', lastmod: '2024-05-01T00:00:00.000Z', swedish: true },
    { slug: 'bara-farsi', lastmod: '2024-05-02T00:00:00.000Z', swedish: false },
  ])

  assert.deepEqual(
    entries.map((entry) => entry.loc),
    [
      'https://hamvatan.se/news/med-svenska',
      'https://hamvatan.se/news/med-svenska/sv',
      'https://hamvatan.se/news/bara-farsi',
    ],
  )

  const xml = renderUrlset(entries)
  assert.ok(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'))
  assert.ok(
    xml.includes(
      '<xhtml:link rel="alternate" hreflang="fa" href="https://hamvatan.se/news/med-svenska"/>',
    ),
  )
  assert.ok(
    xml.includes(
      '<xhtml:link rel="alternate" hreflang="sv" href="https://hamvatan.se/news/med-svenska/sv"/>',
    ),
  )
  assert.ok(
    xml.includes(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://hamvatan.se/news/med-svenska"/>',
    ),
  )
  // خبر بدون ترجمه فقط یک نشانی دارد و تگ زبانی برایش ساخته نمی‌شود.
  const persianOnly = entries.find((entry) => entry.loc.endsWith('/bara-farsi'))
  assert.equal(persianOnly.alternates, undefined)
})

test('the index covers every sitemap file, including data-driven category archives', () => {
  assert.deepEqual(SITEMAP_FILES, [
    'pages',
    'news',
    'news-categories',
    'jobs',
    'job-categories',
    'job-cities',
    'classifieds',
    'classified-categories',
    'businesses',
    'business-categories',
    'business-cities',
  ])
})

test('job, classified and business category sections emit query-param URLs', () => {
  const cases = [
    ['job-categories', 'https://hamvatan.se/jobs?category='],
    ['classified-categories', 'https://hamvatan.se/classifieds?category='],
    ['business-categories', 'https://hamvatan.se/businesses?category='],
  ]

  for (const [kind, prefix] of cases) {
    const entries = sectionEntries('https://hamvatan.se', kind, [
      { slug: 'it', lastmod: '2024-05-01T10:00:00Z' },
      { slug: 'it' },
      { slug: 'café&bar', lastmod: null },
      { slug: '   ' },
    ])
    assert.deepEqual(
      entries.map((entry) => entry.loc),
      [`${prefix}it`, `${prefix}caf%C3%A9%26bar`],
    )
    assert.equal(entries[0].lastmod, '2024-05-01T10:00:00.000Z')
    assert.equal(entries[1].lastmod, null)
    const xml = renderUrlset(entries)
    assert.ok(xml.includes(`<loc>${escapeXml(`${prefix}caf%C3%A9%26bar`)}</loc>`))
  }
})

test('news category archives are data-driven, never hardcoded in pages', () => {
  const entries = sectionEntries('https://hamvatan.se', 'news-categories', [
    { slug: 'migration', lastmod: '2024-05-01T10:00:00Z' },
    { slug: 'catégorie', lastmod: null },
    { slug: 'migration' },
    { slug: '' },
  ])

  assert.deepEqual(
    entries.map((entry) => entry.loc),
    ['https://hamvatan.se/news/category/migration', 'https://hamvatan.se/news/category/cat%C3%A9gorie'],
  )
  assert.equal(entries[0].lastmod, '2024-05-01T10:00:00.000Z')
  assert.equal(entries[1].lastmod, null)
  // لیست ثابت نباید دوباره سر جایش برگردد؛ آرشیوها فقط از بخش داده‌محور می‌آیند.
  assert.ok(!STATIC_PAGES.some((page) => page.path.startsWith('/news/category/')))

  // نام نمایشی برای صفحهٔ آرشیو است، نه محتوای نقشه؛ XML فقط loc/lastmod دارد.
  const xml = renderUrlset(
    sectionEntries('https://hamvatan.se', 'news-categories', [
      { slug: 'migration', name: 'مهاجرت و اقامت', lastmod: '2024-05-01T10:00:00Z' },
    ]),
  )
  assert.ok(xml.includes('<loc>https://hamvatan.se/news/category/migration</loc>'))
  assert.ok(!xml.includes('مهاجرت'))
})
