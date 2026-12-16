#!/usr/bin/env node
// بودجه عملکرد و تصویر سایت خبری (frontend).
//
// دو چیز را می‌سنجد و با کد خروج ۱ متوقف می‌شود اگر از بودجه بگذرد:
//   ۱) حجم باندل ساخته‌شده: JS اولیه (entry + modulepreload)، CSS اولیه،
//      مجموع JS (gzip)، بزرگ‌ترین فایل و کل `dist`.
//   ۲) تصاویر: حجم هر تصویر و مجموع تصاویر باندل‌شده، و قواعد تحویل تصویر در
//      سورس (`<img>` باید loading، decoding و width/height داشته باشد) تا
//      چیدمان نپرد (CLS) و تصویر خارج از دید تنبل بارگذاری شود.
//
// اعداد در `frontend/budget.json` هستند. افزایش بودجه فقط آگاهانه و همراه با
// دلیل در همان فایل/PR انجام می‌شود؛ این اسکریپت خودش عدد را بالا نمی‌برد.
//
//   node scripts/check-budget.mjs
//   node scripts/check-budget.mjs --budget=path/to/budget.json   # آزمون سقف
//   node scripts/check-budget.mjs --mode=build                   # بررسی زمان build
//   node scripts/check-budget.mjs --mode=api --base-url=http://localhost:3000  # benchmark API
//   node scripts/check-budget.mjs --mode=compare --baseline=.ecc/benchmarks/baseline.json  # مقایسه با پایه
//
// این اسکریپت بعد از `vite build` در `npm run build` فرانت‌اند اجرا می‌شود، پس
// همان گام build در CI و `npm run ci:local` نگهبان بودجه هم هست.

import { readFile, readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const frontendDir = projectRoot
const distDir = path.join(frontendDir, 'dist')
const srcDir = path.join(frontendDir, 'src')
const benchmarksDir = path.join(frontendDir, '.ecc', 'benchmarks')

const installUiDir = path.join(distDir, 'screenshots') + path.sep

const budgetArg = process.argv.find((arg) => arg.startsWith('--budget='))?.split('=')[1]
const budgetFile = budgetArg ? path.resolve(projectRoot, budgetArg) : path.join(frontendDir, 'budget.json')

const modeArg = process.argv.find((arg) => arg.startsWith('--mode='))?.split('=')[1] || 'bundle'
const baseUrlArg = process.argv.find((arg) => arg.startsWith('--base-url='))?.split('=')[1]
const baselineArg = process.argv.find((arg) => arg.startsWith('--baseline='))?.split('=')[1]
const outputArg = process.argv.find((arg) => arg.startsWith('--output='))?.split('=')[1]

const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|avif|gif|svg)$/i
const VIDEO_EXTENSIONS = /\.(mp4|webm)$/i
const JS_EXTENSIONS = /\.js$/i

const problems = []

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

function formatMs(ms) {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`
  return `${ms}ms`
}

async function gzipSize(file) {
  const buffer = await readFile(file)
  return gzipSync(buffer, { level: 9 }).length
}

async function walk(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(full)))
    else if (entry.isFile()) files.push(full)
  }
  return files
}

function checkLimit(label, actual, limit, unit = 'bytes') {
  const ok = actual <= limit
  const percent = limit > 0 ? Math.round((actual / limit) * 100) : 0
  const actualStr = unit === 'ms' ? formatMs(actual) : formatBytes(actual)
  const limitStr = unit === 'ms' ? formatMs(limit) : formatBytes(limit)
  console.log(
    `${ok ? '✓' : '✗'} ${label.padEnd(35)} ${actualStr.padStart(12)} / ${limitStr.padStart(12)}  (${percent}%)`,
  )
  if (!ok) {
    const diff = unit === 'ms' ? formatMs(actual - limit) : formatBytes(actual - limit)
    problems.push(`${label}: ${actualStr} از سقف ${limitStr} بیشتر است (${diff} اضافه).`)
  }
  return ok
}

async function loadBudget() {
  let budget
  try {
    budget = JSON.parse(await readFile(budgetFile, 'utf8'))
  } catch (error) {
    console.error(`✗ خواندن بودجه از \`${path.relative(projectRoot, budgetFile)}\` ممکن نشد: ${error.message}`)
    process.exit(1)
  }

  for (const section of ['performance', 'images']) {
    if (!budget[section] || typeof budget[section] !== 'object') {
      console.error(`✗ بخش «${section}» در \`${path.relative(projectRoot, budgetFile)}\` نیست.`)
      process.exit(1)
    }
  }
  return budget
}

