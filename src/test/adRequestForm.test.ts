import { describe, expect, it } from 'vitest'
import {
  AD_EMAIL_PATTERN,
  AD_PHONE_PATTERN,
  buildAdRequestPayload,
  validateAdRequestForm,
  type AdRequestFormValues,
} from '@/lib/adRequestForm'

const good: AdRequestFormValues = {
  companyName: 'شرکت نمونه',
  contactName: 'علی رضایی',
  contactPhone: '0701234567',
  contactEmail: 'Ali@Example.SE',
  message: 'می‌خواهیم بنر بگیریم',
}

describe('validateAdRequestForm', () => {
  it('فرم معتبر بدون خطا برمی‌گردد', () => {
    expect(validateAdRequestForm(good)).toEqual({})
  })

  it('طول نام شرکت و نام تماس را می‌سنجد', () => {
    expect(validateAdRequestForm({ ...good, companyName: ' a ' }).advertiserName).toBeTruthy()
    expect(validateAdRequestForm({ ...good, companyName: 'x'.repeat(121) }).advertiserName).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactName: 'a' }).contactName).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactName: 'x'.repeat(121) }).contactName).toBeTruthy()
  })

  it('شماره تماس را فقط اگر پر باشد بررسی می‌کند', () => {
    expect(validateAdRequestForm({ ...good, contactPhone: 'abc' }).contactPhone).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactPhone: `+1${'2'.repeat(40)}` }).contactPhone).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactPhone: '  ' }).contactPhone).toBeUndefined()
    expect(AD_PHONE_PATTERN.test('+46 (70) 123-45-67')).toBe(true)
  })

  it('ایمیل را فقط اگر پر باشد بررسی می‌کند', () => {
    expect(validateAdRequestForm({ ...good, contactEmail: 'bad' }).contactEmail).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactEmail: 'a@b.c' }).contactEmail).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactEmail: `${'a'.repeat(300)}@b.se` }).contactEmail).toBeTruthy()
    expect(validateAdRequestForm({ ...good, contactEmail: ' ' }).contactEmail).toBeUndefined()
    expect(AD_EMAIL_PATTERN.test('a@b.se')).toBe(true)
  })

  it('بدون تلفن و ایمیل هر دو را لازم می‌داند', () => {
    const errors = validateAdRequestForm({ ...good, contactPhone: '', contactEmail: '' })
    expect(errors.contactPhone).toContain('تلفن یا ایمیل')
    expect(errors.contactEmail).toBeUndefined()
  })

  it('پیام بیش از ۱۰۰۰ نویسه را رد می‌کند', () => {
    expect(validateAdRequestForm({ ...good, message: 'x'.repeat(1001) }).message).toBeTruthy()
    expect(validateAdRequestForm({ ...good, message: 'x'.repeat(1000) }).message).toBeUndefined()
  })
})

describe('buildAdRequestPayload', () => {
  it('فیلدهای خالی را null و ایمیل را lowercase می‌کند', () => {
    expect(
      buildAdRequestPayload({
        ...good,
        contactPhone: '  ',
        message: '   ',
        contactEmail: ' Ali@Example.SE ',
      }),
    ).toEqual({
      advertiserName: 'شرکت نمونه',
      contactName: 'علی رضایی',
      contactEmail: 'ali@example.se',
      contactPhone: null,
      message: null,
    })
  })

  it('ایمیل خالی را null می‌کند و پیام را نگه می‌دارد', () => {
    expect(
      buildAdRequestPayload({ ...good, contactEmail: '', message: ' سلام ' }),
    ).toMatchObject({ contactEmail: null, message: 'سلام' })
  })
})
