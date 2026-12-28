import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import {
  mergeHeadersCaseInsensitive,
  mergeVaryHeader,
  parseByteRange,
  redactLogUrl,
  sendBuffer,
  wantsHtml,
} from './httpUtil.mjs'
import { headTagsHtml } from './head.mjs'
import { normalizeSiteOrigin } from './siteOrigin.mjs'

function mockRes() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
      return this
    },
    end(payload) {
      this.body = payload ?? null
    },
  }
}

test('sendBuffer computes UTF-8 byte Content-Length for multibyte Persian strings', () => {
  const html = '<!doctype html><html><body><h1>اخبار سوئد به فارسی</h1></body></html>'
  const res = mockRes()
  sendBuffer(
    { method: 'GET', headers: { 'accept-encoding': 'identity' } },
    res,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html, compress: true },
  )
  assert.equal(res.status, 200)
  assert.equal(Number(res.headers['Content-Length']), Buffer.byteLength(html, 'utf8'))
  assert.ok(Buffer.byteLength(html, 'utf8') > html.length)
  assert.equal(res.body.toString('utf8'), html)
})

test('sendBuffer compresses lowercase content-type headers and merges Vary without duplicates', () => {
  const payload = Buffer.from(JSON.stringify({ items: Array(80).fill('اخبار سوئد') }), 'utf8')
  const res = mockRes()
  sendBuffer(
    { method: 'GET', headers: { 'accept-encoding': 'gzip' } },
    res,
    {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        vary: 'Origin, Authorization',
        'x-frame-options': 'DENY',
      },
      body: payload,
      compress: true,
    },
  )
  assert.equal(res.headers['Content-Encoding'], 'gzip')
  assert.equal(res.headers.Vary, 'Origin, Authorization, Accept-Encoding')
  assert.equal('vary' in res.headers, false)
  assert.equal(res.headers['x-frame-options'], 'DENY')
  assert.equal('X-Frame-Options' in res.headers, false)
  assert.equal(gunzipSync(res.body).toString('utf8'), payload.toString('utf8'))
})

test('mergeVaryHeader and mergeHeadersCaseInsensitive deduplicate case-insensitively', () => {
  assert.equal(mergeVaryHeader('origin, accept-encoding', 'Accept-Encoding'), 'origin, accept-encoding')
  assert.equal(mergeVaryHeader('', 'Accept-Encoding'), 'Accept-Encoding')
  const merged = mergeHeadersCaseInsensitive(
    { 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin' },
    { 'x-frame-options': 'DENY' },
  )
  assert.deepEqual(merged, { 'Referrer-Policy': 'strict-origin', 'x-frame-options': 'DENY' })
})

test('parseByteRange, redactLogUrl, and wantsHtml handle edge cases safely', () => {
  assert.deepEqual(parseByteRange('bytes=0-9', 100), { start: 0, end: 9 })
  assert.deepEqual(parseByteRange('bytes=-10', 100), { start: 90, end: 99 })
  assert.equal(parseByteRange('bytes=200-300', 100), null)
  assert.equal(parseByteRange('bytes=0-5, 10-15', 100), 'ignore')

  assert.equal(
    redactLogUrl('/post-ad/status/job/secret-123?token=abc&foo=1'),
    '/post-ad/status/job/[redacted]?token=[redacted]&foo=1',
  )
  assert.equal(redactLogUrl('/verify-email/secret-tok-99'), '/verify-email/[redacted]')
  assert.equal(redactLogUrl('/reset-password/secret-tok-88'), '/reset-password/[redacted]')
  assert.equal(redactLogUrl('/api/jobs/status/secret-tok-77'), '/api/jobs/status/[redacted]')
  assert.equal(redactLogUrl('/api/classifieds/status/secret-tok-66'), '/api/classifieds/status/[redacted]')
  assert.equal(redactLogUrl('/api/ad-requests/status/secret-tok-55'), '/api/ad-requests/status/[redacted]')
  assert.equal(
    redactLogUrl('/api/news?api_key=abc&signature=xyz&q=sweden'),
    '/api/news?api_key=[redacted]&signature=[redacted]&q=sweden',
  )
  assert.equal(wantsHtml({ headers: { accept: 'application/json' } }), false)
  assert.equal(wantsHtml({ headers: { accept: 'text/html,application/json;q=0.9' } }), true)
})

test('normalizeSiteOrigin rejects non-http/https schemes', () => {
  assert.equal(normalizeSiteOrigin('ftp://example.se'), '')
  assert.equal(normalizeSiteOrigin('javascript://alert(1)'), '')
  assert.equal(normalizeSiteOrigin('ws://example.se'), '')
  assert.equal(normalizeSiteOrigin('http://www.hamvatan.se/'), 'https://hamvatan.se')
  assert.equal(normalizeSiteOrigin('http://localhost:5180/'), 'http://localhost:5180')
})

test('headTagsHtml enforces noindex, nofollow and drops canonical on encoded/double-slash private paths', () => {
  for (const url of ['/%61lerts/secret-token', '//post-ad/status/job/secret-token', '/reset-password/tok']) {
    const html = headTagsHtml(
      {
        meta: { title: 'خصوصی', description: 'توضیح', type: 'website' },
        status: 200,
        jsonLd: [],
      },
      { origin: 'https://hamvatan.se', url },
    )
    assert.ok(html.includes('content="noindex, nofollow"'), `missing noindex, nofollow for ${url}`)
    assert.equal(html.includes('rel="canonical"'), false, `canonical leaked for ${url}`)
    assert.equal(html.includes('property="og:url"'), false, `og:url leaked for ${url}`)
  }
})
