import { MemoryRouter, Link, Route, Routes } from 'react-router-dom'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import Layout from '@/components/Layout/Layout'

// چت و فوتر (که کوئری شبکه دارد) موضوع این تست نیستند؛ فقط قالب واقعی
// (هدر + main + مرز خطای مسیر) سنجیده می‌شود.
vi.mock('@/components/ChatWidget/ChatWidget', () => ({ default: () => null }))
vi.mock('@/components/Footer/Footer', () => ({ default: () => null }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }))

function Boom(): never {
  throw new Error('کارت جزئیات نتوانست رندر شود')
}

function Healthy() {
  return (
    <>
      <p>محتوای سالم</p>
      <Link to="/boom">رفتن به صفحهٔ خراب</Link>
    </>
  )
}

function ui(initialEntry = '/ok') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/ok" element={<Healthy />} />
          <Route path="/news" element={<p>صفحهٔ اخبار</p>} />
          <Route path="/boom" element={<Boom />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

// React خطای رندر را در کنسول گزارش می‌کند؛ تست عمداً خطا می‌سازد.
let consoleError: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  // هوک بازگشت اسکرول در هر ناوبری scrollTo صدا می‌زند؛ jsdom پیاده‌سازیش ندارد.
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
})

afterEach(() => {
  consoleError.mockRestore()
})

describe('مرز خطای هر مسیر', () => {
  it('خطای یک صفحه فقط ناحیهٔ محتوا را قربانی می‌کند، نه هدر/قالب', () => {
    ui()
    fireEvent.click(screen.getByRole('link', { name: 'رفتن به صفحهٔ خراب' }))

    expect(screen.getByText('مشکلی پیش آمد')).toBeInTheDocument()
    // قالب زنده است: هدر، لینک پرش و main سر جایشان هستند.
    const nav = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    expect(within(nav).getByRole('link', { name: 'اخبار سوئد' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'پرش به محتوای اصلی' })).toBeInTheDocument()
    expect(document.getElementById('main')).toBeInTheDocument()
  })

  it('با رفتن به مسیر تازه، خطا پاک می‌شود و صفحهٔ بعدی رندر می‌شود', () => {
    ui()
    fireEvent.click(screen.getByRole('link', { name: 'رفتن به صفحهٔ خراب' }))
    expect(screen.getByText('مشکلی پیش آمد')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    fireEvent.click(within(nav).getByRole('link', { name: 'اخبار سوئد' }))

    expect(screen.queryByText('مشکلی پیش آمد')).not.toBeInTheDocument()
    expect(screen.getByText('صفحهٔ اخبار')).toBeInTheDocument()
  })

  it('ورود مستقیم به مسیر خراب هم کل قالب را سفید نمی‌کند', () => {
    ui('/boom')

    expect(screen.getByText('مشکلی پیش آمد')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    expect(within(nav).getByRole('link', { name: 'اخبار سوئد' })).toBeInTheDocument()
  })

  it('دکمهٔ تلاش دوباره onReset را صدا می‌زند و بدون ریلود صفحه دوباره رندر می‌کند', () => {
    let shouldFail = true
    const onReset = vi.fn(() => {
      shouldFail = false
    })
    function Flaky() {
      if (shouldFail) throw new Error('خطای موقت رندر')
      return <p>بازیابی موفق</p>
    }

    render(
      <ErrorBoundary onReset={onReset}>
        <Flaky />
      </ErrorBoundary>,
    )

    expect(screen.getByText('مشکلی پیش آمد')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری بخش' }))
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(screen.getByText('بازیابی موفق')).toBeInTheDocument()
  })
})
