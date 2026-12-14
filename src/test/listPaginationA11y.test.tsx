import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import Pagination from '@/components/Pagination/Pagination'

// «بعدی» محتوا را جایگزین می‌کند، نه اینکه صفحه را عوض کند. بدون اعلام و بدون
// جابه‌جایی فوکوس، کاربر کیبورد/صفحه‌خوان بعد از کلیک هیچ بازخوردی نمی‌گیرد و در
// پایین فهرست تازه می‌ماند. این تست‌ها قفل می‌کنند: ناحیهٔ status متن را اعلام
// می‌کند و بعد از رسیدن داده، فوکوس/اسکرول به ابتدای نتایج می‌رود.

const scrollIntoView: Mock = vi.fn()

beforeEach(() => {
  scrollIntoView.mockReset()
  // jsdom پیاده‌سازی ندارد؛ وجود نداشتنش هم در کد با typeof سنجیده می‌شود.
  Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView
})

type Props = Partial<React.ComponentProps<typeof Pagination>>

function ui(props: Props = {}) {
  return (
    <MemoryRouter initialEntries={['/jobs?limit=10']}>
      <>
        <Pagination
          page={2}
          hasMore
          hasPrevious
          nextCursor="next-cursor"
          onNext={() => {}}
          onPrevious={() => {}}
          pageSize={10}
          defaultPageSize={10}
          {...props}
        />
        <div id="results" tabIndex={-1}>
          <a href="/jobs/first">اولین کارت صفحه</a>
        </div>
      </>
    </MemoryRouter>
  )
}

const statusText = () => screen.getByRole('status').textContent
const results = () => document.getElementById('results')

describe('اعلام نتیجه و مدیریت فوکوس در صفحه‌بندی keyset', () => {
  it('ناحیهٔ status صفحهٔ جاری و بارگذاری را اعلام می‌کند', () => {
    const { rerender } = render(ui({ page: 2, busy: false }))

    // role=status یعنی aria-live=polite؛ atomic متن کامل را می‌خواند.
    const region = screen.getByRole('status')
    expect(region.getAttribute('aria-atomic')).toBe('true')
    expect(statusText()).toBe('صفحه 2')

    rerender(ui({ page: 3, busy: true }))
    expect(statusText()).toBe('در حال بارگذاری صفحهٔ 3…')

    rerender(ui({ page: 3, busy: false }))
    expect(statusText()).toBe('صفحه 3')
  })

  it('بعد از رسیدن داده، فوکوس و اسکرول به ابتدای نتایج می‌رود', () => {
    const { rerender } = render(ui({ page: 2, busy: false, resultsId: 'results' }))

    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    // حین بارگذاری کاربر را از جای خود بلند نمی‌کنیم؛ فقط اعلام می‌کنیم.
    rerender(ui({ page: 3, busy: true, resultsId: 'results' }))
    expect(document.activeElement).not.toBe(results())
    expect(scrollIntoView).not.toHaveBeenCalled()

    rerender(ui({ page: 3, busy: false, resultsId: 'results' }))
    expect(document.activeElement).toBe(results())
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.calls[0][0]).toMatchObject({ block: 'start' })
  })

  it('اگر اسکرول نرم شروع نشود، به پرش فوری برمی‌گردد تا کاربر پایین فهرست نماند', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(ui({ page: 2, busy: false, resultsId: 'results' }))
      // محیطی که `behavior: smooth` را بی‌صدا نادیده می‌گیرد: نه جابه‌جایی
      // اسکرول، نه رسیدن به ابتدای نتایج.
      vi.spyOn(results() as HTMLElement, 'getBoundingClientRect').mockReturnValue({
        top: -900,
        bottom: 0,
        left: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect)

      fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
      rerender(ui({ page: 3, busy: false, resultsId: 'results' }))
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      expect(scrollIntoView.mock.calls[0][0]).toMatchObject({ block: 'start', behavior: 'smooth' })

      vi.advanceTimersByTime(250)
      expect(scrollIntoView).toHaveBeenCalledTimes(2)
      expect(scrollIntoView.mock.calls[1][0]).toMatchObject({ block: 'start', behavior: 'auto' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('«قبلی» هم بعد از بارگذاری فوکوس را به نتایج برمی‌گرداند', () => {
    const { rerender } = render(ui({ page: 2, busy: false, resultsId: 'results' }))

    fireEvent.click(screen.getByRole('link', { name: 'قبلی' }))
    rerender(ui({ page: 1, busy: false, resultsId: 'results' }))

    expect(document.activeElement).toBe(results())
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('باز کردن لینک در زبانهٔ تازه فوکوس این صفحه را جابه‌جا نمی‌کند', () => {
    const { rerender } = render(ui({ page: 2, busy: false, resultsId: 'results' }))
    const before = document.activeElement

    // Ctrl/Cmd/Shift/Alt و کلیک میانی مسیر لینک واقعی‌اند، نه بارگذاری درون‌صفحه.
    for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
      fireEvent.click(screen.getByRole('link', { name: 'بعدی' }), { [modifier]: true })
    }
    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }), { button: 1 })

    rerender(ui({ page: 3, busy: false, resultsId: 'results' }))
    expect(document.activeElement).toBe(before)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('با یک صفحه و انتخابگر اندازه، نوار دیده می‌شود ولی لینک ناوبری ندارد', () => {
    // قاعدهٔ مشترک: انتخابگر ۲۰/۵۰ در همهٔ فهرست‌ها دیده می‌شود؛ با یک صفحه،
    // «قبلی/بعدی» چیزی برای ناوبری ندارند و رندر نمی‌شوند.
    render(ui({ page: 1, hasMore: false, hasPrevious: false, onPageSizeChange: () => {} }))

    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.getByRole('status').textContent).toBe('صفحه 1')
    expect(screen.queryByText('بعدی')).not.toBeInTheDocument()
    expect(screen.queryByText('قبلی')).not.toBeInTheDocument()
  })

  it('بدون انتخاب‌گر و بدون ناوبری، نوار اصلاً رندر نمی‌شود', () => {
    const { container } = render(ui({ page: 1, hasMore: false, hasPrevious: false }))

    expect(container.querySelector('nav.pagination')).not.toBeInTheDocument()
  })

  it('بدون ظرف نتایج، فوکوس روی خودِ ناحیهٔ اعلام می‌نشیند', () => {
    const { rerender } = render(ui({ page: 2, busy: false }))

    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    rerender(ui({ page: 3, busy: false }))

    expect(document.activeElement).toBe(screen.getByRole('status'))
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })
})
