import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Footer from '@/components/Footer/Footer'
import { createQueryClient } from '@/lib/queryClient'

vi.mock('@/hooks/useNews', () => ({ useNewsCategories: () => ({ data: [] }) }))

describe('Footer آکاردئونی موبایل (SEO-safe)', () => {
  it('همهٔ لینک‌ها در HTML همیشه حاضرند و دکمه‌ها aria-expanded را تغییر می‌دهند', () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter>
          <Footer />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const newsToggle = screen.getByRole('button', { name: 'اخبار' })
    expect(newsToggle).toHaveAttribute('aria-expanded', 'false')

    // لینک‌ها پیش از باز کردن هم برای SEO داخل DOM حضور دارند.
    expect(screen.getByRole('link', { name: 'همه آگهی‌های کاری' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'درخواست تبلیغات' })).toBeInTheDocument()

    fireEvent.click(newsToggle)
    expect(newsToggle).toHaveAttribute('aria-expanded', 'true')
    expect(newsToggle.closest('.footer__column')).toHaveClass('footer__column--open')

    fireEvent.click(newsToggle)
    expect(newsToggle).toHaveAttribute('aria-expanded', 'false')
  })
})
