import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Header from '@/components/Header/Header'
import { useUiStore } from '@/store/uiStore'

const authState = vi.hoisted(() => ({ user: null as { id: string } | null }))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: authState.user, isLoading: false }),
}))

function renderHeader(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Header />
    </MemoryRouter>,
  )
}

describe('Header: دکمه‌های اصلی و منوی موبایل', () => {
  beforeEach(() => {
    authState.user = null
  })
  afterEach(() => useUiStore.setState({ isMobileMenuOpen: false }))

  it('لینک‌های «ورود» و «حساب من» فعلاً در هدر نمایش داده نمی‌شوند', () => {
    const { unmount } = renderHeader()
    expect(screen.queryByRole('link', { name: 'ورود' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'حساب من' })).not.toBeInTheDocument()
    unmount()

    authState.user = { id: 'u1' }
    renderHeader()
    expect(screen.queryByRole('link', { name: 'ورود' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'حساب من' })).not.toBeInTheDocument()
  })

  it('«ثبت آگهی» به /post-ad و «تبلیغات» به /advertise می‌رود', () => {
    renderHeader()
    expect(screen.getByRole('link', { name: 'ثبت آگهی' })).toHaveAttribute('href', '/post-ad')
    expect(screen.getByRole('link', { name: 'تبلیغات' })).toHaveAttribute('href', '/advertise')
  })

  it('لینک «خانه» به / می‌رود و فقط در صفحهٔ اصلی فعال است', () => {
    const { unmount } = renderHeader('/')
    const nav = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    const home = within(nav).getByRole('link', { name: 'خانه' })
    expect(home).toHaveAttribute('href', '/')
    expect(home).toHaveClass('header__link--active')
    unmount()

    renderHeader('/jobs')
    const navJobs = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    expect(within(navJobs).getByRole('link', { name: 'خانه' })).not.toHaveClass('header__link--active')
  })

  it('Escape وقتی منوی موبایل باز است آن را می‌بندد و فوکوس را به دکمهٔ منو می‌دهد', () => {
    renderHeader()
    const burger = screen.getByRole('button', { name: 'باز و بسته کردن منو' })
    fireEvent.click(burger)
    expect(screen.getByRole('navigation', { name: 'ناوبری موبایل' })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('navigation', { name: 'ناوبری موبایل' })).not.toBeInTheDocument()
    expect(burger).toHaveFocus()
  })

  it('Escape وقتی منو بسته است فوکوس فعلی را جابه‌جا نمی‌کند', () => {
    renderHeader()
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(outside).toHaveFocus()
    outside.remove()
  })

  it('کشوی موبایل: لینک‌های احراز هویت مخفی هستند و کلیک روی لینک کشو را می‌بندد', () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'باز و بسته کردن منو' }))
    const drawer = screen.getByRole('navigation', { name: 'ناوبری موبایل' })

    expect(within(drawer).queryByRole('link', { name: 'ورود' })).not.toBeInTheDocument()
    expect(within(drawer).queryByRole('link', { name: 'حساب من' })).not.toBeInTheDocument()
    fireEvent.click(within(drawer).getByRole('link', { name: 'ثبت آگهی' }))
    expect(screen.queryByRole('navigation', { name: 'ناوبری موبایل' })).not.toBeInTheDocument()
  })
})
