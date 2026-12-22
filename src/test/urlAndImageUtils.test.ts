import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSafeUrl, safeTargetUrl } from '@/lib/url'
import { businessInitials } from '@/utils/business'
import { createResponsiveImgProps, responsiveImage } from '@/utils/responsiveImage'
import { ROUTE_PATTERNS, ROUTES } from '@/config/routes'

describe('isSafeUrl', () => {
  it.each([
    ['https://example.com/a', true],
    ['http://example.com', true],
    ['javascript:alert(1)', false],
    ['data:text/html,<b>', false],
    ['vbscript:x', false],
    ['/relative/path', false],
    ['', false],
    ['not a url', false],
  ])('%s -> %s', (url, expected) => {
    expect(isSafeUrl(url)).toBe(expected)
  })
})

describe('safeTargetUrl', () => {
  it.each([
    [undefined, undefined],
    [null, undefined],
    ['', undefined],
    ['javascript:alert(1)', undefined],
    ['https://example.com', 'https://example.com'],
  ])('%s -> %s', (url, expected) => {
    expect(safeTargetUrl(url)).toBe(expected)
  })
})

describe('businessInitials', () => {
  it.each([
    ['Acme Corp', 'AC'],
    ['acme', 'A'],
    ['  hello   big world  ', 'HB'],
    ['پارس کالا', 'پک'],
    ['', ''],
  ])('%j -> %j', (name, expected) => {
    expect(businessInitials(name)).toBe(expected)
  })
})

describe('responsiveImage', () => {
  it('returns bare src with empty srcSet/sizes for relative URLs', () => {
    expect(responsiveImage('/img/a.jpg', 'alt')).toEqual({
      src: '/img/a.jpg',
      srcSet: '',
      sizes: '',
      alt: 'alt',
    })
  })

  it('builds a default srcSet with ? separator for external URLs', () => {
    const r = responsiveImage('https://cdn.test/a.jpg', 'x')
    expect(r.src).toBe('https://cdn.test/a.jpg')
    expect(r.sizes).toBe('(max-width: 768px) 100vw, 50vw')
    expect(r.srcSet).toBe(
      [320, 640, 960, 1280, 1600]
        .map((w) => `https://cdn.test/a.jpg?width=${w}&quality=80 ${w}w`)
        .join(', '),
    )
  })

  it('uses & when the URL already has a query, and honours custom widths/sizes', () => {
    const r = responsiveImage('http://cdn.test/a.jpg?v=1', 'x', { widths: [100, 200], sizes: '50vw' })
    expect(r.srcSet).toBe(
      'http://cdn.test/a.jpg?v=1&width=100&quality=80 100w, http://cdn.test/a.jpg?v=1&width=200&quality=80 200w',
    )
    expect(r.sizes).toBe('50vw')
  })
})

describe('createResponsiveImgProps', () => {
  it('adds lazy/async loading and dimensions', () => {
    expect(createResponsiveImgProps('/a.jpg', 'alt', { width: 10, height: 20 })).toEqual({
      src: '/a.jpg',
      srcSet: '',
      sizes: '',
      alt: 'alt',
      loading: 'lazy',
      decoding: 'async',
      width: 10,
      height: 20,
    })
  })

  it('works without options', () => {
    const p = createResponsiveImgProps('https://cdn.test/a.jpg', 'alt')
    expect(p.srcSet).toContain('width=320&quality=80 320w')
    expect(p.width).toBeUndefined()
    expect(p.height).toBeUndefined()
  })
})

describe('ROUTES', () => {
  it('static routes mirror the patterns', () => {
    expect(ROUTES.home).toBe('/')
    expect(ROUTES.postAd).toBe(ROUTE_PATTERNS.postAd)
    expect(ROUTES.advertise).toBe('/advertise')
    expect(ROUTES.login).toBe('/login')
    expect(ROUTES.signup).toBe('/signup')
    expect(ROUTES.forgotPassword).toBe('/forgot-password')
    expect(ROUTES.account).toBe('/account')
  })

  it('news builders with and without category', () => {
    expect(ROUTES.news()).toBe('/news')
    expect(ROUTES.news('a b')).toBe('/news/category/a%20b')
    expect(ROUTES.newsDetail('x y')).toBe('/news/x%20y')
    expect(ROUTES.newsDetail()).toBe('/news/')
    expect(ROUTES.newsDetailSv('s')).toBe('/news/s/sv')
    expect(ROUTES.newsDetailSv()).toBe('/news//sv')
  })

  it('list routes use ?category= only when a category is given', () => {
    expect(ROUTES.jobs()).toBe('/jobs')
    expect(ROUTES.jobs('it')).toBe('/jobs?category=it')
    expect(ROUTES.classifieds()).toBe('/classifieds')
    expect(ROUTES.classifieds('cars')).toBe('/classifieds?category=cars')
    expect(ROUTES.businesses()).toBe('/businesses')
    expect(ROUTES.businesses('food')).toBe('/businesses?category=food')
  })

  it('detail and city builders encode segments and default to empty', () => {
    expect(ROUTES.jobCity('stock holm', 'it')).toBe('/jobs/stock%20holm/it')
    expect(ROUTES.jobCity()).toBe('/jobs//')
    expect(ROUTES.jobDetail('a/b')).toBe('/jobs/a%2Fb')
    expect(ROUTES.jobDetail()).toBe('/jobs/')
    expect(ROUTES.classifiedDetail('s')).toBe('/classifieds/s')
    expect(ROUTES.classifiedDetail()).toBe('/classifieds/')
    expect(ROUTES.businessCity('c', 'd')).toBe('/businesses/c/d')
    expect(ROUTES.businessCity()).toBe('/businesses//')
    expect(ROUTES.businessDetail('s')).toBe('/businesses/s')
    expect(ROUTES.businessDetail()).toBe('/businesses/')
  })

  it('token routes encode the token and default to empty', () => {
    expect(ROUTES.listingStatus('job', 't/1')).toBe('/post-ad/status/job/t%2F1')
    expect(ROUTES.listingStatus('job')).toBe('/post-ad/status/job/')
    expect(ROUTES.alertManage('t')).toBe('/alerts/t')
    expect(ROUTES.alertManage()).toBe('/alerts/')
    expect(ROUTES.advertiseStatus('t')).toBe('/advertise/status/t')
    expect(ROUTES.advertiseStatus()).toBe('/advertise/status/')
    expect(ROUTES.resetPassword('t')).toBe('/reset-password/t')
    expect(ROUTES.resetPassword()).toBe('/reset-password/')
    expect(ROUTES.verifyEmail('t')).toBe('/verify-email/t')
    expect(ROUTES.verifyEmail()).toBe('/verify-email/')
  })
})

describe('env', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('reads VITE_API_BASE_URL when it is a string', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.test/v1')
    vi.resetModules()
    const { env } = await import('@/config/env')
    expect(env.apiBaseUrl).toBe('https://api.test/v1')
    expect(env.appName).toBeTruthy()
    expect(typeof env.isDev).toBe('boolean')
  })

  it('falls back to /api when the variable is not set', async () => {
    vi.stubEnv('VITE_API_BASE_URL', undefined)
    vi.resetModules()
    const { env } = await import('@/config/env')
    expect(env.apiBaseUrl).toBe('/api')
  })
})
