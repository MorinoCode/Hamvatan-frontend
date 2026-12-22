import { describe, expect, it } from 'vitest'
import {
  landingHead,
  landingIntro,
  landingMetaDescription,
  landingTitle,
  type LandingKind,
} from '@/lib/landingCopy'

const base = { cityLabel: 'استکهلم', categoryLabel: 'فناوری' }

describe('landingTitle', () => {
  it('برای کار و کسب‌وکار متن متفاوت و بهینه می‌سازد', () => {
    expect(landingTitle('jobs', 'استکهلم', 'فناوری')).toBe('کاریابی و استخدام فناوری در استکهلم')
    expect(landingTitle('businesses', 'استکهلم', 'فناوری')).toBe('کسب‌وکارهای ایرانی فناوری در استکهلم')
  })
})

describe('landingMetaDescription', () => {
  it.each([
    ['jobs', undefined],
    ['jobs', 12],
    ['businesses', undefined],
    ['businesses', 12],
  ] as Array<[LandingKind, number | undefined]>)('%s با total=%s', (kind, total) => {
    const text = landingMetaDescription({ ...base, kind, total })
    expect(text).toContain(base.cityLabel)
    expect(text).toContain('Stockholm')
    expect(text).toContain(base.categoryLabel)
    if (total !== undefined) expect(text).toContain('۱۲')
  })
})

describe('landingHead', () => {
  it('صفحهٔ خالی را noindex و ۴۰۴ می‌کند', () => {
    expect(landingHead({ ...base, kind: 'jobs', total: 0 })).toEqual({
      title: `${landingTitle('jobs', base.cityLabel, base.categoryLabel)} — پیدا نشد`,
      description: `هنوز محتوایی در دستهٔ ${base.categoryLabel} برای ${base.cityLabel} ثبت نشده است.`,
      noindex: true,
    })
  })

  it('صفحهٔ دارای محتوا یا در حال بارگذاری را index می‌کند', () => {
    expect(landingHead({ ...base, kind: 'businesses', total: 3 }).noindex).toBe(false)
    expect(landingHead({ ...base, kind: 'businesses' }).noindex).toBe(false)
  })
})

describe('landingIntro', () => {
  it('حالت خالی کار و کسب‌وکار را توضیح می‌دهد', () => {
    expect(landingIntro({ ...base, kind: 'jobs', total: 0 })).toContain('هنوز آگهی فعالی')
    expect(landingIntro({ ...base, kind: 'businesses', total: 0 })).toContain('هنوز کسب‌وکاری')
  })

  it('حالت در حال بارگذاری کار را بدون عدد توضیح می‌دهد', () => {
    const text = landingIntro({ ...base, kind: 'jobs' })
    expect(text).toContain('آگهی‌های فعال')
    expect(text).not.toContain('جدیدترین')
  })

  it('حالت در حال بارگذاری کسب‌وکار را بدون عدد توضیح می‌دهد', () => {
    expect(landingIntro({ ...base, kind: 'businesses' })).toContain('کسب‌وکارهای معرفی‌شده')
  })

  it('تعداد و نمونه را برای کار می‌آورد', () => {
    const text = landingIntro({ ...base, kind: 'jobs', total: 5, sample: 'شرکت الف' })
    expect(text).toContain('۵ آگهی فعال')
    expect(text).toContain('«شرکت الف»')
  })

  it('تعداد و نمونه را برای کسب‌وکار می‌آورد', () => {
    const text = landingIntro({ ...base, kind: 'businesses', total: 5, sample: 'کافه ب' })
    expect(text).toContain('۵ کسب‌وکار معرفی‌شده')
    expect(text).toContain('«کافه ب»')
  })
})
