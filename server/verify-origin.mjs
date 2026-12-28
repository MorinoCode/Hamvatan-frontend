#!/usr/bin/env node
/**
 * سنجش واقعی سرور production (بدون وابستگی بیرونی).
 *
 * فرض: بک‌اند روی API_ORIGIN و سرور production روی ORIGIN در حال اجرا هستند و
 * لاگ JSON بک‌اند در BACKEND_LOG نوشته می‌شود (همان `dev-backend.log`).
 * برای شمارش «چند بار واقعاً به بک‌اند رفتیم» از همان لاگ استفاده می‌شود؛
 * هدر X-Origin-Cache فقط برای نمایش است، نه شاهد.
 *
 *   node server/verify-origin.mjs
 *   ORIGIN=http://127.0.0.1:5182 BACKEND_LOG=../dev-backend.log node server/verify-origin.mjs
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(here, '..')
const ORIGIN = (process.env.ORIGIN ?? 'http://127.0.0.1:5182').replace(/\/+$/, '')
const BACKEND_LOG = path.resolve(
  frontendDir,
  process.env.BACKEND_LOG ?? path.join('..', 'dev-backend.log'),
)

const run = `verify-${Date.now()}`
const failures = []

function check(label, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function request(pathAndQuery, options = {}) {
  const response = await fetch(`${ORIGIN}${pathAndQuery}`, {
    ...options,
    headers: { accept: 'application/json', ...options.headers },
    signal: AbortSignal.timeout(15_000),
  })
  const text = await response.text()
  return { status: response.status, headers: response.headers, text }
}

/** گره‌های JSON-LD صفحه؛ JSON نامعتبر یعنی تزریق خراب/ناامن است. */
function jsonLdNodes(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1]),
  )
}

/** اولین <loc> یک فایل نقشهٔ سایت؛ اسلاگ صفحه از خود سایت می‌آید، نه هاردکد. */
function firstLoc(xml) {
  return [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])[0] ?? null
}

function jsonLdNode(nodes, type) {
  return (
    nodes.find((node) =>
      Array.isArray(node['@type']) ? node['@type'].includes(type) : node['@type'] === type,
    ) ?? null
  )
}

/** متن واقعی و پرشده؛ داربست/تهی/placeholder قبول نیست. */
function filledText(value) {
  if (typeof value !== 'string') return false
  const text = value.trim()
  return text.length > 0 && !['—', '-', 'undefined', 'null', 'N/A', '…'].includes(text)
}

/** هیچ مقدار undefined/null/placeholder در JSON-LD نشت نکند. */
function hasPlaceholders(nodes) {
  const json = JSON.stringify(nodes)
  return ['"undefined"', '"null"', '"N/A"', '"—"'].some((token) => json.includes(token))
}

/** حداقل‌های Google برای BreadcrumbList: position + name + item مطلق. */
function breadcrumbChecks(prefix, nodes, origin) {
  const crumbs = jsonLdNode(nodes, 'BreadcrumbList')
  const items = Array.isArray(crumbs?.itemListElement) ? crumbs.itemListElement : []
  check(`${prefix}: BreadcrumbList با حداقل دو سطح`, items.length >= 2, `items=${items.length}`)
  check(
    `${prefix}: هر آیتم position/name/item معتبر`,
    items.every(
      (item, index) =>
        item?.position === index + 1 &&
        filledText(item?.name) &&
        typeof item?.item === 'string' &&
        item.item.startsWith(`${origin}/`),
    ),
  )
}

/** متن H1 صفحه برای تطبیق داده ساختاریافته با محتوای قابل مشاهده. */
function firstH1(html, className) {
  const match = new RegExp(`class="${className}"[^>]*>([^<]+)`).exec(html)
  return match ? match[1].trim() : null
}

/** تعداد خطوط لاگ بک‌اند که همین مسیر/کوئری را دارند (شمارش رفتن واقعی به origin). */
async function backendHits(marker) {
  const log = await readFile(BACKEND_LOG, 'utf8')
  return log.split('\n').filter((line) => line.includes(marker)).length
}

async function hitsDelta(marker, before) {
  await sleep(300) // pino لاگ را async می‌نویسد
  return (await backendHits(marker)) - before
}

