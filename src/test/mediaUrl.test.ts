import { describe, expect, it } from 'vitest'
import { resolveMediaUrl } from '@/lib/mediaUrl'

describe('resolveMediaUrl', () => {
  it('در وب (بدون apiOrigin) مسیر نسبی را دست‌نخورده نگه می‌دارد', () => {
    expect(resolveMediaUrl('/api/media/news/abc.png', '')).toBe('/api/media/news/abc.png')
  })

  it('در بیلد Capacitor مسیر مدیا را با مبدأ مطلق کامل می‌کند', () => {
    expect(resolveMediaUrl('/api/media/news/abc.png', 'https://hamvatan.se')).toBe(
      'https://hamvatan.se/api/media/news/abc.png',
    )
    expect(resolveMediaUrl('/api/media/businesses/logo.webp', 'https://hamvatan.se/')).toBe(
      'https://hamvatan.se/api/media/businesses/logo.webp',
    )
  })

  it('نشانی‌های خارجی و data URI را تغییر نمی‌دهد', () => {
    expect(resolveMediaUrl('https://cdn.example.com/a.jpg', 'https://hamvatan.se')).toBe(
      'https://cdn.example.com/a.jpg',
    )
    expect(resolveMediaUrl('data:image/png;base64,abc', 'https://hamvatan.se')).toBe(
      'data:image/png;base64,abc',
    )
  })
})
