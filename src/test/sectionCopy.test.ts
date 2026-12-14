import { describe, expect, it } from 'vitest'
import { homeHead, listHead } from '@/lib/sectionCopy'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'

// این متن‌ها هم در SSR و هم در <head> کلاینتی استفاده می‌شوند؛ تست فقط چند
// قرارداد را قفل می‌کند: عنوان دسته‌دار، عنوان بدون دسته و یکتایی توضیح‌ها.
describe('listHead', () => {
  it('بدون دسته، عنوان ثابت هر فهرست را می‌دهد', () => {
    expect(listHead('news').title).toBe('اخبار سوئد')
    expect(listHead('jobs').title).toBe('آگهی‌های کاری در سوئد')
    expect(listHead('classifieds').title).toBe('آگهی‌های متفرقه')
    expect(listHead('businesses').title).toBe('کسب‌وکارهای ایرانی سوئد')
  })

  it('با دسته، برچسب فارسی را در عنوان می‌آورد و توضیح ثابت می‌ماند', () => {
    const bare = listHead('jobs')
    const withCategory = listHead('jobs', 'IT و برنامه‌نویسی')

    expect(withCategory.title).toBe('آگهی‌های کاری IT و برنامه‌نویسی')
    expect(withCategory.description).toBe(bare.description)
  })

  it('هر فهرست توضیح یکتای خودش را دارد', () => {
    const descriptions = (['news', 'jobs', 'classifieds', 'businesses'] as const).map(
      (section) => listHead(section).description,
    )

    expect(new Set(descriptions).size).toBe(descriptions.length)
    expect(descriptions.every((description) => description.length > 20)).toBe(true)
  })

  it('صفحهٔ اصلی همان توضیح پیش‌فرض سایت را می‌دهد', () => {
    expect(homeHead()).toEqual({
      title: 'اخبار سوئد به فارسی',
      description: SITE_DESCRIPTION,
    })
  })
})
