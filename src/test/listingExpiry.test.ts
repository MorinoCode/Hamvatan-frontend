import { describe, expect, it } from 'vitest'
import { expiredListingDetails } from '@/lib/listingExpiry'

describe('expiredListingDetails', () => {
  it('ورودی غیرشیء یا بدون وضعیت ۴۱۰ را رد می‌کند', () => {
    expect(expiredListingDetails(null)).toBeNull()
    expect(expiredListingDetails(undefined)).toBeNull()
    expect(expiredListingDetails('410')).toBeNull()
    expect(expiredListingDetails({ status: 404 })).toBeNull()
    expect(expiredListingDetails({})).toBeNull()
  })

  it('جزئیات ناقص یا بدون عنوان را رد می‌کند', () => {
    expect(expiredListingDetails({ status: 410 })).toBeNull()
    expect(expiredListingDetails({ status: 410, details: 'x' })).toBeNull()
    expect(expiredListingDetails({ status: 410, details: {} })).toBeNull()
    expect(expiredListingDetails({ status: 410, details: { title: '' } })).toBeNull()
    expect(expiredListingDetails({ status: 410, details: { title: 12 } })).toBeNull()
  })

  it('جزئیات کامل را با پیش‌فرض‌های امن برمی‌گرداند', () => {
    expect(
      expiredListingDetails({
        status: 410,
        details: {
          kind: 'classified',
          id: 42,
          title: 'دوچرخه',
          category: 'bikes',
          expiredAt: '2026-01-01',
        },
      }),
    ).toEqual({ kind: 'classified', id: '42', title: 'دوچرخه', category: 'bikes', expiredAt: '2026-01-01' })
  })

  it('نوع ناشناخته را job و فیلدهای نامعتبر را خالی می‌کند', () => {
    expect(expiredListingDetails({ status: 410, details: { title: 'آگهی', id: 7 } })).toEqual({
      kind: 'job',
      id: '7',
      title: 'آگهی',
      category: '',
      expiredAt: null,
    })
    expect(
      expiredListingDetails({
        status: 410,
        details: { title: 'آگهی', id: { a: 1 }, category: 5, expiredAt: 9 },
      }),
    ).toMatchObject({ id: '[object Object]', category: '', expiredAt: null })
  })
})
