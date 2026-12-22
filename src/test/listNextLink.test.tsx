import { MemoryRouter, useLocation } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Pagination from '@/components/Pagination/Pagination'
import { canonicalPath } from '@/lib/pageHead'

// صفحه‌بندی فهرست‌ها keyset است؛ اگر «بعدی» فقط دکمه بود، خزنده صفحهٔ اول را
// می‌دید و تمام. این تست قفل می‌کند: «بعدی» یک <a rel="next" href="?cursor=…">
// واقعی است (بدون JS همان صفحهٔ بعد در SSR)، با JS همان بارگذاری تدریجی بدون
// ناوبری اجرا می‌شود، و canonical همچنان بدون cursor می‌ماند.

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{`${location.pathname}${location.search}`}</span>
}

function renderPagination(
  url: string,
  props: Partial<React.ComponentProps<typeof Pagination>> = {},
) {
  const onNext = vi.fn()
  const onPrevious = vi.fn()
  const { unmount } = render(
    <MemoryRouter initialEntries={[url]}>
      <Pagination
        page={2}
        hasMore
        hasPrevious
        nextCursor="next-cursor"
        onNext={onNext}
        onPrevious={onPrevious}
        pageSize={10}
        defaultPageSize={10}
        pageSizes={[10, 20]}
        {...props}
      />
      <LocationProbe />
    </MemoryRouter>,
  )
  return { onNext, onPrevious, unmount }
}

