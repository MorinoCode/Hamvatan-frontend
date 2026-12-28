import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import DetailErrorBoundary from '@/components/DetailErrorBoundary/DetailErrorBoundary'

const base = { isError: true, isPlaceholderData: false }

describe('ListErrorBoundary', () => {
  it('renders children while there is no error or while placeholder data is shown', () => {
    const { rerender } = render(
      <ListErrorBoundary {...base} isError={false} error={null} onRetry={vi.fn()}>
        <p>فهرست</p>
      </ListErrorBoundary>,
    )
    expect(screen.getByText('فهرست')).toBeInTheDocument()
    rerender(
      <ListErrorBoundary {...base} isPlaceholderData error={new ApiError('x', { status: 500 })} onRetry={vi.fn()}>
        <p>فهرست</p>
      </ListErrorBoundary>,
    )
    expect(screen.getByText('فهرست')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    rerender(<ListErrorBoundary {...base} isError={false} error={null} onRetry={vi.fn()} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('invalid_cursor offers "back to first page" and a filter reset button', async () => {
    const onRetry = vi.fn()
    const onResetFilters = vi.fn()
    render(
      <ListErrorBoundary
        {...base}
        error={new ApiError('bad', { status: 422, code: 'invalid_cursor' })}
        onRetry={onRetry}
        onResetFilters={onResetFilters}
        showResetFilters
      />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('صفحه نامعتبر است؛ به صفحه اول بازگشتید')
    expect(screen.getByText(/شناسهٔ صفحه \(cursor\) نامعتبر است/)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'بازگشت به صفحه اول و تلاش دوباره' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'بازنشانی فیلترها' }))
    expect(onResetFilters).toHaveBeenCalledTimes(1)
  })

  it('hides the filter reset button unless explicitly enabled', () => {
    render(
      <ListErrorBoundary
        {...base}
        error={new ApiError('bad', { status: 422, code: 'invalid_cursor' })}
        onRetry={vi.fn()}
        onResetFilters={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: 'بازنشانی فیلترها' })).not.toBeInTheDocument()
  })

  it('other 422 errors show the invalid-filter message and field errors', () => {
    render(
      <ListErrorBoundary
        {...base}
        error={new ApiError('bad', { status: 422, fields: { q: 'خیلی کوتاه است' } })}
        onRetry={vi.fn()}
        onResetFilters={vi.fn()}
        showResetFilters
      />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('فیلترها یا جست‌وجو نامعتبر است')
    expect(screen.getByText('مقادیر ارسال‌شده برای فیلتر یا جست‌وجو نامعتبر هستند.')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'جزئیات خطا' })
    expect(list).toHaveTextContent('q: خیلی کوتاه است')
    expect(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری فهرست' })).toHaveTextContent('تلاش دوباره')
    expect(screen.queryByRole('button', { name: 'بازنشانی فیلترها' })).not.toBeInTheDocument()
  })

  it.each([
    [429, 'تعداد درخواست‌ها زیاد است', 'محدودیت نرخ درخواست اعمال شده'],
    [404, 'فهرست یافت نشد.', 'فهرست درخواستی وجود ندارد.'],
    [503, 'خطای سرور؛ لطفاً بعداً تلاش کنید.', 'خطای داخلی سرور رخ داده است'],
    [400, 'خطا در بارگذاری فهرست.', 'نمی‌توانم آیتم‌ها را بارگذاری کنم'],
    [undefined, 'خطا در بارگذاری فهرست.', 'نمی‌توانم آیتم‌ها را بارگذاری کنم'],
  ])('classifies HTTP status %s', (status, title, desc) => {
    render(<ListErrorBoundary {...base} error={new ApiError('x', { status })} onRetry={vi.fn()} />)
    expect(screen.getByRole('heading')).toHaveTextContent(title)
    expect(screen.getByRole('alert')).toHaveTextContent(desc)
    expect(screen.queryByText('محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.') !== null).toBe(status === 429)
  })

  it('shows the raw message of a non-API error, and a generic message when error is missing', () => {
    const { rerender } = render(
      <ListErrorBoundary {...base} error={new TypeError('Failed to fetch')} onRetry={vi.fn()} />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('خطا در بارگذاری فهرست.')
    expect(screen.getByText('Failed to fetch')).toBeInTheDocument()
    rerender(<ListErrorBoundary {...base} error={null} onRetry={vi.fn()} />)
    expect(screen.getByText('خطای ناشناخته. لطفاً دوباره تلاش کنید.')).toBeInTheDocument()
  })

  it('custom title and description override the situational text', () => {
    render(
      <ListErrorBoundary
        {...base}
        error={new ApiError('x', { status: 500 })}
        onRetry={vi.fn()}
        title="عنوان سفارشی"
        description="توضیح سفارشی"
      />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('عنوان سفارشی')
    expect(screen.getByText('توضیح سفارشی')).toBeInTheDocument()
    expect(screen.queryByText(/خطای داخلی سرور/)).not.toBeInTheDocument()
  })
})

describe('DetailErrorBoundary', () => {
  it('renders children (or nothing) when there is no visible error', () => {
    const { rerender, container } = render(
      <DetailErrorBoundary {...base} isError={false} error={null} onRetry={vi.fn()}>
        <p>جزئیات</p>
      </DetailErrorBoundary>,
    )
    expect(screen.getByText('جزئیات')).toBeInTheDocument()
    rerender(<DetailErrorBoundary {...base} isPlaceholderData error={new Error('x')} onRetry={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it.each([404, 410])('delegates %s to onNotFound and renders nothing', (status) => {
    const onNotFound = vi.fn()
    const { container } = render(
      <DetailErrorBoundary {...base} error={new ApiError('x', { status })} onRetry={vi.fn()} onNotFound={onNotFound} />,
    )
    expect(onNotFound).toHaveBeenCalled()
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    [410, 'این آگهی منقضی شده است', 'این آگهی منقضی شده و دیگر قابل نمایش نیست', 'تلاش دوباره'],
    [404, 'این مورد یافت نشد.', 'مورد درخواستی وجود ندارد یا حذف شده است.', 'تلاش دوباره'],
    [422, 'درخواست نامعتبر است.', 'پارامترهای درخواست نامعتبر هستند.', 'تلاش دوباره'],
    [429, 'تعداد درخواست‌ها زیاد است', 'محدودیت نرخ درخواست اعمال شده', 'تلاش دوباره'],
    [500, 'خطای سرور؛ لطفاً بعداً تلاش کنید.', 'خطای داخلی سرور رخ داده است', 'تلاش دوباره'],
    [403, 'خطا در بارگذاری جزئیات.', 'نمی‌توانم جزئیات را بارگذاری کنم', 'تلاش دوباره'],
    [undefined, 'خطا در بارگذاری جزئیات.', 'نمی‌توانم جزئیات را بارگذاری کنم', 'تلاش دوباره'],
  ])('classifies HTTP status %s and labels the action accordingly', async (status, title, desc, label) => {
    const onRetry = vi.fn()
    render(<DetailErrorBoundary {...base} error={new ApiError('x', { status })} onRetry={onRetry} />)
    expect(screen.getByRole('heading')).toHaveTextContent(title)
    expect(screen.getByRole('alert')).toHaveTextContent(desc)
    const button = screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری جزئیات' })
    expect(button).toHaveTextContent(label)
    await userEvent.setup().click(button)
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.') !== null).toBe(status === 429)
  })

  it('lists validation field errors', () => {
    render(
      <DetailErrorBoundary
        {...base}
        error={new ApiError('x', { status: 422, fields: { id: 'شناسه نامعتبر' } })}
        onRetry={vi.fn()}
      />,
    )
    expect(screen.getByRole('list', { name: 'جزئیات خطا' })).toHaveTextContent('id: شناسه نامعتبر')
  })

  it('falls back to the raw message for non-API errors and a generic text without an error', () => {
    const { rerender } = render(
      <DetailErrorBoundary {...base} error={new Error('شبکه قطع است')} onRetry={vi.fn()} />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('خطا در بارگذاری جزئیات.')
    expect(screen.getByText('شبکه قطع است')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    rerender(<DetailErrorBoundary {...base} error={null} onRetry={vi.fn()} />)
    expect(screen.getByText('خطای ناشناخته. لطفاً دوباره تلاش کنید.')).toBeInTheDocument()
  })

  it('custom title and description override the situational text', () => {
    render(
      <DetailErrorBoundary {...base} error={new ApiError('x', { status: 500 })} onRetry={vi.fn()} title="ت" description="د" />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('ت')
    expect(screen.getByText('د')).toBeInTheDocument()
  })
})

describe('ErrorBoundary reporting and retry', () => {
  function Boom(): never {
    throw new Error('boom')
  }

  let consoleError: ReturnType<typeof vi.spyOn>
  const originalLocation = window.location

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
    vi.unstubAllEnvs()
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
    delete (window as unknown as { reportError?: unknown }).reportError
  })

  it('in development logs the error with component info', () => {
    vi.stubEnv('DEV', true)
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('مشکلی پیش آمد')
    expect(consoleError).toHaveBeenCalledWith(
      'خطای رندر:',
      expect.objectContaining({ message: 'boom' }),
      expect.objectContaining({ componentStack: expect.any(String) }),
    )
  })

  it('in production logs the component stack and forwards to window.reportError when defined', () => {
    vi.stubEnv('DEV', false)
    const reportError = vi.fn()
    ;(window as unknown as { reportError: unknown }).reportError = reportError
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(consoleError).toHaveBeenCalledWith('خطای رندر (تولید):', expect.objectContaining({ message: 'boom' }), expect.any(String))
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'boom' }),
      expect.objectContaining({ componentStack: expect.any(String) }),
    )
  })

  it('in production without a reporter still shows the fallback UI', () => {
    vi.stubEnv('DEV', false)
    delete (window as unknown as { reportError?: unknown }).reportError
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(consoleError).toHaveBeenCalledWith('خطای رندر (تولید):', expect.anything(), expect.any(String))
  })

  it('retry clears the error state and re-renders children when location is unavailable', async () => {
    Object.defineProperty(window, 'location', { configurable: true, value: undefined })
    let shouldThrow = true
    function Flaky() {
      if (shouldThrow) throw new Error('flaky')
      return <p>بازیابی شد</p>
    }
    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    )
    shouldThrow = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری بخش' }))
    expect(screen.getByText('بازیابی شد')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('retry reloads once with a cache-busting parameter for chunk load errors and keeps existing query', async () => {
    let replaced = ''
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        href: 'http://localhost/news?q=x',
        replace(url: string) {
          replaced = url
        },
        reload: vi.fn(),
      },
    })
    function ChunkBoom(): never {
      throw new Error('Failed to fetch dynamically imported module /chunk.js')
    }
    vi.spyOn(Date, 'now').mockReturnValue(12345)
    render(
      <ErrorBoundary>
        <ChunkBoom />
      </ErrorBoundary>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری بخش' }))
    expect(replaced).toBe('http://localhost/news?q=x&_cb=12345')
    vi.mocked(Date.now).mockRestore()
  })
})
