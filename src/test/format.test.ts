import { describe, expect, it } from 'vitest'
import { formatDate } from '@/utils/format'

describe('formatDate', () => {
  it('برای مقدار خالی رشتهٔ خالی می‌دهد', () => {
    expect(formatDate()).toBe('')
    expect(formatDate(null)).toBe('')
    expect(formatDate('')).toBe('')
    expect(formatDate(0)).toBe('')
  })

  it('تاریخ معتبر را به شکل فارسی می‌دهد', () => {
    const formatted = formatDate('2026-03-21T12:00:00Z')
    expect(formatted).toContain('۱۴۰۵')
    expect(formatDate(new Date('2026-03-21T12:00:00Z'))).toBe(formatted)
    expect(formatDate(Date.parse('2026-03-21T12:00:00Z'))).toBe(formatted)
  })

  it('مقدار نامعتبر را بدون تغییر برمی‌گرداند', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date')
    // NaN هم مثل 0 و رشتهٔ خالی falsy است و مسیر «مقدار خالی» را می‌رود.
    expect(formatDate(Number.NaN)).toBe('')
  })
})
