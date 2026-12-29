import assert from 'node:assert/strict'
import http from 'node:http'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { PayloadTooLargeError, createApiProxy, parseCacheControl } from './apiProxy.mjs'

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

test('parseCacheControl handles s-maxage, max-age, swr, no-cache, no-store, private, immutable', () => {
  assert.deepEqual(parseCacheControl('public, max-age=60, s-maxage=120, stale-while-revalidate=300'), {
    maxAge: 120,
    staleWhileRevalidate: 300,
    noStore: false,
    isPrivate: false,
  })
  assert.equal(parseCacheControl('private, max-age=60').isPrivate, true)
  assert.equal(parseCacheControl('no-store').noStore, true)
  assert.equal(parseCacheControl('public, max-age=0, must-revalidate').maxAge, 0)
  assert.equal(parseCacheControl('no-cache').noStore, true)
  assert.equal(parseCacheControl('public, immutable').maxAge, 31_536_000)
})

test('createApiProxy preserves X-Robots-Tag, CORP, and Vary on cached API hit/miss and 304', async () => {
  let upstreamHits = 0
  const upstream = http.createServer((req, res) => {
    upstreamHits += 1
    const body = JSON.stringify({ ok: true, hit: upstreamHits })
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
      ETag: 'W/"etag-1"',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cross-Origin-Resource-Policy': 'same-site',
      Vary: 'Accept-Language',
    })
    res.end(body)
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  const { port } = upstream.address()

  try {
    const { proxyApi } = createApiProxy({
      apiOrigin: `http://127.0.0.1:${port}`,
      cacheMaxBytes: 1024 * 1024,
      trustProxy: false,
      trustProxyHops: 1,
    })

    const parsed = new URL('/api/news', 'http://localhost')

    // First call: miss -> caches entry with X-Robots-Tag & Vary
    const res1 = mockRes()
    await proxyApi(
      { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } },
      res1,
      undefined,
      parsed,
    )
    assert.equal(res1.status, 200)
    assert.equal(res1.headers['X-Origin-Cache'], 'miss')
    assert.equal(res1.headers['X-Robots-Tag'], 'noindex, nofollow')
    assert.equal(res1.headers['Cross-Origin-Resource-Policy'], 'same-site')
    assert.equal(res1.headers.Vary, 'Accept-Language, Accept-Encoding')

    // Second call: hit -> preserves X-Robots-Tag & Vary
    const res2 = mockRes()
    await proxyApi(
      { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } },
      res2,
      undefined,
      parsed,
    )
    assert.equal(res2.status, 200)
    assert.equal(res2.headers['X-Origin-Cache'], 'hit')
    assert.equal(res2.headers['X-Robots-Tag'], 'noindex, nofollow')
    assert.equal(res2.headers.Vary, 'Accept-Language, Accept-Encoding')
    assert.equal(upstreamHits, 1)

    // Third call: conditional hit -> 304 preserves X-Robots-Tag & Vary
    const res3 = mockRes()
    await proxyApi(
      {
        method: 'GET',
        headers: { 'accept-encoding': 'identity', 'if-none-match': 'W/"etag-1"' },
        socket: { remoteAddress: '127.0.0.1' },
      },
      res3,
      undefined,
      parsed,
    )
    assert.equal(res3.status, 304)
    assert.equal(res3.headers['X-Robots-Tag'], 'noindex, nofollow')
    assert.equal(res3.headers.Vary, 'Accept-Language, Accept-Encoding')
  } finally {
    await new Promise((resolve) => upstream.close(resolve))
  }
})

