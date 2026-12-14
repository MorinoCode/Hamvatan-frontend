import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import CityLandingHeader from '@/components/CityLandingHeader/CityLandingHeader'
import DetailBreadcrumb from '@/components/DetailBreadcrumb/DetailBreadcrumb'
import { CITIES, JOB_CATEGORIES, findLabel } from '@/constants/categories'
import {
  DETAIL_SECTIONS,
  detailCrumbs,
  landingCrumbs,
  type DetailKind,
} from '@/lib/detailCrumbs'
import { landingTitle } from '@/lib/landingCopy'

// بردکرامب دیده‌شدنی باید همان سلسله‌مراتبی باشد که BreadcrumbList در JSON-LD
// منتشر می‌کند (خانه → بخش → صفحه). گوگل انتظار دارد این دو یکی باشند؛ اگر
// برچسب/مسیر دو جا نوشته شود، اولین تغییر یکی را از دیگری جدا می‌کند.

const KINDS: DetailKind[] = ['news', 'jobs', 'classifieds', 'businesses']

function renderCrumb(kind: DetailKind, current: string) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <DetailBreadcrumb kind={kind} current={current} />
    </MemoryRouter>,
  )
}

describe('بردکرامب دیده‌شدنی صفحه‌های جزئیات', () => {
  for (const kind of KINDS) {
    it(`${kind}: همان سه سطح BreadcrumbList، بدون سطح چهارم`, () => {
      const pathname = `/${kind}/demo`
      const crumbs = detailCrumbs(kind, pathname, 'عنوان صفحه')
      const { container } = renderCrumb(kind, 'عنوان صفحه')

      const links = [...container.querySelectorAll('a')]
      expect(links.map((link) => link.textContent)).toEqual(
        crumbs.slice(0, 2).map((crumb) => crumb.name),
      )
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        crumbs.slice(0, 2).map((crumb) => crumb.path),
      )

      // سطح آخر لینک نیست و به‌عنوان صفحهٔ جاری علامت می‌خورد.
      const current = container.querySelector('[aria-current="page"]')
      expect(current?.textContent).toBe(crumbs[2].name)
      expect(container.querySelector('[aria-current="page"] a')).not.toBeInTheDocument()
    })
  }

  it('صفحهٔ دسته×شهر: سطح آخر همان عنوان h1 و همان crumb سرور است', () => {
    const cityLabel = findLabel(CITIES, 'stockholm')
    const categoryLabel = findLabel(JOB_CATEGORIES, 'it')
    const expected = landingCrumbs('jobs', '/jobs/stockholm/it', cityLabel, categoryLabel)

    const { container } = render(
      <MemoryRouter initialEntries={['/jobs/stockholm/it']}>
        <CityLandingHeader kind="jobs" citySlug="stockholm" categorySlug="it" total={3} />
      </MemoryRouter>,
    )

    const nav = container.querySelector('nav[aria-label="مسیر صفحه"]')
    const links = [...(nav?.querySelectorAll('a') ?? [])]
    expect(links.map((link) => link.textContent)).toEqual(
      expected.slice(0, 2).map((crumb) => crumb.name),
    )
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      expected.slice(0, 2).map((crumb) => crumb.path),
    )
    const current = nav?.querySelector('[aria-current="page"]')
    expect(current?.textContent).toBe(expected[2].name)
    expect(current?.textContent).toBe(landingTitle('jobs', cityLabel, categoryLabel))
  })

  it('مسیر بخش‌ها همان مسیر ثابت سایت است', () => {
    expect(DETAIL_SECTIONS.news.path).toBe('/news')
    expect(DETAIL_SECTIONS.jobs.path).toBe('/jobs')
    expect(DETAIL_SECTIONS.classifieds.path).toBe('/classifieds')
    expect(DETAIL_SECTIONS.businesses.path).toBe('/businesses')
  })
})