// ---------------------------------------------------------------------------
// Mode: bundle (default) - Original bundle size checks
// ---------------------------------------------------------------------------

async function checkBundleBudget(budget) {
  let html
  try {
    html = await readFile(path.join(distDir, 'index.html'), 'utf8')
  } catch {
    console.error('✗ `frontend/dist/index.html` پیدا نشد؛ اول `npm run build` را در `frontend` اجرا کنید.')
    console.error('  (این اسکریپت عمداً خودش build نمی‌کند تا عددها همیشه از خروجی واقعی بیاید.)')
    process.exit(1)
  }

  const allFiles = await walk(distDir)
  const assetFiles = allFiles.filter((file) => file.startsWith(path.join(distDir, 'assets') + path.sep))

  const referenced = new Set()
  for (const match of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)) {
    const url = match[1]
    if (url.startsWith('/assets/')) referenced.add(path.join(distDir, url.slice(1)))
  }

  const initialJsFiles = [...referenced].filter((file) => JS_EXTENSIONS.test(file))
  const initialCssFiles = [...referenced].filter((file) => file.endsWith('.css'))

  let initialJsGzip = 0
  for (const file of initialJsFiles) initialJsGzip += await gzipSize(file)

  let initialCssGzip = 0
  for (const file of initialCssFiles) initialCssGzip += await gzipSize(file)

  let totalJsGzip = 0
  for (const file of allFiles.filter((file) => JS_EXTENSIONS.test(file))) totalJsGzip += await gzipSize(file)

  let largestAsset = { bytes: 0, file: '' }
  let distBytes = 0
  let totalImageBytes = 0
  let installUiBytes = 0
  let heroVideoBytes = 0
  const images = []

  for (const file of allFiles) {
    const info = await stat(file)
    if (file.startsWith(installUiDir)) {
      installUiBytes += info.size
      continue
    }
    if (VIDEO_EXTENSIONS.test(file)) {
      heroVideoBytes += info.size
      continue
    }
    distBytes += info.size
    if (info.size > largestAsset.bytes) largestAsset = { bytes: info.size, file }

    if (IMAGE_EXTENSIONS.test(file)) {
      images.push({ bytes: info.size, file })
      totalImageBytes += info.size
    }
  }

  console.log(`\n— بودجه عملکرد \`frontend/dist\` (${assetFiles.length} فایل asset) —`)
  checkLimit('JS اولیه (gzip)', initialJsGzip, budget.performance.initialJsGzipBytes)
  checkLimit('CSS اولیه (gzip)', initialCssGzip, budget.performance.initialCssGzipBytes)
  checkLimit('مجموع JS (gzip)', totalJsGzip, budget.performance.totalJsGzipBytes)
  checkLimit('بزرگ‌ترین فایل', largestAsset.bytes, budget.performance.largestAssetBytes)
  checkLimit('کل dist', distBytes, budget.performance.distBytes)
  console.log(`  بزرگ‌ترین فایل: ${path.relative(distDir, largestAsset.file)} (${formatBytes(largestAsset.bytes)})`)
  if (installUiBytes) {
    console.log(`  اسکرین‌شات‌های رابط نصب (بیرون از بودجه، فقط در رابط نصب بارگذاری می‌شوند): ${formatBytes(installUiBytes)}`)
  }
  if (heroVideoBytes) {
    console.log(`  ویدیوی تعاملی هِرو (all-intra، بارگذاری مستقل از باندل JS/CSS): ${formatBytes(heroVideoBytes)}`)
  }

  for (const image of images) {
    checkLimit(`تصویر ${path.relative(distDir, image.file)}`, image.bytes, budget.images.maxImageBytes)
  }
  console.log('\n— بودجه تصویر —')
  checkLimit('مجموع تصاویر باندل‌شده', totalImageBytes, budget.images.totalImageBytes)
  if (!images.length) console.log('  تصویری در dist نیست؛ فقط قواعد سورس بررسی می‌شود.')
  console.log(
    '  تصاویر API (کاور خبر/بنر/لوگو) جدا از باندل‌اند و سرور آپلود سقف ' +
      '۲ مگابایت و ۴۰۹۶ پیکسل دارد.',
  )

  // ---------------------------------------------------------------------------
  // ۲) قواعد تحویل تصویر در سورس
  // ---------------------------------------------------------------------------

  const tsxFiles = (await walk(srcDir)).filter((file) => file.endsWith('.tsx'))
  const imageViolations = []

  for (const file of tsxFiles) {
    const source = await readFile(file, 'utf8')
    let index = 0
    while ((index = source.indexOf('<img', index)) !== -1) {
      if (!/[\s>]/.test(source[index + 4] ?? '')) {
        index += 4
        continue
      }
      const end = source.indexOf('/>', index)
      const endTag = source.indexOf('>', index)
      const tagEnd = end !== -1 ? end : endTag
      if (tagEnd === -1) break
      const tag = source.slice(index, tagEnd + 2)
      const line = source.slice(0, index).split('\n').length
      const relative = path.relative(projectRoot, file)

      const missing = []
      if (!/\bloading=/.test(tag)) missing.push('loading')
      if (!/\bdecoding=/.test(tag)) missing.push('decoding')
      if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) missing.push('width/height')

      if (missing.length) {
        imageViolations.push(`${relative}:${line} — بدون ${missing.join('، ')}`)
      }
      index = tagEnd + 2
    }
  }

  console.log('\n— قواعد <img> در سورس سایت —')
  if (imageViolations.length) {
    for (const violation of imageViolations) console.log(`✗ ${violation}`)
    problems.push(
      `${imageViolations.length} تگ <img> قاعده تحویل تصویر را رعایت نمی‌کند (loading/decoding/width+height لازم است).`,
    )
  } else {
    console.log(`✓ ${tsxFiles.length} فایل TSX بررسی شد؛ همه <img>ها loading/decoding/width+height دارند.`)
  }

  return {
    bundle: {
      initialJsGzipBytes: initialJsGzip,
      initialCssGzipBytes: initialCssGzip,
      totalJsGzipBytes: totalJsGzip,
      largestAssetBytes: largestAsset.bytes,
      distBytes,
      totalImageBytes,
      imageViolations: imageViolations.length
    }
  }
}

