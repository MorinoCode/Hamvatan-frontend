import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Layout from '@/components/Layout/Layout'

// ویجت چت در Layout نصب می‌شود ولی ربطی به این تست ندارد؛ به‌جای شبکه/کش،
// خالی جایگزین می‌شود تا تست فقط ساختار ناوبری را بسنجد.
vi.mock('@/components/ChatWidget/ChatWidget', () => ({ default: () => null }))
// فوتر دسته‌های خبر را با React Query می‌گیرد؛ به موضوع این تست ربطی ندارد.
vi.mock('@/components/Footer/Footer', () => ({ default: () => null }))
// هدر وضعیت ورود را با React Query می‌گیرد؛ این تست بدون QueryClient فقط ساختار را می‌سنجد.
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }))

// بدون skip-link، کاربر کیبورد/صفحه‌خوان در هر صفحه باید از میان همهٔ لینک‌های
// هدر رد شود. این تست قفل می‌کند که لینک پرش اولین عنصر قابل فوکوس است، به
// مقصد فوکوس‌پذیر `#main` می‌رود و خود `main` هم شناسه/تب‌ایندکس درست دارد.
describe('لینک پرش به محتوای اصلی', () => {
  it('اولین عنصر قابل فوکوس سند است و به main اشاره می‌کند', () => {
    const { container } = render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    )

    const skip = screen.getByRole('link', { name: 'پرش به محتوای اصلی' })
    expect(skip.getAttribute('href')).toBe('#main')
    expect(skip.classList.contains('skip-link')).toBe(true)

    const main = container.querySelector('main')
    expect(main?.id).toBe('main')
    // بدون tabindex منفی، مرورگر فوکوس را به main منتقل نمی‌کند و فقط اسکرول
    // می‌شود؛ صفحه‌خوان هم از ابتدای محتوا ادامه نمی‌دهد.
    expect(main?.getAttribute('tabindex')).toBe('-1')

    const focusables = [
      ...container.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      ),
    ]
    expect(focusables[0]).toBe(skip)
  })
})
