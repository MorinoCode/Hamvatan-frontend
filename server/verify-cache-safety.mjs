#!/usr/bin/env node
/**
 * اثبات ایمنی کش مشترک با یک origin جعلی (stub) که عمداً هدرهای خطرناک می‌دهد.
 *
 * بک‌اند واقعی این پروژه درست رفتار می‌کند (`no-store`/`private`)، بنابراین
 * تست قبلی مسیر «پاسخ شخصی با هدر عمومی» را پوشش نمی‌دهد. این اسکریپت یک
 * stub بالا می‌آورد که پاسخ شخصی را با `Cache-Control: public, max-age=60`
 * می‌فرستد (با Vary: Cookie، Set-Cookie یا private) و ثابت می‌کند سرور
 * production هرگز آن را در کش مشترک نمی‌گذارد و به کاربر دیگر نمی‌دهد.
 *
 *   node server/verify-cache-safety.mjs
 */
import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(here, '..')

const STUB_PORT = Number(process.env.STUB_PORT ?? 5199)
const ORIGIN_PORT = Number(process.env.ORIGIN_PORT ?? 5184)
const ORIGIN = `http://127.0.0.1:${ORIGIN_PORT}`
const STUB = `http://127.0.0.1:${STUB_PORT}`

const failures = []
function check(label, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(url, attempts = 60) {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(500) })
      if (response.status < 500) return true
    } catch {
      /* هنوز بالا نیامده */
    }
    await sleep(100)
  }
  return false
}

// ---------------------------------------------------------------------------
// origin جعلی: هر مسیر یک نوع پاسخ خطرناک می‌دهد و تعداد بازدید را می‌شمارد
// ---------------------------------------------------------------------------

const hits = new Map()

function record(name) {
  hits.set(name, (hits.get(name) ?? 0) + 1)
}

const stub = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', STUB)
  if (url.pathname === '/hits') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(Object.fromEntries(hits)))
    return
  }

  record(url.pathname)
  const user = req.headers.cookie ? `cookie-user:${String(req.headers.cookie).slice(-4)}` : 'anonymous'

  switch (url.pathname) {
    case '/api/public':
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' })
      res.end(JSON.stringify({ kind: 'public', value: 'same-for-everyone' }))
      return
    case '/api/vary-cookie':
      // خطرناک: کش عمومی + Vary: Cookie بدون private/no-store
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60',
        Vary: 'Cookie',
      })
      res.end(JSON.stringify({ kind: 'vary-cookie', user }))
      return
    case '/api/set-cookie':
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60',
        'Set-Cookie': 'sid=private-value; Path=/; HttpOnly',
      })
      res.end(JSON.stringify({ kind: 'set-cookie', user }))
      return
    case '/api/private':
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=60' })
      res.end(JSON.stringify({ kind: 'private', user }))
      return
    case '/api/no-store':
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ kind: 'no-store', user }))
      return
    case '/api/echo':
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ kind: 'echo', method: req.method, user }))
      return
    default:
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'not found' }))
  }
})

const children = []
function stopChildren() {
  for (const child of children) {
    try {
      child.kill()
    } catch {
      /* ignore */
    }
  }
}

async function stubHits(name) {
  await sleep(150)
  const response = await fetch(`${STUB}/hits`)
  const data = await response.json()
  return data[name] ?? 0
}

async function get(pathname, headers = {}) {
  const response = await fetch(`${ORIGIN}${pathname}`, { headers, signal: AbortSignal.timeout(10_000) })
  const text = await response.text()
  return { status: response.status, headers: response.headers, text }
}

