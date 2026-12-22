import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdSlot from '@/components/AdSlot/AdSlot'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import Header from '@/components/Header/Header'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import { InteractiveHoverButton } from '@/components/ui/interactive-hover-button'
import { ApiError } from '@/services/apiClient'
import { useUiStore } from '@/store/uiStore'

vi.mock('@/hooks/useAds', () => ({ useAds: vi.fn() }))
vi.mock('@/hooks/useAdImpression', () => ({ useAdImpression: vi.fn(() => vi.fn()) }))
vi.mock('@/services/adsService', () => ({ trackAdClick: vi.fn() }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }))

import { useAds } from '@/hooks/useAds'

describe('AdSlot: حالت خطا', () => {
  const mockError = (error: Error, extra: Record<string, unknown> = {}) => {
    const refetch = vi.fn()
    vi.mocked(useAds).mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      error,
      isPlaceholderData: false,
      refetch,
      ...extra,
    } as never)
    return refetch
  }

  it('در خطای شبکه قاب هشدار با دکمهٔ تلاش دوباره نشان می‌دهد و جای‌خالی تبلیغ نمی‌گذارد', async () => {
    const refetch = mockError(new ApiError('offline'))
    render(
      <MemoryRouter>
        <AdSlot placement="news-top" className="mine" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert').closest('.ad-slot')).toHaveClass('mine')
    expect(screen.queryByLabelText('جایگاه تبلیغات')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری تبلیغ' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('در خطای سرور (۵xx) دکمهٔ تلاش دوباره نمی‌گذارد', () => {
    mockError(new ApiError('boom', { status: 503 }))
    render(<AdSlot placement="news-top" />)
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('وقتی داده از کش قبلی (placeholder) است دکمهٔ تلاش دوباره نمی‌گذارد', () => {
    mockError(new ApiError('x'), { isPlaceholderData: true })
    render(<AdSlot placement="news-top" />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('FilterDropdown', () => {
  const renderMenu = (ui: React.ReactElement, path = '/news') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
      </MemoryRouter>,
    )
  const linkItems = [
    { key: 'all', label: 'همه', to: '/news' },
    { key: 'life', label: 'زندگی', to: '/news/life', active: true },
  ]

  it('فهرست در ابتدا بسته است و برچسب دکمه دستهٔ فعلی را می‌گوید', () => {
    renderMenu(<FilterDropdown label="دسته‌های خبر" items={linkItems} />)
    const trigger = screen.getByRole('button', { name: 'دسته‌های خبر: زندگی' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(trigger.getAttribute('aria-controls')!)).not.toBeVisible()
  })

  it('بدون گزینهٔ فعال، اولین گزینه را نشان می‌دهد و با فهرست خالی کرش نمی‌کند', () => {
    const { unmount } = renderMenu(
      <FilterDropdown label="دسته" items={[{ key: 'a', label: 'اول', to: '/a' }, { key: 'b', label: 'دوم', to: '/b' }]} />,
    )
    expect(screen.getByRole('button', { name: 'دسته: اول' })).toBeInTheDocument()
    unmount()
    renderMenu(<FilterDropdown label="دسته" items={[]} />)
    expect(screen.getByRole('button', { name: 'دسته:' })).toBeInTheDocument()
  })

  it('باز می‌شود، گزینهٔ فعال aria-current دارد، و کلیک روی لینک ناوبری و بستن می‌کند', async () => {
    const user = userEvent.setup()
    renderMenu(<FilterDropdown label="دسته‌ها" items={linkItems} className="extra" />)
    const trigger = screen.getByRole('button', { name: 'دسته‌ها: زندگی' })
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger.closest('.filter-dropdown')).toHaveClass('is-open', 'extra')
    const nav = screen.getByRole('navigation', { name: 'دسته‌ها' })
    expect(nav).toBeVisible()
    expect(screen.getByRole('link', { name: 'زندگی' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'همه' })).not.toHaveAttribute('aria-current')
    await user.click(screen.getByRole('link', { name: 'همه' }))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(nav).not.toBeVisible()
  })

  it('گزینه‌های بدون لینک onSelect را صدا می‌زنند، فهرست بسته می‌شود و وضعیت pressed درست است', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const items = [
      { key: 'all', label: 'همه', onSelect: vi.fn() },
      { key: 'it', label: 'فناوری', onSelect, active: true },
      { key: 'plain', label: 'بدون کنش' },
    ]
    renderMenu(<FilterDropdown label="دسته" items={items} />)
    const trigger = screen.getByRole('button', { name: 'دسته: فناوری' })
    await user.click(trigger)
    expect(screen.getByRole('button', { name: 'فناوری' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'همه' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'همه' }))
    expect(items[0]!.onSelect).toHaveBeenCalledTimes(1)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'بدون کنش' }))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('Escape فهرست را می‌بندد و فوکوس را به دکمه برمی‌گرداند؛ کلید دیگر نمی‌بندد', async () => {
    const user = userEvent.setup()
    renderMenu(<FilterDropdown label="دسته‌ها" items={linkItems} />)
    const trigger = screen.getByRole('button', { name: 'دسته‌ها: زندگی' })
    await user.click(trigger)
    await user.tab()
    await user.keyboard('a')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('کلیک بیرون فهرست را می‌بندد ولی کلیک داخل فهرست نمی‌بندد', async () => {
    const user = userEvent.setup()
    renderMenu(
      <>
        <p>بیرون</p>
        <FilterDropdown label="دسته‌ها" items={linkItems} />
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'دسته‌ها: زندگی' })
    await user.click(trigger)
    await user.pointer({ keys: '[MouseLeft]', target: screen.getByRole('navigation', { name: 'دسته‌ها' }) })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByText('بیرون'))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('وقتی بسته است به Escape صفحه کاری ندارد', async () => {
    const user = userEvent.setup()
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    renderMenu(<FilterDropdown label="دسته‌ها" items={linkItems} />)
    await user.keyboard('{Escape}')
    expect(outer).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'دسته‌ها: زندگی' })).not.toHaveFocus()
    document.removeEventListener('keydown', outer)
  })
})

describe('Header: منوی موبایل', () => {
  const renderHeader = (path = '/') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Header />
      </MemoryRouter>,
    )
  const burger = () => screen.getByRole('button', { name: 'باز و بسته کردن منو' })
  const mobileNav = () => screen.queryByRole('navigation', { name: 'ناوبری موبایل' })

  afterEach(() => useUiStore.setState({ isMobileMenuOpen: false }))

  it('Escape منو را می‌بندد و فوکوس را به دکمهٔ منو برمی‌گرداند', async () => {
    const user = userEvent.setup()
    renderHeader()
    await user.click(burger())
    expect(mobileNav()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(mobileNav()).not.toBeInTheDocument()
    expect(burger()).toHaveFocus()
    expect(burger()).toHaveAttribute('aria-expanded', 'false')
  })

  it('کلیدهای دیگر منوی باز را نمی‌بندند', async () => {
    const user = userEvent.setup()
    renderHeader()
    await user.click(burger())
    await user.keyboard('a')
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(mobileNav()).toBeInTheDocument()
  })

  it('با بزرگ‌شدن پنجره به دسکتاپ (≥۸۶۰) بسته می‌شود ولی در عرض کم باز می‌ماند', async () => {
    const original = window.innerWidth
    const user = userEvent.setup()
    renderHeader()
    await user.click(burger())
    try {
      window.innerWidth = 500
      act(() => window.dispatchEvent(new Event('resize')))
      expect(mobileNav()).toBeInTheDocument()
      window.innerWidth = 860
      act(() => window.dispatchEvent(new Event('resize')))
      expect(mobileNav()).not.toBeInTheDocument()
    } finally {
      window.innerWidth = original
    }
  })

  it('با تغییر مسیر منوی باز بسته می‌شود', async () => {
    const user = userEvent.setup()
    renderHeader('/')
    await user.click(burger())
    await user.click(screen.getByRole('navigation', { name: 'ناوبری موبایل' }).querySelector('a[href="/news"]')!)
    expect(mobileNav()).not.toBeInTheDocument()
  })

  it('لینک‌های ورود/ثبت آگهی/تبلیغات منوی موبایل هم منو را می‌بندند', async () => {
    const user = userEvent.setup()
    renderHeader()
    for (const name of ['ورود', 'ثبت آگهی', 'تبلیغات']) {
      await user.click(burger())
      const nav = screen.getByRole('navigation', { name: 'ناوبری موبایل' })
      await user.click(Array.from(nav.querySelectorAll('a')).find((a) => a.textContent === name)!)
      expect(mobileNav()).not.toBeInTheDocument()
    }
  })
})

describe('ArrowFillButton', () => {
  let unmountButton = () => {}
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const setup = (props: Partial<React.ComponentProps<typeof ArrowFillButton>> = {}) => {
    const view = render(
      <MemoryRouter>
        <ArrowFillButton to="/jobs" {...props}>
          همهٔ آگهی‌ها
        </ArrowFillButton>
      </MemoryRouter>,
    )
    unmountButton = view.unmount
    return screen.getByRole('link')
  }

  it('لینک مقصد، لحن آبی پیش‌فرض و نسخهٔ پنهان‌شده از صفحه‌خوان را رندر می‌کند', () => {
    const link = setup({ className: 'cta' })
    expect(link).toHaveAttribute('href', '/jobs')
    expect(link).toHaveClass('afb', 'afb--blue', 'cta')
    expect(link).toHaveAttribute('data-pressed', 'false')
    expect(link.querySelector('.afb__label--fill')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('link', { name: 'همهٔ آگهی‌ها' })).toBe(link)
  })

  it('لحن روشن را اعمال می‌کند', () => {
    expect(setup({ tone: 'light' })).toHaveClass('afb--light')
  })

  it('لمس حالت پر را تا ۴۵۰ms پس از رها کردن نگه می‌دارد', () => {
    const link = setup()
    fireEvent.pointerDown(link, { pointerType: 'touch' })
    expect(link).toHaveAttribute('data-pressed', 'true')
    fireEvent.pointerUp(link, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(449))
    expect(link).toHaveAttribute('data-pressed', 'true')
    act(() => vi.advanceTimersByTime(1))
    expect(link).toHaveAttribute('data-pressed', 'false')
  })

  it('لمس دوباره پیش از پایان تایمر، بسته‌شدن قبلی را لغو می‌کند؛ لغو لمس هم رها می‌کند', () => {
    const link = setup()
    fireEvent.pointerDown(link, { pointerType: 'pen' })
    fireEvent.pointerUp(link, { pointerType: 'pen' })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.pointerDown(link, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(300))
    expect(link).toHaveAttribute('data-pressed', 'true')
    fireEvent.pointerCancel(link, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(450))
    expect(link).toHaveAttribute('data-pressed', 'false')
  })

  it('ماوس حالت pressed را عوض نمی‌کند (هاور با CSS است)', () => {
    const link = setup()
    fireEvent.pointerDown(link, { pointerType: 'mouse' })
    expect(link).toHaveAttribute('data-pressed', 'false')
    fireEvent.pointerUp(link, { pointerType: 'mouse' })
    fireEvent.pointerCancel(link, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(450))
    expect(link).toHaveAttribute('data-pressed', 'false')
  })

  it('با unmount تایمر معلق را پاک می‌کند', () => {
    const clear = vi.spyOn(window, 'clearTimeout')
    const link = setup()
    fireEvent.pointerDown(link, { pointerType: 'touch' })
    fireEvent.pointerUp(link, { pointerType: 'touch' })
    unmountButton()
    expect(clear).toHaveBeenCalled()
    clear.mockRestore()
  })
})

describe('InteractiveHoverButton', () => {
  it('دکمهٔ پیش‌فرض: type=button، متن پیش‌فرض و onClick', async () => {
    const onClick = vi.fn()
    render(<InteractiveHoverButton onClick={onClick} className="big" />)
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('ihb', 'big')
    expect(button.querySelector('.ihb__rest')).toHaveTextContent('بیشتر')
    expect(button.querySelector('.ihb__hover')).toHaveTextContent('بیشتر')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('children در حالت عادی و text در حالت هاور نشان داده می‌شود و type submit اعمال می‌شود', () => {
    render(
      <InteractiveHoverButton text="ارسال" type="submit">
        ثبت
      </InteractiveHoverButton>,
    )
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('type', 'submit')
    expect(button.querySelector('.ihb__rest')).toHaveTextContent('ثبت')
    expect(button.querySelector('.ihb__hover')).toHaveTextContent('ارسال')
    expect(button.querySelector('.ihb__hover')).toHaveAttribute('aria-hidden', 'true')
  })

  it('با to لینک داخلی می‌سازد و ref را به آن می‌دهد', async () => {
    const onClick = vi.fn()
    const ref = { current: null as HTMLElement | null }
    render(
      <MemoryRouter>
        <InteractiveHoverButton ref={ref} to="/post-ad" text="برو" onClick={onClick}>
          ثبت آگهی
        </InteractiveHoverButton>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: /ثبت آگهی/ })
    expect(link).toHaveAttribute('href', '/post-ad')
    expect(ref.current).toBe(link)
    await userEvent.click(link)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
