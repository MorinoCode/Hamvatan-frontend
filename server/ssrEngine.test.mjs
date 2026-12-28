import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createSsrEngine } from './ssrEngine.mjs'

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

test('createSsrEngine sets strict Cache-Control on 200/404/410/500 and private routes', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'hv-ssr-'))
  try {
    await writeFile(
      path.join(dir, 'index.html'),
      '<!doctype html><html lang="fa" dir="rtl"><head><title>Default</title><meta name="description" content="d" /><!--ssr-head--></head><body><div id="root"></div></body></html>',
    )
    const entryPath = path.join(dir, 'entry-server.mjs')
    await writeFile(
      entryPath,
      `export async function render(url) {
        if (url === '/boom') return { html: '<p>err</p>', state: '{}', status: 500, locale: 'fa', meta: { title: 'خطا', description: 'خطا', type: 'website' }, jsonLd: [] }
        if (url === '/gone') return { html: '<p>gone</p>', state: '{}', status: 410, locale: 'fa', meta: { title: 'منقضی', description: 'منقضی', type: 'website' }, jsonLd: [] }
        if (url === '/old') return { html: '', state: '{}', status: 200, redirect: '/new', redirectStatus: 301, locale: 'fa', meta: { title: 'r', description: 'r', type: 'website' }, jsonLd: [] }
        if (url === '/account') return { html: '<p>acct</p>', state: '{}', status: 200, locale: 'fa', meta: { title: 'حساب', description: 'حساب', type: 'website' }, jsonLd: [] }
        if (url === '/alerts/tok123') return { html: '', state: '{}', status: 200, redirect: '/login', redirectStatus: 302, locale: 'fa', meta: { title: 'a', description: 'a', type: 'website' }, jsonLd: [] }
        return { html: '<main>ok</main>', state: '{"a":1}', status: 200, locale: 'fa', meta: { title: 'خانه', description: 'توضیح', type: 'website' }, jsonLd: [] }
      }`,
    )

    const engine = createSsrEngine({
      distDir: dir,
      ssrEntryPath: entryPath,
      apiOrigin: 'http://127.0.0.1:3000',
      siteOrigin: 'https://hamvatan.se',
      htmlFreshMs: 30_000,
      htmlStaleMs: 300_000,
      htmlCacheMaxEntries: 100,
      maxConcurrentSsr: 8,
      trustProxy: false,
    })
    await engine.init()
    assert.equal(engine.hasSsr(), true)

    const req = { method: 'GET', headers: { 'accept-encoding': 'identity' }, socket: { remoteAddress: '127.0.0.1' } }

    // 200 public -> miss then hit with s-maxage
    const r200 = mockRes()
    assert.equal(await engine.servePage(req, r200, '/', ''), 'ssr-miss')
    assert.equal(r200.status, 200)
    assert.equal(r200.headers['Cache-Control'], 'public, max-age=0, s-maxage=30, stale-while-revalidate=300')

    const r200Hit = mockRes()
    assert.equal(await engine.servePage(req, r200Hit, '/', ''), 'ssr-hit')
    assert.equal(r200Hit.status, 200)

    // 500 error -> no-store (never publicly cached)
    const r500 = mockRes()
    assert.equal(await engine.servePage(req, r500, '/boom', ''), 'ssr-bypass-500')
    assert.equal(r500.status, 500)
    assert.equal(r500.headers['Cache-Control'], 'no-store')

    // 410 gone -> must-revalidate
    const r410 = mockRes()
    assert.equal(await engine.servePage(req, r410, '/gone', ''), 'ssr-bypass-410')
    assert.equal(r410.status, 410)
    assert.equal(r410.headers['Cache-Control'], 'public, max-age=0, must-revalidate')

    // Public 301 redirect
    const r301 = mockRes()
    assert.equal(await engine.servePage(req, r301, '/old', ''), 'ssr-redirect')
    assert.equal(r301.status, 301)
    assert.equal(r301.headers.Location, 'https://hamvatan.se/new')

    // Private page -> private, no-store + Referrer-Policy: no-referrer
    const rAcct = mockRes()
    assert.equal(await engine.servePage(req, rAcct, '/account', ''), 'ssr-bypass')
    assert.equal(rAcct.headers['Cache-Control'], 'private, no-store')
    assert.equal(rAcct.headers['Referrer-Policy'], 'no-referrer')

    // Private redirect -> private, no-store + no-referrer
    const rPrivRedir = mockRes()
    assert.equal(await engine.servePage(req, rPrivRedir, '/alerts/tok123', ''), 'ssr-redirect')
    assert.equal(rPrivRedir.headers['Cache-Control'], 'private, no-store')
    assert.equal(rPrivRedir.headers['Referrer-Policy'], 'no-referrer')

    // SPA shell fallback on private path -> private, no-store + no-referrer
    const rSpaPriv = mockRes()
    engine.serveSpaShell(req, rSpaPriv, '/post-ad/status/job/secret')
    assert.equal(rSpaPriv.headers['Cache-Control'], 'private, no-store')
    assert.equal(rSpaPriv.headers['Referrer-Policy'], 'no-referrer')

    // Trailing slash redirect -> 301 (public vs private token path)
    const rSlash = mockRes()
    assert.equal(engine.redirectTrailingSlash(req, rSlash, '/news/', '?q=test'), true)
    assert.equal(rSlash.status, 301)
    assert.equal(rSlash.headers.Location, 'https://hamvatan.se/news?q=test')
    assert.equal(rSlash.headers['Cache-Control'], 'public, max-age=300')

    const rPrivSlash = mockRes()
    assert.equal(engine.redirectTrailingSlash(req, rPrivSlash, '/reset-password/secret-tok/', ''), true)
    assert.equal(rPrivSlash.status, 301)
    assert.equal(rPrivSlash.headers['Cache-Control'], 'private, no-store')
    assert.equal(rPrivSlash.headers['Referrer-Policy'], 'no-referrer')

    assert.equal(engine.redirectTrailingSlash(req, mockRes(), '/', ''), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
