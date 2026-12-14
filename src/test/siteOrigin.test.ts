import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { headTagsHtml } from '../../server/head.mjs'
import {
  canonicalHostname,
  isLoopbackHost,
  normalizeSiteOrigin,
  originFromRequest,
  siteOriginFor,
} from '../../server/siteOrigin.mjs'

/**
 * یک هاست، یک پروتکل، یک canonical.
 *
 * اگر `www.example.se` و `example.se` (و http/https) هر دو ۲۰۰ بدهند و
 * canonical هم از هدر درخواست ساخته شود، دو نسخهٔ کامل سایت از دید موتور
 * جست‌وجو داریم. ریدایرکت ۳۰۱ کار لبه (پروکسی/CDN) است؛ این تست تضمین می‌کند
 * حتی اگر لبه اشتباه تنظیم شده باشد، سیگنال‌های سئوی خودِ سایت یک نسخه باشند.
 */

const APEX = 'https://hamvatan.se'

describe('normalizeSiteOrigin', () => {
  it('اسلش انتهایی، www و پروتکل ناامن را حذف می‌کند', () => {
    expect(normalizeSiteOrigin('https://hamvatan.se/')).toBe(APEX)
    expect(normalizeSiteOrigin('https://www.hamvatan.se')).toBe(APEX)
    expect(normalizeSiteOrigin('http://hamvatan.se')).toBe(APEX)
    expect(normalizeSiteOrigin('WWW.Hamvatan.SE')).toBe(APEX)
    expect(normalizeSiteOrigin('  https://www.hamvatan.se///  ')).toBe(APEX)
  })

  it('پورت صریح را نگه می‌دارد و هاست محلی را روی http می‌گذارد', () => {
    expect(normalizeSiteOrigin('https://hamvatan.se:8443')).toBe('https://hamvatan.se:8443')
    expect(normalizeSiteOrigin('http://localhost:5180')).toBe('http://localhost:5180')
    expect(normalizeSiteOrigin('http://127.0.0.1:3000/')).toBe('http://127.0.0.1:3000')
  })

  it('مقدار خالی یا نامعتبر مبدأ نمی‌سازد', () => {
    expect(normalizeSiteOrigin('')).toBe('')
    expect(normalizeSiteOrigin(undefined)).toBe('')
    expect(normalizeSiteOrigin('   ')).toBe('')
    expect(normalizeSiteOrigin('http://')).toBe('')
  })
})

describe('originFromRequest', () => {
  it('www و http را به همان یک مبدأ می‌رساند', () => {
    const variants = [
      { host: 'hamvatan.se' },
      { host: 'www.hamvatan.se' },
      { host: 'www.hamvatan.se', 'x-forwarded-proto': 'http' },
      { host: 'hamvatan.se', 'x-forwarded-proto': 'http' },
      { host: 'hamvatan.se', 'x-forwarded-proto': 'https' },
      { host: 'internal:8080', 'x-forwarded-host': 'www.hamvatan.se' },
    ]

    for (const headers of variants) {
      expect(originFromRequest(headers), JSON.stringify(headers)).toBe(APEX)
    }
  })

  it('چند پروکسی در یک هدر: اولین مقدار معتبر است', () => {
    expect(
      originFromRequest({
        host: 'internal:8080',
        'x-forwarded-host': 'www.hamvatan.se, edge.internal',
        'x-forwarded-proto': 'http, http',
      }),
    ).toBe(APEX)
  })

  it('توسعهٔ محلی روی http می‌ماند', () => {
    expect(originFromRequest({ host: 'localhost:5180', 'x-forwarded-proto': 'http' })).toBe(
      'http://localhost:5180',
    )
    expect(originFromRequest({ host: '127.0.0.1:5180' })).toBe('http://127.0.0.1:5180')
  })

  it('بدون هدر مبدأ نمی‌سازد', () => {
    expect(originFromRequest({})).toBe('')
    expect(originFromRequest({ host: '' })).toBe('')
  })

  it('هاست مخرب یا بدشکل را رد می‌کند (تزریق به canonical/Location)', () => {
    for (const host of ['evil.com/x', 'a.com"><script>', 'a b.com', 'evil.com@x.se', ':8080', 'a.com:99999999']) {
      expect(originFromRequest({ host }), host).toBe('')
    }
    expect(originFromRequest({ host: 'internal', 'x-forwarded-host': 'a.com\\evil' })).toBe('')
    expect(originFromRequest({ host: '[::1]:5180' })).toBe('http://[::1]:5180')
  })
})

