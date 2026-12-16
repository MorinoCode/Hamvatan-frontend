import { describe, expect, it } from 'vitest'
import {
  LISTING_EMPLOYMENT_TYPES,
  LISTING_PRICE_TYPES,
  buildListingPayload,
  emptyListingForm,
  normalizeDigits,
  parseMoney,
  validateListingForm,
  type ListingFormValues,
} from '@/lib/listingForm'

const good: ListingFormValues = {
  kind: 'classified',
  title: 'دوچرخه دست دوم',
  description: 'دوچرخه سالم و کم‌کارکرد برای فروش',
  categorySlug: 'bikes',
  citySlug: 'stockholm',
  priceType: 'fixed',
  priceAmount: '۱٬۲۰۰',
  contactName: 'علی',
  contactEmail: 'Ali@Example.SE',
  contactPhone: '0701234567',
  companyName: '',
  employmentType: 'full-time',
  applyUrl: '',
  salaryMin: '',
  salaryMax: '',
  imageUrl: '',
  imageWidth: '',
  imageHeight: '',
}

const job: ListingFormValues = {
  ...good,
  kind: 'job',
  priceType: 'negotiable',
  priceAmount: '',
  contactName: '',
  contactPhone: '',
  companyName: 'شرکت نمونه',
  employmentType: 'remote',
  applyUrl: 'https://example.se/jobs/1',
  salaryMin: '30000',
  salaryMax: '45000',
}

describe('emptyListingForm', () => {
  it('برای هر دو نوع، فرم خالی با پیش‌فرض‌های درست می‌سازد', () => {
    for (const kind of ['classified', 'job'] as const) {
      const form = emptyListingForm(kind)
      expect(form.kind).toBe(kind)
      expect(form.title).toBe('')
      expect(form.citySlug).toBe('')
      expect(form.priceType).toBe('negotiable')
      expect(form.employmentType).toBe('full-time')
    }
    expect(LISTING_PRICE_TYPES).toContain('per_month')
    expect(LISTING_EMPLOYMENT_TYPES).toContain('internship')
  })
})

describe('normalizeDigits', () => {
  it('ارقام فارسی و عربی را لاتین می‌کند و بقیه را نگه می‌دارد', () => {
    expect(normalizeDigits('۱۲۳')).toBe('123')
    expect(normalizeDigits('٤٥٦')).toBe('456')
    expect(normalizeDigits('a۱2')).toBe('a12')
  })
})

describe('parseMoney', () => {
  it('خالی، جداکننده‌دار، اعشاری و نامعتبر را درست می‌خواند', () => {
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('   ')).toBeNull()
    expect(parseMoney('۱٬۲۰۰ تومان')).toBeUndefined()
    expect(parseMoney('1,200')).toBe(1200)
    expect(parseMoney('1 200')).toBe(1200)
    expect(parseMoney('1200.5')).toBe(1200.5)
    expect(parseMoney('12.3.4')).toBeUndefined()
    expect(parseMoney('-5')).toBeUndefined()
    expect(parseMoney('100000001')).toBeUndefined()
    expect(parseMoney('100000000')).toBe(100000000)
  })
})