describe('لینک خزیدنی صفحهٔ بعد در فهرست‌های keyset', () => {
  it('href واقعی با cursor و حفظ فیلترهای فعلی می‌سازد', () => {
    renderPagination('/jobs?category=it&limit=10')

    const next = screen.getByRole('link', { name: 'بعدی' })
    expect(next.getAttribute('rel')).toBe('next')
    expect(next.getAttribute('aria-disabled')).toBe('false')

    const href = new URL(next.getAttribute('href') ?? '', 'http://local')
    expect(href.pathname).toBe('/jobs')
    expect(href.searchParams.get('cursor')).toBe('next-cursor')
    // فیلتر/اندازهٔ صفحه گم نمی‌شود؛ لینک همان فهرست صفحهٔ بعد است.
    expect(href.searchParams.get('category')).toBe('it')
    expect(href.searchParams.get('limit')).toBe('10')
  })

  it('از صفحهٔ دوم، cursor فعلی را در trail نگه می‌دارد (زنجیرهٔ keyset)', () => {
    renderPagination('/news?category=migration&cursor=current-cursor', { nextCursor: 'third' })

    const href = new URL(screen.getByRole('link', { name: 'بعدی' }).getAttribute('href') ?? '', 'http://local')
    expect(href.searchParams.get('cursor')).toBe('third')
    expect(href.searchParams.get('trail')).toBe('current-cursor')
  })

  it('با JS بدون ناوبری همان بارگذاری تدریجی را اجرا می‌کند', () => {
    const { onNext } = renderPagination('/classifieds?query=sofa')
    const before = screen.getByTestId('location').textContent

    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))

    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledWith('next-cursor')
    // preventDefault: URL عوض نمی‌شود (بارگذاری در همان صفحه انجام می‌شود).
    expect(screen.getByTestId('location').textContent).toBe(before)
  })

  it('کلیک با Ctrl/Cmd/Shift/Alt و کلیک میانی را مهار نمی‌کند (باز شدن در زبانهٔ تازه)', () => {
    // برای این کلیک‌ها رفتار پیش‌فرض مرورگر (باز کردن href در زبانهٔ تازه)
    // باید بماند: نه preventDefault، نه بارگذاری تدریجی.
    for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
      const { onNext, unmount } = renderPagination('/jobs?category=it')
      const next = screen.getByRole('link', { name: 'بعدی' })

      // dispatchEvent مقدار false برمی‌گرداند اگر preventDefault صدا زده شده باشد.
      expect(fireEvent.click(next, { [modifier]: true })).toBe(true)
      expect(onNext).not.toHaveBeenCalled()
      unmount()
    }

    const { onNext, unmount } = renderPagination('/jobs?category=it')
    expect(fireEvent.click(screen.getByRole('link', { name: 'بعدی' }), { button: 1 })).toBe(true)
    expect(onNext).not.toHaveBeenCalled()
    unmount()
  })

  it('کلیک چپ ساده همچنان preventDefault می‌شود', () => {
    const { onNext } = renderPagination('/jobs?category=it')
    const next = screen.getByRole('link', { name: 'بعدی' })

    expect(fireEvent.click(next, { button: 0 })).toBe(false)
    expect(onNext).toHaveBeenCalledWith('next-cursor')
  })

  it('بدون صفحهٔ بعد، لنگر <a> نمی‌سازد و غیرفعال است', () => {
    const { onNext } = renderPagination('/businesses', { hasMore: false, nextCursor: null })

    // کنترل غیرفعال نباید <a> بدون href باشد (خطای crawlable-anchors).
    const next = screen.getByText('بعدی')
    expect(next.closest('a')).toBeNull()
    expect(next).not.toHaveAttribute('href')
    expect(next.getAttribute('aria-disabled')).toBe('true')

    fireEvent.click(next)
    expect(onNext).not.toHaveBeenCalled()
  })

  it('«قبلی» هم لینک واقعی rel=prev با cursor صفحهٔ قبل است', () => {
    renderPagination('/news?category=migration&cursor=c3&trail=c2')

    const prev = screen.getByRole('link', { name: 'قبلی' })
    expect(prev.getAttribute('rel')).toBe('prev')
    expect(prev.getAttribute('aria-disabled')).toBe('false')

    const href = new URL(prev.getAttribute('href') ?? '', 'http://local')
    expect(href.pathname).toBe('/news')
    // آخرین cursor از trail برمی‌گردد و مسیر کوتاه‌تر می‌شود.
    expect(href.searchParams.get('cursor')).toBe('c2')
    expect(href.searchParams.get('trail')).toBeNull()
    expect(href.searchParams.get('category')).toBe('migration')
  })

  it('بازگشت به صفحهٔ اول نشانی تمیز می‌دهد، نه «?» انتهایی', () => {
    renderPagination('/businesses?cursor=c1', { nextCursor: 'c2' })

    // trail خالی است، پس «قبلی» به خود صفحهٔ اول برمی‌گردد (بدون کوئری خالی).
    const prev = screen.getByRole('link', { name: 'قبلی' })
    expect(prev.getAttribute('href')).toBe('/businesses')
  })

  it('صفحهٔ اول «قبلی» بدون href و بدون rel منتشر می‌شود', () => {
    const { onPrevious } = renderPagination('/jobs', { hasPrevious: false })

    const prev = screen.getByText('قبلی')
    expect(prev.closest('a')).toBeNull()
    expect(prev).not.toHaveAttribute('href')
    expect(prev).not.toHaveAttribute('rel')
    expect(prev.getAttribute('aria-disabled')).toBe('true')

    fireEvent.click(prev)
    expect(onPrevious).not.toHaveBeenCalled()
  })

  it('کلیک چپ ساده روی «قبلی» بارگذاری درون‌صفحه‌ای را اجرا می‌کند', () => {
    const { onPrevious } = renderPagination('/jobs?cursor=c2&trail=c1')

    expect(fireEvent.click(screen.getByRole('link', { name: 'قبلی' }), { button: 0 })).toBe(false)
    expect(onPrevious).toHaveBeenCalledTimes(1)
  })

  it('Ctrl/Cmd/Shift/Alt و کلیک میانی روی «قبلی» به لینک واقعی می‌روند', () => {
    for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
      const { onPrevious, unmount } = renderPagination('/jobs?cursor=c2&trail=c1')

      expect(fireEvent.click(screen.getByRole('link', { name: 'قبلی' }), { [modifier]: true })).toBe(true)
      expect(onPrevious).not.toHaveBeenCalled()
      unmount()
    }

    const { onPrevious, unmount } = renderPagination('/jobs?cursor=c2&trail=c1')
    expect(fireEvent.click(screen.getByRole('link', { name: 'قبلی' }), { button: 1 })).toBe(true)
    expect(onPrevious).not.toHaveBeenCalled()
    unmount()
  })

  it('canonical صفحه‌های cursor هنوز همان مسیر بدون cursor است', () => {
    expect(canonicalPath('/jobs?cursor=abc&trail=xyz&category=it')).toBe('/jobs?category=it')
    expect(canonicalPath('/news?cursor=abc')).toBe('/news')
  })
})
