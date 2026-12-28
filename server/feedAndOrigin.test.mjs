import assert from 'node:assert/strict'
import test from 'node:test'
import { renderAtomFeed } from './feed.mjs'
import { isLoopbackHost, normalizeSiteOrigin, originFromRequest, siteOriginFor } from './siteOrigin.mjs'

test('renderAtomFeed emits Persian entry and Swedish entry only when Swedish translation is complete', () => {
  const xml = renderAtomFeed({
    origin: 'https://hamvatan.se/',
    title: 'Hamvatan',
    subtitle: 'اخبار سوئد',
    items: [
      {
        slug: 'complete-sv',
        title: 'خبر کامل <مهم>',
        excerpt: 'خلاصه & تست',
        category: 'migration',
        publishedAt: '2026-05-01T10:00:00Z',
        titleSv: 'Komplett nyhet',
        excerptSv: 'Sammanfattning',
        bodySv: ['Brödtext'],
      },
      {
        slug: 'partial-sv',
        title: 'خبر نیمه‌ترجمه',
        excerpt: 'خلاصه',
        publishedAt: '2026-05-02T10:00:00Z',
        titleSv: 'Bara titel',
        excerptSv: 'Bara sammanfattning',
        bodySv: [],
      },
      {
        slug: 'invalid-date',
        title: 'بدون تاریخ معتبر',
        publishedAt: 'not-a-date',
      },
    ],
  })

  assert.ok(xml.includes('<id>https://hamvatan.se/news/complete-sv</id>'))
  assert.ok(xml.includes('<id>https://hamvatan.se/news/complete-sv/sv</id>'))
  assert.ok(xml.includes('خبر کامل &lt;مهم&gt;'))
  assert.ok(xml.includes('خلاصه &amp; تست'))
  assert.ok(xml.includes('<id>https://hamvatan.se/news/partial-sv</id>'))
  assert.equal(xml.includes('/news/partial-sv/sv'), false)
  assert.equal(xml.includes('invalid-date'), false)
  assert.ok(xml.includes('<updated>2026-05-02T10:00:00.000Z</updated>'))
})

test('renderAtomFeed handles empty items with provided now timestamp', () => {
  const now = new Date('2026-06-01T00:00:00Z')
  const xml = renderAtomFeed({
    origin: 'https://hamvatan.se',
    items: [],
    title: 'T',
    subtitle: 'S',
    now,
  })
  assert.ok(xml.includes('<updated>2026-06-01T00:00:00.000Z</updated>'))
  assert.equal(xml.includes('<entry'), false)
})

test('siteOrigin normalizes www/protocol and rejects hostile Host headers', () => {
  assert.equal(isLoopbackHost('127.0.0.1:5180'), true)
  assert.equal(isLoopbackHost('[::1]:8080'), true)
  assert.equal(isLoopbackHost('hamvatan.se'), false)

  assert.equal(normalizeSiteOrigin('www.hamvatan.se'), 'https://hamvatan.se')
  assert.equal(normalizeSiteOrigin('http://www.hamvatan.se:8443/'), 'https://hamvatan.se:8443')
  assert.equal(normalizeSiteOrigin('http://127.0.0.1:5180'), 'http://127.0.0.1:5180')
  assert.equal(normalizeSiteOrigin(''), '')

  assert.equal(originFromRequest({ host: 'evil.com/path' }), '')
  assert.equal(originFromRequest({ host: 'evil.com\r\nX-Foo: 1' }), '')
  assert.equal(originFromRequest({ host: 'www.hamvatan.se' }), 'https://hamvatan.se')
  assert.equal(originFromRequest({ host: 'localhost:5180' }), 'http://localhost:5180')
  assert.equal(
    siteOriginFor('', { host: 'bad host!' }, 'http://localhost:8080'),
    'http://localhost:8080',
  )
})
