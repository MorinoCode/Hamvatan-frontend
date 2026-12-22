import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import { useDetailError, useQueryError } from '@/hooks/useQueryError'
import DetailError from '@/components/DetailError/DetailError'
import ListError from '@/components/ListError/ListError'

type QueryResult = ReturnType<typeof useQuery<unknown>>

let client: QueryClient

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

/** A real React Query result fed into the component under test. */
function WithQuery({
  queryFn,
  children,
}: {
  queryFn: () => Promise<unknown>
  children: (q: QueryResult) => ReactNode
}) {
  const q = useQuery<unknown>({ queryKey: ['item'], queryFn })
  return <>{children(q)}</>
}

function fakeQuery(overrides: Record<string, unknown>): QueryResult {
  return {
    isError: true,
    error: null,
    isPlaceholderData: false,
    isPending: false,
    refetch: vi.fn(),
    ...overrides,
  } as unknown as QueryResult
}

describe('useQueryError classification', () => {
  function classify(error: Error | null, isError = true) {
    return renderHook(() =>
      useQueryError({ isError, error, isPlaceholderData: false, refetch: vi.fn() }),
    ).result.current
  }

  it('flags invalid_cursor and offers to go back to the first page', () => {
    const s = classify(new ApiError('x', { status: 422, code: 'invalid_cursor' }))
    expect(s.isInvalidCursor).toBe(true)
    expect(s.actionLabel).toBe('بازگشت به صفحه اول')
    expect(s.statusMessage).toBe('صفحه نامعتبر است؛ به صفحه اول بازگشتید')
    expect(s.statusDescription).toContain('cursor')
  })

  it('treats other 422 errors as invalid filters and exposes field errors', () => {
    const s = classify(new ApiError('x', { status: 422, fields: { city: 'نامعتبر' } }))
    expect(s.isInvalidCursor).toBe(false)
    expect(s.actionLabel).toBe('تلاش دوباره')
    expect(s.statusMessage).toContain('فیلترها یا جست‌وجو نامعتبر است')
    expect(s.statusDescription).toContain('نامعتبر هستند')
    expect(s.fields).toEqual({ city: 'نامعتبر' })
  })

  it.each([
    [429, { isRateLimit: true }, 'تعداد درخواست‌ها زیاد است', 'محدودیت نرخ درخواست'],
    [404, { isNotFound: true }, 'مورد یافت نشد.', 'وجود ندارد یا حذف شده است'],
    [410, { isGone: true }, 'این مورد منقضی شده است.', 'دیگر قابل نمایش نیست'],
    [502, { isServerError: true }, 'خطای سرور', 'خطای داخلی سرور'],
    [418, {}, 'خطا در بارگذاری.', 'نمی‌توانم داده‌ها را بارگذاری کنم'],
    [undefined, {}, 'خطا در بارگذاری.', 'نمی‌توانم داده‌ها را بارگذاری کنم'],
  ])('maps status %s to flags and Persian messages', (status, flags, message, description) => {
    const s = classify(new ApiError('x', { status }))
    const allFlags = { isRateLimit: false, isNotFound: false, isGone: false, isServerError: false, ...flags }
    expect({
      isRateLimit: s.isRateLimit,
      isNotFound: s.isNotFound,
      isGone: s.isGone,
      isServerError: s.isServerError,
    }).toEqual(allFlags)
    expect(s.statusMessage).toContain(message)
    expect(s.statusDescription).toContain(description)
    expect(s.fields).toEqual({})
  })

  it('uses the message of a plain Error and a generic text when there is no error', () => {
    const network = classify(new Error('Failed to fetch'))
    expect(network.statusMessage).toBe('خطا در بارگذاری.')
    expect(network.statusDescription).toBe('Failed to fetch')
    expect(network.isServerError).toBe(false)
    const none = classify(null, false)
    expect(none.isError).toBe(false)
    expect(none.statusDescription).toBe('خطای ناشناخته. لطفاً دوباره تلاش کنید.')
    expect(none.fields).toEqual({})
  })

  it('useDetailError returns the same classification plus a no-op onNotFound', () => {
    const refetch = vi.fn()
    const { result } = renderHook(() =>
      useDetailError({ isError: true, error: new ApiError('x', { status: 410 }), isPlaceholderData: true, refetch }),
    )
    expect(result.current.isGone).toBe(true)
    expect(result.current.isPlaceholderData).toBe(true)
    expect(result.current.refetch).toBe(refetch)
    expect(() => result.current.onNotFound()).not.toThrow()
  })
})

