import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { newsKeys } from '@/hooks/useNews'
import { createQueryClient } from '@/lib/queryClient'
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage'

// ۴۰۴ بازیابی‌محور: کاربر/خزنده نباید در بن‌بست بماند. جست‌وجو یک فرم GET
// ساده است (بدون جاوااسکریپت هم کار می‌کند) و لینک‌ها همه در HTML اولیه هستند.

function renderNotFound() {
  // فهرست دسته از دیتابیس می‌آید؛ در SSR از پیش گرفته می‌شود و این‌جا از کش
  // همان کلید می‌آید تا لینک‌ها هم‌زمان در اولین رندر باشند.
  const client = createQueryClient()
  client.setQueryData(newsKeys.categories(), [
    { slug: 'migration', name: 'مهاجرت و اقامت' },
    { slug: 'rules', name: 'قوانین و مقررات' },
    { slug: 'economy', name: 'اقتصاد و بازار کار' },
    { slug: 'society', name: 'جامعه و رویدادها' },
    { slug: 'guides', name: 'راهنمای زندگی در سوئد' },
  ])

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/some/dead-link']}>
        <NotFoundPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('صفحهٔ ۴۰۴ بازیابی‌محور', () => {
  it('بخش‌های اصلی سایت را به‌صورت لینک نشان می‌دهد', () => {
    renderNotFound()

    expect(screen.getByRole('link', { name: 'اخبار' }).getAttribute('href')).toBe('/news')
    expect(screen.getByRole('link', { name: 'آگهی‌های کاری' }).getAttribute('href')).toBe('/jobs')
    expect(screen.getByRole('link', { name: 'آگهی‌های متفرقه' }).getAttribute('href')).toBe(
      '/classifieds',
    )
    expect(screen.getByRole('link', { name: 'کسب‌وکارها' }).getAttribute('href')).toBe(
      '/businesses',
    )
    expect(screen.getByRole('link', { name: 'تبلیغات' }).getAttribute('href')).toBe('/advertise')
    expect(screen.getByRole('link', { name: 'بازگشت به صفحه اصلی' }).getAttribute('href')).toBe(
      '/',
    )
  })

  it('هر دستهٔ خبر را به آرشیو مسیرمحور خودش لینک می‌کند', () => {
    renderNotFound()

    expect(
      screen.getByRole('link', { name: 'مهاجرت و اقامت' }).getAttribute('href'),
    ).toBe('/news/category/migration')
    expect(
      screen.getByRole('link', { name: 'راهنمای زندگی در سوئد' }).getAttribute('href'),
    ).toBe('/news/category/guides')
  })

  it('جست‌وجو را به‌صورت فرم GET روی فهرست اخبار می‌فرستد', () => {
    const { container } = renderNotFound()

    const form = container.querySelector('form')
    expect(form?.getAttribute('action')).toBe('/news')
    expect(form?.getAttribute('method')).toBe('get')

    const input = screen.getByRole('searchbox', { name: 'جست‌وجو در اخبار' })
    expect(input.getAttribute('name')).toBe('q')
    // همان قاعدهٔ فهرست‌ها: یک نویسه فرستاده نمی‌شود.
    expect(input.getAttribute('minLength')).toBe('2')
  })
})