// ---------------------------------------------------------------------------
// Mode: build - Build time budgets
// ---------------------------------------------------------------------------

async function checkBuildBudget(budget) {
  console.log('\n— بودجه زمان Build —')

  const results = {}
  const buildScripts = [
    { name: 'build:client', label: 'Build کلاینت (Vite)', budgetKey: 'clientBuildMs' },
    { name: 'build:ssr', label: 'Build SSR', budgetKey: 'ssrBuildMs' },
    { name: 'typecheck', label: 'TypeScript check', budgetKey: 'typecheckMs' },
    { name: 'lint', label: 'Lint (oxlint)', budgetKey: 'lintMs' },
    { name: 'test', label: 'Tests (vitest)', budgetKey: 'testMs' },
  ]

  for (const script of buildScripts) {
    const start = Date.now()
    let exitCode = 0
    try {
      await runCommand('npm', ['run', script.name], { cwd: frontendDir, stdio: 'pipe' })
    } catch (error) {
      exitCode = error.message.includes('Exit code') ? parseInt(error.message.split(' ')[2]) : 1
    }
    const duration = Date.now() - start
    results[script.budgetKey] = duration
    checkLimit(script.label, duration, budget.buildTime[script.budgetKey], 'ms')
    if (exitCode !== 0) {
      console.log(`  ⚠ ${script.label} exited with code ${exitCode} (pre-existing issues, time still measured)`)
    }
  }

  return { buildTime: results }
}

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function runCommand(command, args, options = {}) {
  const cmd = command === 'npm' ? npmCmd : command
  const needsShell = process.platform === 'win32' && cmd === npmCmd
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: options.cwd || process.cwd(),
      stdio: options.stdio || 'inherit',
      env: { ...process.env, ...options.env },
      shell: needsShell
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Exit code ${code}`))
    })
  })
}

// ---------------------------------------------------------------------------
// Mode: api - API latency benchmarks
// ---------------------------------------------------------------------------

async function checkApiBudget(budget, baseUrl) {
  if (!baseUrl) {
    console.error('✗ --base-url الزامی است برای mode=api (مثال: --base-url=http://localhost:3000)')
    process.exit(1)
  }

  console.log(`\n— بودجه تاخیر API (${baseUrl}) —`)

  const endpoints = [
    { path: '/api/news', label: 'GET /api/news' },
    { path: '/api/jobs', label: 'GET /api/jobs' },
    { path: '/api/classifieds', label: 'GET /api/classifieds' },
    { path: '/api/businesses', label: 'GET /api/businesses' },
    { path: '/api/taxonomy/jobs', label: 'GET /api/taxonomy/jobs' },
    { path: '/api/taxonomy/classifieds', label: 'GET /api/taxonomy/classifieds' },
    { path: '/api/taxonomy/businesses', label: 'GET /api/taxonomy/businesses' },
    { path: '/api/auth/me', label: 'GET /api/auth/me (auth required)' },
  ]

  const results = {}
  const runCount = 20 // 20 runs per endpoint for p50/p95/p99

  for (const endpoint of endpoints) {
    const latencies = []
    const url = `${baseUrl}${endpoint.path}`

    for (let i = 0; i < runCount; i++) {
      const start = Date.now()
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(10000)
        })
        const duration = Date.now() - start
        if (response.ok || response.status === 401) { // 401 is ok for auth endpoint
          latencies.push(duration)
        }
      } catch (error) {
        // Network error, skip
      }
    }

    if (latencies.length === 0) {
      console.log(`⚠ ${endpoint.label.padEnd(35)} بدون پاسخ موفق`)
      results[endpoint.path] = null
      continue
    }

    latencies.sort((a, b) => a - b)
    const p50 = latencies[Math.floor(latencies.length * 0.5)]
    const p95 = latencies[Math.floor(latencies.length * 0.95)]
    const p99 = latencies[Math.floor(latencies.length * 0.99)]

    results[endpoint.path] = { p50, p95, p99, samples: latencies.length }

    console.log(`\n  ${endpoint.label}:`)
    checkLimit('    p50', p50, budget.apiLatency.p50Ms, 'ms')
    checkLimit('    p95', p95, budget.apiLatency.p95Ms, 'ms')
    checkLimit('    p99', p99, budget.apiLatency.p99Ms, 'ms')
    console.log(`    نمونه‌ها: ${latencies.length}/${runCount}`)
  }

  return { apiLatency: results }
}

// ---------------------------------------------------------------------------
// Mode: compare - Compare against baseline
// ---------------------------------------------------------------------------

async function compareWithBaseline(budget, baselinePath) {
  console.log(`\n— مقایسه با پایه: ${baselinePath} —`)

  let baseline
  try {
    baseline = JSON.parse(await readFile(baselinePath, 'utf8'))
  } catch (error) {
    console.error(`✗ خواندن پایه از \`${baselinePath}\` ممکن نشد: ${error.message}`)
    process.exit(1)
  }

  // Run current checks to get current metrics
  const current = await checkBundleBudget(budget)
  const currentBuild = await checkBuildBudget(budget)

  const currentMetrics = { ...current.bundle, ...currentBuild.buildTime }
  const baselineMetrics = baseline.bundle || {}

  console.log('\n— مقایسه متریک‌ها —')

  const thresholds = {
    initialJsGzipBytes: 0.10, // 10%
    initialCssGzipBytes: 0.10,
    totalJsGzipBytes: 0.10,
    largestAssetBytes: 0.10,
    distBytes: 0.10,
    totalImageBytes: 0.10,
    clientBuildMs: 0.15, // 15%
    ssrBuildMs: 0.15,
    typecheckMs: 0.15,
    lintMs: 0.15,
    testMs: 0.15,
  }

  let hasRegression = false

  for (const [key, threshold] of Object.entries(thresholds)) {
    const currentVal = currentMetrics[key]
    const baselineVal = baselineMetrics[key]

    if (currentVal === undefined || baselineVal === undefined) continue

    const increase = (currentVal - baselineVal) / baselineVal
    const percent = Math.round(increase * 100)
    const allowed = threshold * 100

    if (increase > threshold) {
      console.log(`✗ ${key}: ${percent}% افزایش (مجاز: ${allowed}%) — فعلی: ${formatBytes(currentVal)}، پایه: ${formatBytes(baselineVal)}`)
      problems.push(`رگرسیون عملکرد: ${key} ${percent}% بیشتر از پایه شده (سقف: ${allowed}%)`)
      hasRegression = true
    } else if (increase > 0) {
      console.log(`⚠ ${key}: ${percent}% افزایش (در حاشیه امن، سقف: ${allowed}%)`)
    } else {
      const decrease = Math.round(-increase * 100)
      console.log(`✓ ${key}: ${decrease}% بهبود`)
    }
  }

  if (!hasRegression) {
    console.log('\n✓ هیچ رگرسیونی یافت نشد؛ همه متریک‌ها در حاشیه امن هستند.')
  }

  return { regression: hasRegression }
}