describe('siteOriginFor', () => {
  it('SITE_ORIGIN صریح همیشه برنده است', () => {
    expect(siteOriginFor(APEX, { host: 'www.example.test' })).toBe(APEX)
  })

  it('بدون SITE_ORIGIN از هدر نرمال‌شده و سپس fallback استفاده می‌کند', () => {
    expect(siteOriginFor('', { host: 'www.hamvatan.se' })).toBe(APEX)
    expect(siteOriginFor('', {}, 'http://localhost:8080')).toBe('http://localhost:8080')
  })
})

describe('canonicalHostname / isLoopbackHost', () => {
  it('www را فقط از ابتدای هاست برمی‌دارد', () => {
    expect(canonicalHostname('WWW.Example.SE')).toBe('example.se')
    expect(canonicalHostname('www2.example.se')).toBe('www2.example.se')
    expect(canonicalHostname('example.se')).toBe('example.se')
  })

  it('لوکال را از دامنهٔ واقعی جدا می‌کند', () => {
    expect(isLoopbackHost('localhost')).toBe(true)
    expect(isLoopbackHost('localhost:5180')).toBe(true)
    expect(isLoopbackHost('127.0.0.1:3000')).toBe(true)
    expect(isLoopbackHost('[::1]:8080')).toBe(true)
    expect(isLoopbackHost('hamvatan.se')).toBe(false)
  })
})

describe('اثر روی head: همان canonical برای هر هاست و پروتکل', () => {
  const head = (headers: Record<string, string>) =>
    headTagsHtml(
      {
        meta: { title: 'اخبار سوئد', description: 'خبرهای مهم سوئد', type: 'website' },
        status: 200,
        jsonLd: [],
      },
      { origin: siteOriginFor('', headers), url: '/news?category=migration' },
    )

  it('www/http هیچ canonical دومی نمی‌سازند', () => {
    const apex = head({ host: 'hamvatan.se', 'x-forwarded-proto': 'https' })
    for (const headers of [
      { host: 'www.hamvatan.se', 'x-forwarded-proto': 'https' },
      { host: 'www.hamvatan.se', 'x-forwarded-proto': 'http' },
      { host: 'hamvatan.se', 'x-forwarded-proto': 'http' },
    ]) {
      expect(head(headers), JSON.stringify(headers)).toBe(apex)
    }

    expect(apex).toContain(
      '<link rel="canonical" href="https://hamvatan.se/news?category=migration">',
    )
  })
})

describe('origin.mjs از همین ماژول استفاده می‌کند', () => {
  it('مبدأ صفحه و sitemap/robots از siteOriginFor می‌آید، نه هدر خام', () => {
    const server = readFileSync('server/origin.mjs', 'utf8')

    expect(server).toContain("import { normalizeSiteOrigin, siteOriginFor } from './siteOrigin.mjs'")
    expect(server).toContain('const SITE_ORIGIN = normalizeSiteOrigin(process.env.SITE_ORIGIN)')
    expect(server).toContain('siteOriginFor(SITE_ORIGIN, req.headers)')
    expect(server).toContain('siteOriginFor(SITE_ORIGIN, req.headers, `http://localhost:${PORT}`)')
    // هیچ‌جای دیگری نباید canonical را مستقیم از Host بسازد.
    expect(server).not.toContain("req.headers['x-forwarded-proto']")
  })
})