describe('validateListingForm', () => {
  it('فرم معتبر بدون خطا برمی‌گردد', () => {
    expect(validateListingForm(good, { url: 'x', width: 10, height: 10 })).toEqual({})
  })

  it('طول عنوان و توضیحات را می‌سنجد', () => {
    expect(validateListingForm({ ...good, title: ' ab ' }, null).title).toContain('حداقل ۳')
    expect(validateListingForm({ ...good, title: 'x'.repeat(121) }, null).title).toContain('حداکثر ۱۲۰')
    expect(validateListingForm({ ...good, description: 'کوتاه' }, null).description).toContain('حداقل ۱۰')
    expect(validateListingForm({ ...good, description: 'x'.repeat(2001) }, null).description).toContain('۲۰۰۰')
    expect(validateListingForm({ ...good, categorySlug: '' }, null).categorySlug).toBeTruthy()
  })

  it('نام و شماره تماس متفرقه را اعتبارسنجی می‌کند', () => {
    expect(validateListingForm({ ...good, contactName: 'a' }, null).contactName).toBeTruthy()
    expect(validateListingForm({ ...good, contactName: 'x'.repeat(121) }, null).contactName).toBeTruthy()
    expect(validateListingForm({ ...good, contactPhone: '1'.repeat(41) }, null).contactPhone).toBeTruthy()
  })

  it('مبلغ را با نوع قیمت تطبیق می‌دهد', () => {
    expect(validateListingForm({ ...good, priceAmount: 'abc' }, null).priceAmount).toContain('معتبر نیست')
    for (const priceType of ['free', 'negotiable'] as const) {
      expect(validateListingForm({ ...good, priceType, priceAmount: '100' }, null).priceAmount).toBeTruthy()
      expect(
        validateListingForm({ ...good, priceType, priceAmount: '' }, null).priceAmount,
      ).toBeUndefined()
    }
    for (const priceType of ['fixed', 'per_month'] as const) {
      expect(validateListingForm({ ...good, priceType, priceAmount: '' }, null).priceAmount).toBeTruthy()
      expect(validateListingForm({ ...good, priceType, priceAmount: '0' }, null).priceAmount).toBeTruthy()
      expect(validateListingForm({ ...good, priceType, priceAmount: '10' }, null).priceAmount).toBeUndefined()
    }
  })

  it('تصویر بدون ابعاد را رد می‌کند و تصویر بدون آدرس لازم نیست', () => {
    expect(validateListingForm(good, { url: 'x', width: null, height: 10 }).imageWidth).toBeTruthy()
    expect(validateListingForm(good, { url: 'x', width: 10, height: null }).imageWidth).toBeTruthy()
    expect(validateListingForm(good, { url: '', width: null, height: null }).imageWidth).toBeUndefined()
    expect(validateListingForm(good, null).imageWidth).toBeUndefined()
  })

  it('فیلدهای آگهی کاری را اعتبارسنجی می‌کند', () => {
    expect(validateListingForm(job, null)).toEqual({})
    expect(validateListingForm({ ...job, companyName: 'a' }, null).companyName).toBeTruthy()
    expect(validateListingForm({ ...job, companyName: 'x'.repeat(121) }, null).companyName).toBeTruthy()
    expect(
      validateListingForm({ ...job, employmentType: 'weird' as never }, null).employmentType,
    ).toBeTruthy()
    expect(validateListingForm({ ...job, applyUrl: 'ftp://x' }, null).applyUrl).toBeTruthy()
    expect(validateListingForm({ ...job, applyUrl: `https://x.se/${'a'.repeat(2048)}` }, null).applyUrl).toBeTruthy()
  })

  it('حقوق نامعتبر و بازهٔ برعکس را می‌سنجد', () => {
    expect(validateListingForm({ ...job, salaryMin: 'x' }, null).salaryMin).toBeTruthy()
    expect(validateListingForm({ ...job, salaryMax: 'x' }, null).salaryMax).toBeTruthy()
    expect(validateListingForm({ ...job, salaryMin: '9', salaryMax: '1' }, null).salaryMin).toContain('بیشتر')
    expect(
      validateListingForm({ ...job, salaryMin: '', salaryMax: '' }, null).salaryMin,
    ).toBeUndefined()
  })

  it('ایمیل را در هر دو نوع بررسی می‌کند', () => {
    for (const base of [good, job]) {
      expect(validateListingForm({ ...base, contactEmail: 'bad' }, null).contactEmail).toBeTruthy()
      expect(validateListingForm({ ...base, contactEmail: 'a@b.c' }, null).contactEmail).toBeTruthy()
      expect(validateListingForm({ ...base, contactEmail: `${'a'.repeat(250)}@b.se` }, null).contactEmail).toBeTruthy()
      expect(validateListingForm({ ...base, contactEmail: ' A@B.SE ' }, null).contactEmail).toBeUndefined()
    }
  })
})

describe('buildListingPayload', () => {
  it('payload متفرقه را نرمال می‌کند', () => {
    expect(
      buildListingPayload(
        { ...good, title: '  تیتر  ', citySlug: ' ', contactPhone: ' ', priceAmount: '۱٬۲۰۰' },
        { url: 'https://img/1.jpg', width: 800, height: 600 },
      ),
    ).toEqual({
      title: 'تیتر',
      description: good.description,
      categorySlug: 'bikes',
      citySlug: null,
      priceType: 'fixed',
      priceAmount: 1200,
      contactName: 'علی',
      contactEmail: 'ali@example.se',
      contactPhone: null,
      imageUrl: 'https://img/1.jpg',
      imageWidth: 800,
      imageHeight: 600,
    })
  })

  it('بدون تصویر و با مبلغ نامعتبر، فیلدها null می‌شوند', () => {
    const payload = buildListingPayload({ ...good, priceAmount: 'x', contactPhone: '0701' }, null)
    expect(payload).toMatchObject({
      imageUrl: null,
      imageWidth: null,
      imageHeight: null,
      priceAmount: null,
      contactPhone: '0701',
    })
  })

  it('تصویر با ابعاد ناقص را null می‌کند', () => {
    const payload = buildListingPayload(good, { url: 'u', width: null, height: null })
    expect(payload).toMatchObject({ imageUrl: 'u', imageWidth: null, imageHeight: null })
  })

  it('payload کاری را نرمال می‌کند', () => {
    expect(
      buildListingPayload(
        { ...job, applyUrl: ' ', salaryMin: '۳۰٬۰۰۰', salaryMax: '' },
        null,
      ),
    ).toEqual({
      title: job.title,
      description: job.description,
      categorySlug: 'bikes',
      citySlug: 'stockholm',
      employmentType: 'remote',
      companyName: 'شرکت نمونه',
      contactEmail: 'ali@example.se',
      contactPhone: null,
      applyUrl: null,
      salaryMin: 30000,
      salaryMax: null,
    })
  })

  it('شماره تماس اختیاری آگهی کاری را می‌فرستد و طولش را می‌سنجد', () => {
    const payload = buildListingPayload({ ...job, contactPhone: ' 070-123 45 67 ' }, null)
    expect(payload).toMatchObject({ contactPhone: '070-123 45 67' })
    expect(validateListingForm({ ...job, contactPhone: '1'.repeat(41) }, null).contactPhone).toBeTruthy()
    expect(validateListingForm(job, null).contactPhone).toBeUndefined()
  })

  it('برای حقوق نامعتبر null می‌گذارد', () => {
    const payload = buildListingPayload({ ...job, salaryMin: 'x', salaryMax: 'y' }, null)
    expect(payload).toMatchObject({ salaryMin: null, salaryMax: null })
  })
})
