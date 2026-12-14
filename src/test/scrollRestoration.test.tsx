import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollRestoration } from '@/hooks/useScrollRestoration'

// قرارداد: رفتن به مسیر تازه از بالای صفحه شروع می‌شود، اما Back/Forward
// همان جایی برمی‌گردد که کاربر بوده. این تست با ناوبری واقعی تاریخچه
// (createMemoryRouter + navigate(-1)/(1)) رفتار را قفل می‌کند، نه با صدا زدن
// دستی اسکرول.

let scrollYValue = 0
const scrollTo = vi.fn()

function setScrollY(y: number): void {
  scrollYValue = y
  fireEvent.scroll(window)
}

function Screen({ name }: { name: string }) {
  useScrollRestoration()
  return (
    <div>
      <h1>{name}</h1>
      <Link to="/detail">رفتن به جزئیات</Link>
      <Link to="/list?cursor=b">صفحهٔ بعدی فهرست</Link>
    </div>
  )
}

function setup(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: '/list', element: <Screen name="فهرست" /> },
      { path: '/detail', element: <Screen name="جزئیات" /> },
    ],
    { initialEntries: [initialEntry] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const flush = () => act(async () => {})

beforeEach(() => {
  scrollYValue = 0
  scrollTo.mockReset()
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => scrollYValue,
  })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 3000,
  })
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo
})

describe('بازیابی موقعیت اسکرول در ناوبری', () => {
  it('اولین بارگذاری خودش اسکرول را جابه‌جا نمی‌کند', async () => {
    setup('/list')
    await flush()

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('رفتن به صفحهٔ جزئیات از بالای صفحه شروع می‌شود', async () => {
    setup('/list')
    setScrollY(1200)

    fireEvent.click(screen.getByRole('link', { name: 'رفتن به جزئیات' }))
    await flush()

    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('Back به همان موقعیت فهرست برمی‌گردد، نه بالای صفحه', async () => {
    const router = setup('/list')
    setScrollY(1200)

    fireEvent.click(screen.getByRole('link', { name: 'رفتن به جزئیات' }))
    await flush()
    setScrollY(320)

    scrollTo.mockReset()
    await act(async () => {
      await router.navigate(-1)
    })

    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 1200, behavior: 'instant' })
  })

  it('Forward هم موقعیت همان ورودی تاریخچه را برمی‌گرداند', async () => {
    const router = setup('/list')
    setScrollY(1200)
    fireEvent.click(screen.getByRole('link', { name: 'رفتن به جزئیات' }))
    await flush()
    setScrollY(320)
    await act(async () => {
      await router.navigate(-1)
    })

    scrollTo.mockReset()
    await act(async () => {
      await router.navigate(1)
    })

    expect(scrollTo).toHaveBeenCalledWith({ top: 320, behavior: 'instant' })
  })

  it('اصلاح کوئری در همان صفحه (صفحه‌بندی درون‌صفحه‌ای) اسکرول را صفر نمی‌کند', async () => {
    setup('/list')
    setScrollY(900)

    fireEvent.click(screen.getByRole('link', { name: 'صفحهٔ بعدی فهرست' }))
    await flush()

    // صفحه‌بندی خودش بعد از رسیدن داده فوکوس/اسکرول نتایج را مدیریت می‌کند.
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('موقعیت ذخیره‌شده به ارتفاع سند فعلی محدود می‌شود', async () => {
    const router = setup('/list')
    setScrollY(2900)

    fireEvent.click(screen.getByRole('link', { name: 'رفتن به جزئیات' }))
    await flush()

    // صفحهٔ مقصد کوتاه‌تر است؛ اسکرول از سقف سند بیرون نمی‌زند.
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 900,
    })
    scrollTo.mockReset()
    await act(async () => {
      await router.navigate(-1)
    })

    expect(scrollTo).toHaveBeenCalledWith({ top: 100, behavior: 'instant' })
  })
})