describe('DetailError', () => {
  it('renders nothing while the query succeeds', async () => {
    render(
      <WithQuery queryFn={() => Promise.resolve({ id: 1 })}>{(q) => <DetailError queryResult={q} />}</WithQuery>,
      { wrapper: Providers },
    )
    await waitFor(() => expect(client.getQueryState(['item'])?.status).toBe('success'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a not-found state with the custom message and back link, without retry', async () => {
    render(
      <WithQuery queryFn={() => Promise.reject(new ApiError('gone', { status: 410 }))}>
        {(q) => (
          <DetailError queryResult={q} notFoundMessage="آگهی پیدا نشد" backLink="/classifieds" backLabel="بازگشت به نیازمندی‌ها" />
        )}
      </WithQuery>,
      { wrapper: Providers },
    )
    const alert = await screen.findByRole('alert')
    expect(screen.getByRole('heading')).toHaveTextContent('یافت نشد')
    expect(alert).toHaveTextContent('آگهی پیدا نشد')
    expect(screen.getByRole('link', { name: 'بازگشت به نیازمندی‌ها' })).toHaveAttribute('href', '/classifieds')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('404 uses the default not-found message and a link home', async () => {
    render(
      <WithQuery queryFn={() => Promise.reject(new ApiError('nf', { status: 404 }))}>
        {(q) => <DetailError queryResult={q} />}
      </WithQuery>,
      { wrapper: Providers },
    )
    expect(await screen.findByText('مورد یافت نشد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بازگشت به صفحه اصلی' })).toHaveAttribute('href', '/')
  })

  it('server errors offer a retry that refetches, and recover once the request succeeds', async () => {
    const queryFn = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new ApiError('boom', { status: 500 }))
      .mockResolvedValueOnce({ id: 1 })
    render(
      <WithQuery queryFn={queryFn}>{(q) => <DetailError queryResult={q} />}</WithQuery>,
      { wrapper: Providers },
    )
    expect(await screen.findByRole('heading')).toHaveTextContent('خطا در بارگذاری')
    expect(screen.getByRole('alert')).toHaveTextContent('خطای داخلی سرور رخ داده است')
    await userEvent.setup().click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    expect(queryFn).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('shows field errors and the rate-limit notice', () => {
    render(
      <DetailError
        queryResult={fakeQuery({ error: new ApiError('x', { status: 429, fields: { id: 'تکراری' } }) })}
      />,
      { wrapper: Providers },
    )
    expect(screen.getByRole('list', { name: 'جزئیات خطا' })).toHaveTextContent('id: تکراری')
    expect(screen.getByText('محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.')).toBeInTheDocument()
  })

  it('disables the retry button and shows progress while the query is pending', () => {
    render(<DetailError queryResult={fakeQuery({ error: new Error('x'), isPending: true })} />, {
      wrapper: Providers,
    })
    expect(screen.getByRole('button', { name: 'در حال تلاش…' })).toBeDisabled()
  })
})

describe('ListError', () => {
  it('renders nothing when there is no error', () => {
    const { container } = render(<ListError queryResult={fakeQuery({ isError: false })} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('retries a failed list request through refetch', async () => {
    const queryFn = vi.fn<() => Promise<unknown>>().mockRejectedValue(new TypeError('Failed to fetch'))
    render(<WithQuery queryFn={queryFn}>{(q) => <ListError queryResult={q} />}</WithQuery>, {
      wrapper: Providers,
    })
    expect(await screen.findByText('Failed to fetch')).toBeInTheDocument()
    expect(screen.getByRole('heading')).toHaveTextContent('مشکلی در بارگذاری پیش آمد')
    await userEvent.setup().click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2))
    expect(screen.queryByText(/محدودیت نرخ/)).not.toBeInTheDocument()
  })

  it('invalid_cursor offers "back to first page" which resets filters when enabled', async () => {
    const onResetFilters = vi.fn()
    const refetch = vi.fn()
    render(
      <ListError
        queryResult={fakeQuery({ error: new ApiError('x', { status: 422, code: 'invalid_cursor' }), refetch })}
        onResetFilters={onResetFilters}
        showResetFilters
      />,
    )
    const buttons = screen.getAllByRole('button', { name: 'بازگشت به صفحه اول' })
    expect(buttons).toHaveLength(2)
    const user = userEvent.setup()
    await user.click(buttons[1])
    expect(onResetFilters).toHaveBeenCalledTimes(1)
    await user.click(buttons[0])
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('does not offer a filter reset unless enabled, and lists field errors', () => {
    render(
      <ListError
        queryResult={fakeQuery({ error: new ApiError('x', { status: 422, code: 'invalid_cursor', fields: { cursor: 'منقضی' } }) })}
        onResetFilters={vi.fn()}
      />,
    )
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('list', { name: 'جزئیات خطا' })).toHaveTextContent('cursor: منقضی')
  })

  it('shows the rate-limit notice and a disabled pending retry', () => {
    render(<ListError queryResult={fakeQuery({ error: new ApiError('x', { status: 429 }), isPending: true })} />)
    expect(screen.getByText('محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'در حال تلاش…' })).toBeDisabled()
  })
})