/**
 * پیش‌شرط شمارش: فایل لاگ بک‌اند باید همین حالا نوشته شود. اگر بک‌اند با
 * `LOG_FILE` اجرا نشده باشد این فایل اصلاً ساخته نمی‌شود و همهٔ بررسی‌های
 * «چند رفتن واقعی» با hits=0 رد می‌شوند؛ آن‌وقت پیام گمراه‌کننده است.
 * پس اول با یک درخواست یکتا مطمئن می‌شویم شمارنده منبع واقعی دارد.
 */
async function ensureBackendLog() {
  const marker = `probe=log-${run}`
  await request(`/api/health?${marker}`).catch(() => {})
  await sleep(400)

  let log = ''
  try {
    log = await readFile(BACKEND_LOG, 'utf8')
  } catch (error) {
    failures.push('backend log خوانده نشد')
    console.error(`✗ backend log: ${BACKEND_LOG} خوانده نشد (${error.code ?? error.message})`)
    console.error('  بک‌اند را با LOG_FILE اجرا کنید، مثلاً در backend/.env: LOG_FILE=../dev-backend.log')
    return false
  }

  if (!log.includes(marker)) {
    failures.push('backend log نوشته نمی‌شود')
    console.error(`✗ backend log: ${BACKEND_LOG} در حال نوشتن نیست (آخرین خط: ${log.trim().split('\n').at(-1) ?? '—'})`)
    console.error('  بک‌اند را با LOG_FILE اجرا کنید، مثلاً در backend/.env: LOG_FILE=../dev-backend.log')
    return false
  }

  console.log('✓ backend log: در حال نوشتن است (شمارش hits منبع واقعی دارد)')
  return true
}