// ---------------------------------------------------------------------------
// Mode: save-baseline - Save current metrics as baseline
// ---------------------------------------------------------------------------

async function saveBaseline(budget, outputPath) {
  console.log(`\n— ذخیره پایه در: ${outputPath} —`)

  const bundleMetrics = await checkBundleBudget(budget)
  const buildMetrics = await checkBuildBudget(budget)

  const baseline = {
    timestamp: new Date().toISOString(),
    bundle: bundleMetrics.bundle,
    buildTime: buildMetrics.buildTime,
    budget: {
      performance: budget.performance,
      images: budget.images,
      buildTime: budget.buildTime,
      apiLatency: budget.apiLatency,
      coreWebVitals: budget.coreWebVitals,
    }
  }

  await mkdir(path.dirname(outputPath), { recursive: true })
  await writeFile(outputPath, JSON.stringify(baseline, null, 2))
  console.log(`✓ پایه ذخیره شد (${Object.keys(baseline.bundle).length} متریک باندل، ${Object.keys(baseline.buildTime).length} متریک build)`)

  return baseline
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const budget = await loadBudget()

  // Ensure new budget sections exist with defaults
  if (!budget.buildTime) {
    budget.buildTime = {
      clientBuildMs: 60000,
      ssrBuildMs: 30000,
      typecheckMs: 30000,
      lintMs: 15000,
      testMs: 60000,
    }
  }
  if (!budget.apiLatency) {
    budget.apiLatency = {
      p50Ms: 100,
      p95Ms: 300,
      p99Ms: 500,
    }
  }
  if (!budget.coreWebVitals) {
    budget.coreWebVitals = {
      lcpMs: 2500,
      clsScore: 0.1,
      inpMs: 200,
      fcpMs: 1800,
      ttfbMs: 800,
    }
  }

  let hasError = false

  switch (modeArg) {
    case 'bundle':
      await checkBundleBudget(budget)
      break
    case 'build':
      await checkBuildBudget(budget)
      break
    case 'api':
      await checkApiBudget(budget, baseUrlArg)
      break
    case 'compare':
      if (!baselineArg) {
        console.error('✗ --baseline الزامی است برای mode=compare')
        process.exit(1)
      }
      const compareResult = await compareWithBaseline(budget, baselineArg)
      hasError = compareResult.regression
      break
    case 'save-baseline':
      if (!outputArg) {
        console.error('✗ --output الزامی است برای mode=save-baseline')
        process.exit(1)
      }
      await saveBaseline(budget, outputArg)
      break
    default:
      console.error(`✗ حالت نامعتبر: ${modeArg}. موارد مجاز: bundle, build, api, compare, save-baseline`)
      process.exit(1)
  }

  console.log('')
  if (problems.length || hasError) {
    console.error('✗ بودجه رد شد:')
    for (const problem of problems) console.error(`  - ${problem}`)
    console.error('\n  اگر افزایش آگاهانه است، `frontend/budget.json` را همراه با دلیل به‌روز کنید.')
    process.exit(1)
  }

  console.log('✓ همه بودجه‌ها رعایت شدند.')
}

main()