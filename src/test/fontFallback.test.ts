import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// فونت جانشین با متریک کالیبره: با font-display: swap متن قبل از رسیدن وزیرمتن
// با فونت سیستمی دیده می‌شود؛ اگر متریک‌های آن با وزیرمتن نخواند، همان متن بعد
// از رسیدن فونت جای دیگری می‌شکند (CLS). این تست قفل می‌کند که fallback کالیبره
// واقعاً تعریف شده، در استک فونت بعد از وزیرمتن می‌آید و محدودهٔ unicode آن
// همان زیرمجموعهٔ عربی است (وگرنه متن لاتین هم اسکیل می‌شود).

// vitest از ریشهٔ frontend اجرا می‌شود (مثل check:budget که همین فایل را می‌خواند).
const css = readFileSync(resolve(process.cwd(), 'src/style.css'), 'utf8')

function block(family: string): string {
  const start = css.indexOf(`font-family: '${family}'`)
  expect(start).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('فونت جانشین کالیبره (size-adjust)', () => {
  it('@font-face جانشین با متریک‌های اندازه‌گیری‌شده تعریف شده است', () => {
    const fallback = block('Vazirmatn Fallback')

    expect(fallback).toContain("src: local('Segoe UI')")
    expect(fallback).toContain('size-adjust: 96%')
    expect(fallback).toContain('ascent-override: 106.33%')
    expect(fallback).toContain('descent-override: 55.71%')
    expect(fallback).toContain('line-gap-override: 0%')
    // همان زیرمجموعهٔ عربی وزیرمتن؛ متن لاتین نباید اسکیل شود.
    expect(fallback).toContain('unicode-range: U+0600-06FF')
  })

  it('در استک فونت بلافاصله بعد از وزیرمتن می‌آید', () => {
    const stack = /--font-sans:\s*([^;]+);/.exec(css)?.[1] ?? ''
    const order = stack.split(',').map((part) => part.trim().replace(/^['"]|['"]$/g, ''))

    expect(order[0]).toBe('Vazirmatn')
    expect(order[1]).toBe('Vazirmatn Fallback')
    // جانشین سیستمی خام بعد از فونت کالیبره می‌آید، نه قبل از آن.
    expect(order.indexOf('Segoe UI')).toBeGreaterThan(order.indexOf('Vazirmatn Fallback'))
  })
})
