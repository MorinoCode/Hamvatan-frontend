import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canonicalizeSsrCacheUrl,
  createIpRateLimiter,
  isPrivateApiPath,
  isPrivateSsrPath,
  isSafeOriginFormUrl,
  normalizeSecurityPath,
  safeJsonForScript,
  shouldBypassApiCache,
} from './proxyGuard.mjs'
import { originFromRequest } from './siteOrigin.mjs'

test('isSafeOriginFormUrl rejects absolute-form, protocol-relative, backslash, and control chars', () => {
  assert.equal(isSafeOriginFormUrl('/api/news?limit=5'), true)
  assert.equal(isSafeOriginFormUrl('/news/slug'), true)
  assert.equal(isSafeOriginFormUrl(''), false)
  assert.equal(isSafeOriginFormUrl('http://evil.example/api/news'), false)
  assert.equal(isSafeOriginFormUrl('https://evil.example/api/news'), false)
  assert.equal(isSafeOriginFormUrl('//evil.example/api/news'), false)
  assert.equal(isSafeOriginFormUrl('/api\\news'), false)
  assert.equal(isSafeOriginFormUrl('/api/news\r\nX-Injected: 1'), false)
  assert.equal(isSafeOriginFormUrl('/api/news\0'), false)
})

test('normalizeSecurityPath + isPrivateApiPath catch encoded and double-slash bypass attempts', () => {
  assert.equal(normalizeSecurityPath('/api/%61dmin/users'), '/api/admin/users')
  assert.equal(normalizeSecurityPath('/api///alerts/token123'), '/api/alerts/token123')

  assert.equal(isPrivateApiPath('/api/admin/users'), true)
  assert.equal(isPrivateApiPath('/api/%61dmin/users'), true)
  assert.equal(isPrivateApiPath('/api//alerts/tok'), true)
  assert.equal(isPrivateApiPath('/api/jobs//status/tok'), true)
  assert.equal(isPrivateApiPath('/api/classifieds/status/tok'), true)
  assert.equal(isPrivateApiPath('/api/push/subscribe'), true)
  assert.equal(isPrivateApiPath('/api/app-config'), true)
  assert.equal(isPrivateApiPath('/api/bookmarks'), true)
  assert.equal(isPrivateApiPath('/api/health/ready'), true)
  assert.equal(isPrivateApiPath('/api/metrics'), true)
  assert.equal(isPrivateApiPath('/api/news'), false)
  assert.equal(isPrivateApiPath('/api/jobs'), false)
})

test('isPrivateSsrPath catches encoded and double-slash private SSR routes', () => {
  assert.equal(isPrivateSsrPath('/alerts/tok'), true)
  assert.equal(isPrivateSsrPath('/%61lerts/tok'), true)
  assert.equal(isPrivateSsrPath('//post-ad/status/tok'), true)
  assert.equal(isPrivateSsrPath('/reset-password?token=abc'), true)
  assert.equal(isPrivateSsrPath('/verify-email?token=abc'), true)
  assert.equal(isPrivateSsrPath('/news/hello'), false)
})

test('shouldBypassApiCache bypasses for native app headers, auth headers, and private paths', () => {
  assert.equal(shouldBypassApiCache({ headers: {} }, '/api/news'), false)
  assert.equal(shouldBypassApiCache({ headers: { 'x-app-platform': 'ios' } }, '/api/news'), true)
  assert.equal(shouldBypassApiCache({ headers: { 'x-app-version': '1.0.0' } }, '/api/news'), true)
  assert.equal(shouldBypassApiCache({ headers: { cookie: 'tillsamans_sid=abc' } }, '/api/news'), true)
  assert.equal(shouldBypassApiCache({ headers: { authorization: 'Bearer x' } }, '/api/news'), true)
  assert.equal(shouldBypassApiCache({ headers: { 'x-ingest-key': 'k' } }, '/api/news'), true)
  assert.equal(shouldBypassApiCache({ headers: {} }, '/api/%61dmin/dashboard'), true)
  assert.equal(shouldBypassApiCache({ headers: {} }, '/api/app-config'), true)
})

test('safeJsonForScript escapes HTML-breaking and JS line-separator characters', () => {
  const payload = JSON.stringify({ html: '</script><script>alert(1)&</script>\u2028\u2029' })
  const escaped = safeJsonForScript(payload)
  assert.equal(escaped.includes('<'), false)
  assert.equal(escaped.includes('>'), false)
  assert.equal(escaped.includes('&'), false)
  assert.equal(escaped.includes('\u2028'), false)
  assert.equal(escaped.includes('\u2029'), false)
  assert.deepEqual(JSON.parse(escaped), JSON.parse(payload))
})

test('originFromRequest ignores X-Forwarded-Host and X-Forwarded-Proto when trustForwarded is false', () => {
  const headers = {
    host: 'hamvatan.se',
    'x-forwarded-host': 'evil.example',
    'x-forwarded-proto': 'http',
  }
  assert.equal(originFromRequest(headers, { trustForwarded: false }), 'https://hamvatan.se')
  assert.equal(originFromRequest(headers, { trustForwarded: true }), 'https://evil.example')
})

test('canonicalizeSsrCacheUrl strips cache-busting query params and normalizes allowed params', () => {
  assert.equal(canonicalizeSsrCacheUrl('/', '?cb=12345&utm_source=bot&fbclid=xyz'), '/')
  assert.equal(
    canonicalizeSsrCacheUrl('/jobs', '?city=stockholm&utm_medium=cpc&category=it'),
    '/jobs?category=it&city=stockholm',
  )
  assert.equal(
    canonicalizeSsrCacheUrl('/jobs', '?category=it&city=stockholm'),
    canonicalizeSsrCacheUrl('/jobs', '?city=stockholm&category=it&rand=999'),
  )
  assert.equal(
    canonicalizeSsrCacheUrl('/jobs', '?remote=1&employmentType=full-time&utm_source=x'),
    '/jobs?employmentType=full-time&remote=1',
  )
  assert.equal(
    canonicalizeSsrCacheUrl('/classifieds', '?sort=price_asc&priceType=fixed&_cb=123'),
    '/classifieds?priceType=fixed&sort=price_asc',
  )
})

test('createIpRateLimiter enforces per-IP limits, resets after window, and bounds memory', () => {
  const check = createIpRateLimiter({ max: 2, windowMs: 1000, maxKeys: 5 })
  assert.equal(check('198.51.100.1', 1000).allowed, true)
  assert.equal(check('198.51.100.1', 1100).allowed, true)
  const blocked = check('198.51.100.1', 1200)
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.retryAfterSec >= 1)
  // After window expires, allowed again
  assert.equal(check('198.51.100.1', 2500).allowed, true)
  // Flood with many distinct IPs does not grow unboundedly or throw
  for (let i = 0; i < 20; i += 1) {
    assert.equal(check(`198.51.100.${i}`, 3000).allowed, true)
  }
})
