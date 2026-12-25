import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import { useDetailError, useQueryError } from '@/hooks/useQueryError'

describe('useQueryError classification', () => {
  function classify(error: Error | null, isError = true) {
    return renderHook(() =>
      useQueryError({ isError, error, isPlaceholderData: false, refetch: vi.fn() }),
    ).result.current
  }

  it('flags invalid_cursor and offers to go back to the first page', () => {
    const s = classify(new ApiError('x', { status: 422, code: 'invalid_cursor' }))
    expect(s.isInvalidCursor).toBe(true)
    expect(s.actionLabel).toBe('بازگشت به صفحه اول')
    expect(s.statusMessage).toBe('صفحه نامعتبر است؛ به صفحه اول بازگشتید')
    expect(s.statusDescription).toContain('cursor')
  })

  it('treats other 422 errors as invalid filters and exposes field errors', () => {
    const s = classify(new ApiError('x', { status: 422, fields: { city: 'نامعتبر' } }))
    expect(s.isInvalidCursor).toBe(false)
    expect(s.actionLabel).toBe('تلاش دوباره')
    expect(s.statusMessage).toContain('فیلترها یا جست‌وجو نامعتبر است')
    expect(s.statusDescription).toContain('نامعتبر هستند')
    expect(s.fields).toEqual({ city: 'نامعتبر' })
  })

  it.each([
    [429, { isRateLimit: true }, 'تعداد درخواست‌ها زیاد است', 'محدودیت نرخ درخواست'],
    [404, { isNotFound: true }, 'مورد یافت نشد.', 'وجود ندارد یا حذف شده است'],
    [410, { isGone: true }, 'این مورد منقضی شده است.', 'دیگر قابل نمایش نیست'],
    [502, { isServerError: true }, 'خطای سرور', 'خطای داخلی سرور'],
    [418, {}, 'خطا در بارگذاری.', 'نمی‌توانم داده‌ها را بارگذاری کنم'],
    [undefined, {}, 'خطا در بارگذاری.', 'نمی‌توانم داده‌ها را بارگذاری کنم'],
  ])('maps status %s to flags and Persian messages', (status, flags, message, description) => {
    const s = classify(new ApiError('x', { status }))
    const allFlags = { isRateLimit: false, isNotFound: false, isGone: false, isServerError: false, ...flags }
    expect({
      isRateLimit: s.isRateLimit,
      isNotFound: s.isNotFound,
      isGone: s.isGone,
      isServerError: s.isServerError,
    }).toEqual(allFlags)
    expect(s.statusMessage).toContain(message)
    expect(s.statusDescription).toContain(description)
    expect(s.fields).toEqual({})
  })

  it('uses the message of a plain Error and a generic text when there is no error', () => {
    const network = classify(new Error('Failed to fetch'))
    expect(network.statusMessage).toBe('خطا در بارگذاری.')
    expect(network.statusDescription).toBe('Failed to fetch')
    expect(network.isServerError).toBe(false)
    const none = classify(null, false)
    expect(none.isError).toBe(false)
    expect(none.statusDescription).toBe('خطای ناشناخته. لطفاً دوباره تلاش کنید.')
    expect(none.fields).toEqual({})
  })

  it('useDetailError returns the same classification plus a no-op onNotFound', () => {
    const refetch = vi.fn()
    const { result } = renderHook(() =>
      useDetailError({ isError: true, error: new ApiError('x', { status: 410 }), isPlaceholderData: true, refetch }),
    )
    expect(result.current.isGone).toBe(true)
    expect(result.current.isPlaceholderData).toBe(true)
    expect(result.current.refetch).toBe(refetch)
    expect(() => result.current.onNotFound()).not.toThrow()
  })
})
