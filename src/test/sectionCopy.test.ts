import { describe, expect, it } from 'vitest'
import {
  BUSINESS_CATEGORIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
} from '@/constants/categories'
import { homeHead, listHead } from '@/lib/sectionCopy'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'

// این متن‌ها هم در SSR و هم در <head> کلاینتی استفاده می‌شوند؛ تست فقط چند
// قرارداد را قفل می‌کند: عنوان دسته‌دار، عنوان بدون دسته و یکتایی توضیح‌ها.
describe('listHead', () => {
  it('بدون دسته، عنوان ثابت و قوی هر فهرست را می‌دهد', () => {
    expect(listHead('news').title).toBe('اخبار سوئد به فارسی')
    expect(listHead('jobs').title).toBe('کاریابی و استخدام در سوئد')
    expect(listHead('classifieds').title).toBe('آگهی‌ها و نیازمندی‌های ایرانیان سوئد')
    expect(listHead('businesses').title).toBe('کسب‌وکارهای ایرانی در سوئد')
  })

  it('با دسته، برچسب فارسی را در عنوان می‌آورد و توضیح یکتای همان دسته را می‌دهد', () => {
    const bare = listHead('jobs')
    const withCategory = listHead('jobs', 'IT و برنامه‌نویسی')

    expect(withCategory.title).toBe('کاریابی و استخدام IT و برنامه‌نویسی در سوئد')
    expect(withCategory.description).not.toBe(bare.description)
    expect(withCategory.description).toContain('IT')
  })

  it('هر فهرست و هر دسته توضیح یکتای خودش را دارد', () => {
    const baseDescriptions = (['news', 'jobs', 'classifieds', 'businesses'] as const).map(
      (section) => listHead(section).description,
    )

    expect(new Set(baseDescriptions).size).toBe(baseDescriptions.length)
    expect(baseDescriptions.every((description) => description.length > 20)).toBe(true)

    const perCategory = [
      ...NEWS_CATEGORIES.map((c) => listHead('news', c.label).description),
      ...JOB_CATEGORIES.map((c) => listHead('jobs', c.label).description),
      ...CLASSIFIED_CATEGORIES.map((c) => listHead('classifieds', c.label).description),
      ...BUSINESS_CATEGORIES.map((c) => listHead('businesses', c.label).description),
    ]
    expect(new Set([...baseDescriptions, ...perCategory]).size).toBe(
      baseDescriptions.length + perCategory.length,
    )
    expect(perCategory.every((description) => description.length > 40)).toBe(true)
  })

  it('صفحهٔ اصلی همان توضیح پیش‌فرض سایت را می‌دهد', () => {
    expect(homeHead()).toEqual({
      title: 'اخبار سوئد به فارسی، کاریابی و کسب‌وکارهای ایرانیان',
      description: SITE_DESCRIPTION,
    })
    expect(SITE_DESCRIPTION).toContain('اخبار')
    expect(SITE_DESCRIPTION).toContain('کاریابی')
    expect(SITE_DESCRIPTION).toContain('نیازمندی‌ها')
    expect(SITE_DESCRIPTION).toContain('کسب‌وکارهای ایرانی')
  })
})