test('singleFlight does not leak 304 when one concurrent client sends If-None-Match and another does not', async () => {
  const upstream = http.createServer((req, res) => {
    setTimeout(() => {
      if (req.headers['if-none-match'] === '"v1"') {
        res.writeHead(304, { ETag: '"v1"', 'Cache-Control': 'public, max-age=60' }).end()
        return
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
        ETag: '"v1"',
        'X-Robots-Tag': 'noindex, nofollow',
      })
      res.end(JSON.stringify({ items: ['fresh'] }))
    }, 30)
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  const { port } = upstream.address()

  try {
    const { proxyApi } = createApiProxy({
      apiOrigin: `http://127.0.0.1:${port}`,
      cacheMaxBytes: 1024 * 1024,
      trustProxy: false,
      trustProxyHops: 1,
    })

    const parsed = new URL('/api/jobs', 'http://localhost')
    const resWithEtag = mockRes()
    const resPlain = mockRes()

    await Promise.all([
      proxyApi(
        {
          method: 'GET',
          headers: { 'if-none-match': '"v1"', 'accept-encoding': 'identity' },
          socket: { remoteAddress: '127.0.0.1' },
        },
        resWithEtag,
        undefined,
        parsed,
      ),
      proxyApi(
        {
          method: 'GET',
          headers: { 'accept-encoding': 'identity' },
          socket: { remoteAddress: '127.0.0.1' },
        },
        resPlain,
        undefined,
        parsed,
      ),
    ])

    assert.equal(resWithEtag.status, 304)
    assert.equal(resPlain.status, 200)
    assert.deepEqual(JSON.parse(resPlain.body.toString('utf8')), { items: ['fresh'] })
  } finally {
    await new Promise((resolve) => upstream.close(resolve))
  }
})

test('readBody rejects payloads exceeding maxBodyBytes with PayloadTooLargeError', async () => {
  const { readBody } = createApiProxy({
    apiOrigin: 'http://127.0.0.1:1',
    cacheMaxBytes: 1024,
    trustProxy: false,
    trustProxyHops: 1,
    maxBodyBytes: 8,
  })
  const req = new EventEmitter()
  req.destroy = () => {}

  const promise = readBody(req)
  req.emit('data', Buffer.from('123456789'))
  await assert.rejects(promise, (err) => err instanceof PayloadTooLargeError && err.statusCode === 413)
})

test('createApiProxy bypasses shared cache on Vary: Accept / Origin and keeps robots/CORP on plain 304', async () => {
  let hits = 0
  const upstream = http.createServer((req, res) => {
    hits += 1
    if (req.headers['if-none-match'] === '"v-plain"') {
      res.writeHead(304, {
        ETag: '"v-plain"',
        'Cache-Control': 'no-cache',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cross-Origin-Resource-Policy': 'same-site',
        Vary: 'Accept',
      })
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
      Vary: 'Accept, Origin',
    })
    res.end(JSON.stringify({ hit: hits }))
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  const { port } = upstream.address()

  try {
    const { proxyApi } = createApiProxy({
      apiOrigin: `http://127.0.0.1:${port}`,
      cacheMaxBytes: 1024 * 1024,
      trustProxy: false,
      trustProxyHops: 1,
    })

    const parsed = new URL('/api/news', 'http://localhost')
    const r1 = mockRes()
    await proxyApi(
      { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } },
      r1,
      undefined,
      parsed,
    )
    const r2 = mockRes()
    await proxyApi(
      { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } },
      r2,
      undefined,
      parsed,
    )
    assert.equal(r1.headers['X-Origin-Cache'], 'bypass')
    assert.equal(r2.headers['X-Origin-Cache'], 'bypass')
    assert.equal(hits, 2)

    const r304 = mockRes()
    await proxyApi(
      {
        method: 'GET',
        headers: { 'accept-encoding': 'identity', 'if-none-match': '"v-plain"', cookie: 'sid=1' },
        socket: { remoteAddress: '127.0.0.1' },
      },
      r304,
      undefined,
      parsed,
    )
    assert.equal(r304.status, 304)
    assert.equal(r304.headers['X-Robots-Tag'], 'noindex, nofollow')
    assert.equal(r304.headers['Cross-Origin-Resource-Policy'], 'same-site')
    assert.ok(String(r304.headers['Content-Security-Policy'] ?? '').includes("default-src 'self'"))
  } finally {
    await new Promise((resolve) => upstream.close(resolve))
  }
})

test('apiProxy: کش از LRU واقعی پیروی می‌کند و کلید داغ را هنگام پرشدن سقف نگه می‌دارد', async () => {
  const payload = JSON.stringify({ data: 'x'.repeat(180) })
  const upstream = http.createServer((_req, res) => {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=60',
    })
    res.end(payload)
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  const { port } = upstream.address()

  try {
    const { proxyApi } = createApiProxy({
      apiOrigin: `http://127.0.0.1:${port}`,
      // ظرفیت دقیقاً برای ۲ ورودی، نه ۳ ورودی
      cacheMaxBytes: Buffer.byteLength(payload) * 2 + 10,
      trustProxy: false,
      trustProxyHops: 1,
    })

    const hit = async (path) => {
      const res = mockRes()
      await proxyApi(
        { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } },
        res,
        undefined,
        new URL(path, 'http://localhost'),
      )
      return res
    }

    assert.equal((await hit('/api/news?p=hot')).headers['X-Origin-Cache'], 'miss')
    assert.equal((await hit('/api/news?p=cold')).headers['X-Origin-Cache'], 'miss')
    // لمس کلید داغ تا به انتهای LRU منتقل شود
    assert.equal((await hit('/api/news?p=hot')).headers['X-Origin-Cache'], 'hit')
    // ورود کلید سوم باید کلید سرد را بیرون بیندازد، نه کلید داغ را
    assert.equal((await hit('/api/news?p=new')).headers['X-Origin-Cache'], 'miss')
    assert.equal((await hit('/api/news?p=hot')).headers['X-Origin-Cache'], 'hit')
    assert.equal((await hit('/api/news?p=cold')).headers['X-Origin-Cache'], 'miss')
  } finally {
    await new Promise((resolve) => upstream.close(resolve))
  }
})
