import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// مانیفست نصب + theme-color: اثر سئوی مستقیم ندارد، ولی سیگنال کیفیت موبایل
// است. این تست جلوی رگرسیون‌های رایج را می‌گیرد: آیکون گمشده، ابعاد نادرست
// (نصب‌نشدن در اندروید)، جداافتادن theme_color تگ از مانیفست، و مانیفست
// حداقلی بدون id/shortcuts/screenshots.

const root = resolve(__dirname, '../..')

type Icon = { src: string; sizes: string; type: string; purpose?: string }
interface Manifest {
  id?: string
  name: string
  short_name: string
  start_url: string
  display: string
  theme_color: string
  background_color: string
  lang: string
  dir: string
  icons: Icon[]
  shortcuts?: Array<{ name: string; url: string; description?: string; icons?: Icon[] }>
  screenshots?: Array<{ src: string; sizes: string; type: string; form_factor?: string }>
}

const manifest = JSON.parse(
  readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8'),
) as Manifest

/** ابعاد PNG را از هدر IHDR می‌خواند تا آیکون با اندازهٔ اعلام‌شده یکی باشد. */
function pngSize(path: string): { width: number; height: number } {
  const buffer = readFileSync(path)
  expect(buffer.subarray(1, 4).toString('ascii')).toBe('PNG')
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

/** ابعاد WebP را از قطعهٔ VP8 می‌خواند (screenshots نصب). */
function webpSize(path: string): { width: number; height: number } {
  const buffer = readFileSync(path)
  expect(buffer.subarray(0, 4).toString('ascii')).toBe('RIFF')
  expect(buffer.subarray(8, 12).toString('ascii')).toBe('WEBP')
  const frame = buffer.indexOf(Buffer.from([0x9d, 0x01, 0x2a]))
  expect(frame, path).toBeGreaterThan(0)
  return {
    width: buffer.readUInt16LE(frame + 3) & 0x3fff,
    height: buffer.readUInt16LE(frame + 5) & 0x3fff,
  }
}

function sizeOf(file: string, type: string) {
  return type === 'image/webp' ? webpSize(file) : pngSize(file)
}

describe('مانیفست وب‌اپ', () => {
  it('حداقل‌های نصب را دارد (نام، شروع، نمایش مستقل، زبان راست‌به‌چپ)', () => {
    expect(manifest.name).toContain('Hamvatan.se')
    expect(manifest.short_name.length).toBeGreaterThan(1)
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
    expect(manifest.start_url).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.lang).toBe('fa')
    expect(manifest.dir).toBe('rtl')
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('هویت نصب (id) پایدار و مسیرمطلق است، نه وابسته به پارامتر', () => {
    expect(manifest.id).toBe('/')
    expect(manifest.id?.startsWith('/')).toBe(true)
    expect(manifest.id).not.toMatch(/[?#]/)
  })

  it('میان‌برهای نصب (news/jobs/classifieds) به مسیرهای واقعی اشاره می‌کنند', () => {
    const shortcuts = manifest.shortcuts ?? []
    expect(shortcuts.length).toBeGreaterThanOrEqual(3)

    const urls = shortcuts.map((shortcut) => shortcut.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const path of ['/news', '/jobs', '/classifieds']) expect(urls).toContain(path)

    for (const shortcut of shortcuts) {
      expect(shortcut.name.length).toBeGreaterThan(1)
      expect(shortcut.url.startsWith('/')).toBe(true)
      expect(shortcut.url).not.toContain('http')
      expect(shortcut.icons?.length).toBeGreaterThan(0)
      for (const icon of shortcut.icons ?? []) {
        const size = pngSize(resolve(root, `public${icon.src}`))
        expect(`${size.width}x${size.height}`, icon.src).toBe(icon.sizes)
        expect(size.width).toBeGreaterThanOrEqual(96)
      }
    }
  })

  it('دو اسکرین‌شات واقعی با ابعاد اعلام‌شده دارد (رابط نصب اندروید)', () => {
    const screenshots = manifest.screenshots ?? []
    expect(screenshots.length).toBeGreaterThanOrEqual(2)

    for (const shot of screenshots) {
      expect(shot.type).toBe('image/webp')
      expect(shot.form_factor).toBe('narrow')
      expect(shot.src.startsWith('/screenshots/')).toBe(true)

      const file = resolve(root, `public${shot.src}`)
      const size = sizeOf(file, shot.type)
      expect(`${size.width}x${size.height}`, shot.src).toBe(shot.sizes)
      // Google حداقل ۳۲۰ و حداکثر ۳۸۴۰ پیکسل عرض می‌خواهد.
      expect(size.width).toBeGreaterThanOrEqual(320)
      expect(size.width).toBeLessThanOrEqual(3840)
    }
  })

  it('اسکرین‌شات‌ها مثل آیکون داخل باندل‌اند ولی بیرون از بودجهٔ dist می‌مانند', () => {
    // چون فقط رابط نصب آن‌ها را می‌گیرد، نه بازدید صفحه؛ استثنای بودجه در
    // اسکریپت بررسی است و این تست جلوی حذف ناخواستهٔ آن را می‌گیرد.
    const script = readFileSync(resolve(root, 'scripts/check-budget.mjs'), 'utf8')
    expect(script).toContain("'screenshots'")
    expect(script).toContain('installUiDir')
    expect(script).toContain('installUiBytes')
  })

  it('آیکون ۱۹۲ و ۵۱۲ دارد و ابعاد فایل‌ها با اعلام مانیفست یکی است', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')

    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png')
      expect(icon.src.startsWith('/')).toBe(true)
      const size = sizeOf(resolve(root, `public${icon.src}`), icon.type)
      expect(`${size.width}x${size.height}`, icon.src).toBe(icon.sizes)
    }
  })

  it('صفحهٔ HTML مانیفست و همان theme-color را اعلام می‌کند', () => {
    const html = readFileSync(resolve(root, 'index.html'), 'utf8')
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(html).toContain(`<meta name="theme-color" content="${manifest.theme_color}" />`)
  })
})
