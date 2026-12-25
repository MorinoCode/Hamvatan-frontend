import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSafeUrl, safeTargetUrl } from '@/lib/url'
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