async function main() {
  console.log(`origin: ${ORIGIN}\nbackend log: ${BACKEND_LOG}\nrun: ${run}\n`)

  if (!(await ensureBackendLog())) {
    console.log('')
    console.error(`✗ ${failures.length} بررسی رد شد:`)
    for (const failure of failures) console.error(`  - ${failure}`)
    process.exit(1)
  }

  // ۱) HTML واقعی و متای مخصوص مسیر -----------------------------------------
  const home = await request('/', { headers: { accept: 'text/html' } })
  check('home: 200', home.status === 200)
  check('home: عنوان سئو', /<title>اخبار سوئد به فارسی[^<]*\| Hamvatan\.se<\/title>/.test(home.text))
  check('home: وضعیت React Query همراه HTML', home.text.includes('<script id="__RQ_STATE__"'))
  check(
    'home: ریشه خالی نیست',
    home.text.includes('<div id="root">') && !home.text.includes('<div id="root"></div>'),
  )
  check('home: meta description', /<meta name="description" content="[^"]+"/.test(home.text))
  check('home: canonical', /rel="canonical" href="http:\/\/127\.0\.0\.1:\d+\/"/.test(home.text))
  check('home: og:type=website', home.text.includes('property="og:type" content="website"'))
  check('home: کارت محتوای واقعی (job-card)', home.text.includes('job-card'))
  check('home: هیچ داده شخصی در HTML نیست', !home.text.includes('morteza') && !home.text.includes('tillsamans_session'))

  // اسلاگ صفحه‌ها از نقشهٔ سایت خود سایت می‌آید؛ هیچ رکورد/اسلاگ نمونهٔ
  // هاردکدشده‌ای در این بررسی نمی‌ماند. JOB_SLUG/NEWS_SLUG فقط override اختیاری‌اند.
  const jobsSitemap = await request('/sitemaps/jobs.xml')
  const newsSitemap = await request('/sitemaps/news.xml')
  const jobLoc = process.env.JOB_SLUG
    ? `${ORIGIN}/jobs/${process.env.JOB_SLUG}`
    : firstLoc(jobsSitemap.text)
  const job = jobLoc
    ? await request(new URL(jobLoc).pathname, { headers: { accept: 'text/html' } })
    : null
  check('job detail: صفحهٔ واقعی از نقشهٔ سایت', Boolean(job) && job.status === 200, jobLoc ?? 'بدون آگهی')
  check(
    'job detail: عنوان و کارفرما در <title>',
    /<title>[^<|]+ — [^<|]+ \| Hamvatan\.se<\/title>/.test(job?.text ?? ''),
  )
  check('job detail: og:type=article', (job?.text ?? '').includes('property="og:type" content="article"'))
  check('job detail: H1 از سرور', /class="article-header__title"[^>]*>[^<]+/.test(job?.text ?? ''))

  const newsLoc = process.env.NEWS_SLUG
    ? `${ORIGIN}/news/${process.env.NEWS_SLUG}`
    : firstLoc(newsSitemap.text)
  const news = newsLoc
    ? await request(new URL(newsLoc).pathname, { headers: { accept: 'text/html' } })
    : null
  check('news detail: صفحهٔ واقعی از نقشهٔ سایت', Boolean(news) && news.status === 200, newsLoc ?? 'بدون خبر')
  if (news) {
    check('news detail: عنوان خبر در <title>', news.text.includes('| Hamvatan.se</title>') && !news.text.includes('<title>خبر |'))
    check('news detail: og:type=article', news.text.includes('property="og:type" content="article"'))
    check('news detail: عنوان خبر در H1', /class="article-header__title"[^>]*>[^<]+/.test(news.text))
  }

  // ۱.۵) robots.txt و نقشهٔ سایت --------------------------------------------
  const robots = await request('/robots.txt', { headers: { accept: 'text/plain' } })
  check('robots.txt: 200', robots.status === 200)
  check('robots.txt: از نوع متن', (robots.headers.get('content-type') ?? '').startsWith('text/plain'))
  check('robots.txt: Sitemap مطلق', robots.text.includes(`Sitemap: ${ORIGIN}/sitemap.xml`))
  check(
    'robots.txt: مسیرهای خصوصی بسته و رسانه‌های عمومی باز',
    robots.text.includes('Disallow: /api/') && robots.text.includes('Allow: /api/media/news/'),
  )

  const sitemapIndex = await request('/sitemap.xml')
  check('sitemap.xml: 200', sitemapIndex.status === 200)
  check(
    'sitemap.xml: XML (نه HTML صفحه)',
    (sitemapIndex.headers.get('content-type') ?? '').includes('xml') &&
      !sitemapIndex.text.includes('<div id="root">'),
  )
  const sitemapFiles = ['pages', 'news', 'jobs', 'classifieds', 'businesses']
  check(
    'sitemap.xml: ایندکس هر پنج فایل',
    sitemapFiles.every((file) => sitemapIndex.text.includes(`${ORIGIN}/sitemaps/${file}.xml`)),
  )
  check(
    'sitemap.xml: قابل کش لبه',
    /max-age=600/.test(sitemapIndex.headers.get('cache-control') ?? ''),
  )

  const sitemapPages = await request('/sitemaps/pages.xml')
  check(
    'sitemap pages: urlset صفحه‌های عمومی',
    sitemapPages.status === 200 &&
      sitemapPages.text.includes('<urlset') &&
      sitemapPages.text.includes(`<loc>${ORIGIN}/businesses</loc>`),
  )
  check(
    'sitemap pages: صفحهٔ خصوصی ندارد',
    !sitemapPages.text.includes(`${ORIGIN}/login`) && !sitemapPages.text.includes(`${ORIGIN}/post-ad`),
  )

  // `lastmod` صفحه‌های فهرست باید از تازه‌ترین آیتم همان بخش بیاید؛ بخش خالی
  // بدون تاریخ می‌ماند و تاریخ ساختگی هرگز درج نمی‌شود.
  const pageLastmods = new Map(
    [
      ...sitemapPages.text.matchAll(
        /<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/g,
      ),
    ].map((match) => [match[1], match[2] ?? null]),
  )
  for (const listPath of ['/news', '/jobs', '/classifieds', '/businesses']) {
    const lastmod = pageLastmods.get(`${ORIGIN}${listPath}`)
    check(
      `sitemap pages: lastmod واقعی برای ${listPath}`,
      /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(lastmod ?? ''),
      `lastmod=${lastmod}`,
    )
  }
  check(
    'sitemap pages: /advertise و صفحهٔ خانه بدون lastmod ساختگی',
    pageLastmods.get(`${ORIGIN}/advertise`) === null && pageLastmods.get(`${ORIGIN}/`) === null,
  )

  const sitemapBusinesses = await request('/sitemaps/businesses.xml')
  const businessLocs = [...sitemapBusinesses.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  check('sitemap businesses: 200 + urlset', sitemapBusinesses.status === 200 && sitemapBusinesses.text.includes('<urlset'))
  check(
    'sitemap businesses: نشانی‌های واقعی دایرکتوری',
    businessLocs.length > 0 && businessLocs.every((loc) => loc.startsWith(`${ORIGIN}/businesses/`)),
    `locs=${businessLocs.length}`,
  )
  check(
    'sitemap businesses: lastmod استاندارد',
    /<lastmod>\d{4}-\d{2}-\d{2}T[\d:.]+Z<\/lastmod>/.test(sitemapBusinesses.text),
  )
  // علامت ? در اعلان XML هست؛ باید خود نشانی‌ها بدون کوئری باشند.
  check(
    'sitemap businesses: بدون URL صفحه‌بندی/جست‌وجو',
    businessLocs.every((loc) => !loc.includes('?') && !loc.includes('cursor=')),
  )

  const sitemapMissing = await request('/sitemaps/unknown.xml')
  check(
    'sitemap ناشناخته: 404 تمیز (نه HTML صفحه)',
    sitemapMissing.status === 404 && !sitemapMissing.text.includes('<div id="root">'),
  )
  const sitemapHead = await request('/sitemap.xml', { method: 'HEAD' })
  check('sitemap.xml: HEAD بدون بدنه', sitemapHead.status === 200 && sitemapHead.text === '')

  // ۱.۶) داده ساختاریافته: حداقل‌های Google برای هر نوع -----------------------
  const isoDate = (value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value ?? '')

  const jobNodes = jsonLdNodes(job.text)
  const jobPosting = jsonLdNode(jobNodes, 'JobPosting')
  check('JobPosting: حاضر در HTML واقعی', Boolean(jobPosting))
  check('JobPosting: title', filledText(jobPosting?.title))
  check('JobPosting: description', filledText(jobPosting?.description))
  check('JobPosting: datePosted ISO', isoDate(jobPosting?.datePosted))
  check('JobPosting: hiringOrganization.name', filledText(jobPosting?.hiringOrganization?.name))
  check(
    'JobPosting: jobLocation با کشور یا TELECOMMUTE',
    jobPosting?.jobLocationType === 'TELECOMMUTE' ||
      jobPosting?.jobLocation?.address?.addressCountry === 'SE',
  )
  check('JobPosting: url برابر canonical صفحه', jobPosting?.url === jobLoc)
  check(
    'JobPosting: validThrough معتبر وقتی ثبت شده',
    !jobPosting?.validThrough || isoDate(jobPosting.validThrough),
  )
  check(
    'JobPosting: baseSalary ساخت‌یافته وقتی حقوق ثبت شده',
    !jobPosting?.baseSalary ||
      (jobPosting.baseSalary['@type'] === 'MonetaryAmount' &&
        filledText(jobPosting.baseSalary.currency) &&
        jobPosting.baseSalary.value?.['@type'] === 'QuantitativeValue' &&
        filledText(jobPosting.baseSalary.value?.unitText)),
  )
  check('JobPosting: بدون placeholder', !hasPlaceholders(jobNodes))
  check(
    'JobPosting: title با H1 قابل مشاهده یکی است',
    jobPosting?.title === firstH1(job.text, 'article-header__title'),
  )
  breadcrumbChecks('job detail', jobNodes, ORIGIN)

  if (news) {
    const newsNodes = jsonLdNodes(news.text)
    const article = jsonLdNode(newsNodes, 'NewsArticle')
    const resolveRef = (ref) =>
      ref?.['@id'] && !ref.name ? newsNodes.find((node) => node['@id'] === ref['@id']) ?? ref : ref
    const author = resolveRef(article?.author)
    const publisher = resolveRef(article?.publisher)
    check('NewsArticle: حاضر در HTML واقعی', Boolean(article))
    check('NewsArticle: headline', filledText(article?.headline))
    check('NewsArticle: datePublished ISO', isoDate(article?.datePublished))
    check('NewsArticle: author.name', filledText(author?.name))
    check('NewsArticle: publisher.name', filledText(publisher?.name))
    check(
      'NewsArticle: publisher.logo تصویر واقعی',
      /^https?:\/\/.+\.(png|jpe?g|webp|gif)$/.test(publisher?.logo?.url ?? ''),
    )
    check('NewsArticle: url برابر canonical صفحه', article?.url === newsLoc)
    check(
      'NewsArticle: image فقط نشانی مطلق یا حذف‌شده',
      !article?.image || /^https?:\/\//.test(article.image),
    )
    check('NewsArticle: بدون placeholder', !hasPlaceholders(newsNodes))
    check(
      'NewsArticle: headline با H1 قابل مشاهده یکی است',
      article?.headline === firstH1(news.text, 'article-header__title'),
    )
    breadcrumbChecks('news detail', newsNodes, ORIGIN)

    const logoUrl = publisher?.logo?.url
    const logo = logoUrl ? await request(new URL(logoUrl).pathname) : null
    check(
      'NewsArticle: publisher.logo واقعاً سرو می‌شود',
      Boolean(logo) && logo.status === 200 && (logo.headers.get('content-type') ?? '').startsWith('image/'),
    )
  }

  const LOCAL_BUSINESS_TYPES = new Set([
    'LocalBusiness',
    'Restaurant',
    'BeautySalon',
    'AccountingService',
    'MedicalClinic',
    'Store',
    'EducationalOrganization',
  ])
  const businessPage = businessLocs.length
    ? await request(new URL(businessLocs[0]).pathname, { headers: { accept: 'text/html' } })
    : null
  const businessNodes = businessPage ? jsonLdNodes(businessPage.text) : []
  const localBusiness =
    businessNodes.find((node) => {
      const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']]
      return types.some((type) => LOCAL_BUSINESS_TYPES.has(type))
    }) ?? null
  check('LocalBusiness: حاضر در HTML واقعی', Boolean(localBusiness))
  check('LocalBusiness: name', filledText(localBusiness?.name))
  check('LocalBusiness: addressLocality', filledText(localBusiness?.address?.addressLocality))
  check('LocalBusiness: addressCountry=SE', localBusiness?.address?.addressCountry === 'SE')
  check('LocalBusiness: url برابر canonical صفحه', localBusiness?.url === businessLocs[0])
  check('LocalBusiness: @id برابر canonical صفحه', localBusiness?.['@id'] === businessLocs[0])
  check('LocalBusiness: بدون placeholder', !hasPlaceholders(businessNodes))
  breadcrumbChecks('business detail', businessNodes, ORIGIN)

  // ۲) اعتبارسنجی شرطی (ETag / 304) برای فهرست عمومی (max-age=0, must-revalidate)
  const sharedPath = `/api/news?limit=5&probe=shared-${run}`
  const clientA = await request(sharedPath, { headers: { 'user-agent': 'verify-client-A' } })
  const etag = clientA.headers.get('etag')
  const clientB = await request(sharedPath, {
    headers: {
      'user-agent': 'verify-client-B/1.0',
      'accept-language': 'sv-SE',
      ...(etag ? { 'if-none-match': etag } : {}),
    },
  })
  check('shared: پاسخ اول 200 با ETag معتبر', clientA.status === 200 && Boolean(etag), `etag=${etag ?? '—'}`)
  check('shared: پاسخ دوم با If-None-Match برابر 304 بدون بدنه', clientB.status === 304 && clientB.text === '')
  check(
    'shared: سیاست must-revalidate حفظ شده',
    /must-revalidate/.test(clientA.headers.get('cache-control') ?? ''),
  )

  // ۳) پاسخ شخصی/کوکی‌دار هرگز کش نمی‌شود -----------------------------------
  const mePath = `/api/auth/me?probe=me-${run}`
  const beforeMe = await backendHits(mePath)
  const meA = await request(mePath, { headers: { 'user-agent': 'verify-user-A' } })
  const meB = await request(mePath, { headers: { 'user-agent': 'verify-user-B' } })
  const meC = await request(mePath, {
    headers: { cookie: 'tillsamans_session=forged; tillsamans_csrf=forged' },
  })
  const meHits = await hitsDelta(mePath, beforeMe)
  check('auth/me: هر سه پاسخ 200', meA.status === 200 && meB.status === 200 && meC.status === 200)
  check('auth/me: هیچ‌کدام از کش سرو نشدند', [meA, meB, meC].every((r) => r.headers.get('x-origin-cache') === 'bypass'))
  check('auth/me: سه رفتن واقعی به بک‌اند', meHits === 3, `hits=${meHits}`)
  check('auth/me: کاربر جعلی، داده کاربر دیگر نمی‌گیرد', meC.text.includes('"user":null') && meC.text === meA.text)
  check('auth/me: Set-Cookie به کلاینت می‌رسد', Boolean(meA.headers.get('set-cookie')))

  const adminPath = `/api/admin/stats?probe=admin-${run}`
  const beforeAdmin = await backendHits(adminPath)
  const adminA = await request(adminPath)
  const adminB = await request(adminPath, { headers: { cookie: 'tillsamans_session=forged' } })
  const adminHits = await hitsDelta(adminPath, beforeAdmin)
  check('admin: هر دو 401 (بدون نشست)', adminA.status === 401 && adminB.status === 401)
  check('admin: پاسخ در کش نمی‌نشیند', [adminA, adminB].every((r) => r.headers.get('x-origin-cache') === 'bypass'))
  check('admin: دو رفتن واقعی به بک‌اند', adminHits === 2, `hits=${adminHits}`)

  // ۴) نوشتن‌ها کش/تکرار نمی‌شوند -------------------------------------------
  const postBody = JSON.stringify({ message: 'سلام، این یک آزمون کش است' })
  const beforePost = await backendHits('/api/chat')
  const post1 = await request('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: postBody,
  })
  const post2 = await request('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: postBody,
  })
  const postHits = await hitsDelta('/api/chat', beforePost)
  check('POST: هر دو پاسخ 200', post1.status === 200 && post2.status === 200)
  check('POST: هیچ‌کدام از کش', post1.headers.get('x-origin-cache') === 'bypass' && post2.headers.get('x-origin-cache') === 'bypass')
  check('POST: دو رفتن واقعی (بدون ادغام)', postHits === 2, `hits=${postHits}`)
  check('POST: هدر no-store حفظ شد', (post1.headers.get('cache-control') ?? '').includes('no-store'))

  // ۵) موج هم‌زمان روی key سرد = یک رفتن به origin ---------------------------
  const coldPath = `/api/classifieds?limit=3&probe=cold-${run}`
  const beforeCold = await backendHits(coldPath)
  const burst = await Promise.all(
    Array.from({ length: 50 }, (_, index) =>
      request(coldPath, { headers: { 'user-agent': `cold-${index}`, 'x-probe-index': String(index) } }),
    ),
  )
  const coldHits = await hitsDelta(coldPath, beforeCold)
  check('cold burst: هر ۵۰ پاسخ 200', burst.every((r) => r.status === 200))
  check('cold burst: همه بدنه یکسان', new Set(burst.map((r) => r.text)).size === 1)
  check('cold burst: فقط یک رفتن به بک‌اند', coldHits === 1, `hits=${coldHits}`)

  // ۵) HTML با هدرهای متفاوت: نه ۵۰۰، نه محتوای اشتباه -----------------------
  const variants = await Promise.all([
    request('/', { headers: { accept: 'text/html' } }),
    request('/', {
      headers: {
        accept: 'text/html',
        authorization: 'Bearer not-a-real-token',
        cookie: 'tillsamans_session=forged; tillsamans_csrf=forged',
      },
    }),
    request('/', { headers: { accept: 'text/html', 'accept-language': 'sv-SE,sv;q=0.9' } }),
  ])
  check('html variants: هیچ ۵۰۰ای نیست', variants.every((r) => r.status === 200))
  const titles = new Set(variants.map((r) => (r.text.match(/<title>[^<]*<\/title>/) ?? [''])[0]))
  check('html variants: عنوان یکسان برای همه', titles.size === 1, `titles=${titles.size}`)
  check(
    'html variants: بدنه یکسان (کش HTML کاربرمحور نیست)',
    new Set(variants.map((r) => r.text)).size === 1,
  )

  // ۶) بیلد کلاینت سالم است ---------------------------------------------------
  const indexHtml = await readFile(path.join(frontendDir, 'dist', 'index.html'), 'utf8')
  check('dist/index.html: ریشه و اسکریپت ماژول', indexHtml.includes('<div id="root"></div>') && /<script type="module"[^>]+src="\/assets\/index-/.test(indexHtml))
  check('dist/index.html: جایگاه SSR حفظ شده', indexHtml.includes('<!--ssr-head-->'))
  check(
    'dist/index.html: فونت خودی preload شده و منبع فونت خارجی ندارد',
    indexHtml.includes('rel="preload"') &&
      indexHtml.includes('/fonts/vazirmatn-arabic-var.woff2') &&
      !/fonts\.(googleapis|gstatic)\.com/.test(indexHtml),
  )

  console.log('')
  if (failures.length) {
    console.error(`✗ ${failures.length} بررسی رد شد:`)
    for (const failure of failures) console.error(`  - ${failure}`)
    process.exit(1)
  }
  console.log('✓ همه بررسی‌ها با اندازه‌گیری واقعی پاس شدند.')
}

await main()