async function main() {
  console.log(`stub: ${STUB}\norigin: ${ORIGIN}\n`)
  await new Promise((resolve) => stub.listen(STUB_PORT, '127.0.0.1', resolve))

  const originProcess = spawn(process.execPath, ['server/origin.mjs'], {
    cwd: frontendDir,
    env: { ...process.env, PORT: String(ORIGIN_PORT), HOST: '127.0.0.1', API_ORIGIN: STUB },
    stdio: 'ignore',
  })
  children.push(originProcess)
  const ready = await waitFor(`${ORIGIN}/api/public`)
  if (!ready) {
    console.error('✗ origin آزمون بالا نیامد')
    process.exit(1)
  }

  // ۱) پاسخ عمومی واقعاً کش می‌شود -----------------------------------------
  const publicA = await get('/api/public', { 'user-agent': 'anon-A' })
  const publicB = await get('/api/public', { 'user-agent': 'anon-B' })
  const publicHits = await stubHits('/api/public')
  check('public: هر دو 200', publicA.status === 200 && publicB.status === 200)
  check('public: دوم از کش', publicB.headers.get('x-origin-cache') === 'hit')
  check('public: فقط یک رفتن به upstream', publicHits === 1, `hits=${publicHits}`)

  // ۲) Vary: Cookie با هدر عمومی نباید کش شود (خطر لوکیداده) -----------------
  const varyA = await get('/api/vary-cookie', { cookie: 'sid=user-A' })
  const varyB = await get('/api/vary-cookie', { cookie: 'sid=user-B' })
  const varyHits = await stubHits('/api/vary-cookie')
  check('vary-cookie: پاسخ‌ها شخصی و متفاوت‌اند', varyA.text !== varyB.text)
  check('vary-cookie: هیچ‌کدام از کش', [varyA, varyB].every((r) => r.headers.get('x-origin-cache') === 'bypass'))
  check('vary-cookie: دو رفتن به upstream (کش نشد)', varyHits === 2, `hits=${varyHits}`)

  // ۳) Set-Cookie + هدر عمومی -------------------------------------------------
  const cookieA = await get('/api/set-cookie', { 'user-agent': 'anon-C' })
  const cookieB = await get('/api/set-cookie', { 'user-agent': 'anon-D' })
  const cookieHits = await stubHits('/api/set-cookie')
  check('set-cookie: هر دو 200', cookieA.status === 200 && cookieB.status === 200)
  check('set-cookie: کوکی به کلاینت می‌رسد', Boolean(cookieA.headers.get('set-cookie')))
  check('set-cookie: کش نشد', cookieHits === 2, `hits=${cookieHits}`)

  // ۴) Cache-Control: private ------------------------------------------------
  const privateA = await get('/api/private')
  const privateB = await get('/api/private')
  const privateHits = await stubHits('/api/private')
  check('private: هر دو 200', privateA.status === 200 && privateB.status === 200)
  check('private: کش نشد', privateHits === 2, `hits=${privateHits}`)

  // ۵) Cache-Control: no-store ----------------------------------------------
  const noStoreA = await get('/api/no-store')
  const noStoreB = await get('/api/no-store')
  const noStoreHits = await stubHits('/api/no-store')
  check('no-store: هر دو 200', noStoreA.status === 200 && noStoreB.status === 200)
  check(
    'no-store: no-store به کلاینت حفظ شد',
    [noStoreA, noStoreB].every((r) => (r.headers.get('cache-control') ?? '').includes('no-store')),
  )
  check('no-store: کش نشد', noStoreHits === 2, `hits=${noStoreHits}`)

  // ۶) درخواست هویت‌دار از کش عمومی هم سرو نمی‌شود --------------------------
  const beforePublicIdentity = await stubHits('/api/public')
  const identityA = await get('/api/public', { cookie: 'sid=user-A' })
  const identityB = await get('/api/public', { cookie: 'sid=user-B' })
  const afterPublicIdentity = await stubHits('/api/public')
  check(
    'identity: درخواست کوکی‌دار از کش سرو نشد',
    [identityA, identityB].every((r) => r.headers.get('x-origin-cache') === 'bypass'),
  )
  check(
    'identity: دو رفتن واقعی جدید',
    afterPublicIdentity - beforePublicIdentity === 2,
    `hits=${afterPublicIdentity - beforePublicIdentity}`,
  )

  // ۷) POST هرگز کش/تکرار نمی‌شود ------------------------------------------
  const beforeEcho = await stubHits('/api/echo')
  const postA = await fetch(`${ORIGIN}/api/echo`, { method: 'POST', body: '{"a":1}' })
  const postB = await fetch(`${ORIGIN}/api/echo`, { method: 'POST', body: '{"a":1}' })
  const afterEcho = await stubHits('/api/echo')
  check('POST: هر دو 200', postA.status === 200 && postB.status === 200)
  check('POST: دو رفتن واقعی', afterEcho - beforeEcho === 2, `hits=${afterEcho - beforeEcho}`)

  console.log('')
  if (failures.length) {
    console.error(`✗ ${failures.length} بررسی رد شد:`)
    for (const failure of failures) console.error(`  - ${failure}`)
    process.exitCode = 1
  } else {
    console.log('✓ ایمنی کش مشترک با اندازه‌گیری stub تأیید شد.')
  }
}

try {
  await main()
} finally {
  stopChildren()
  stub.close()
}
