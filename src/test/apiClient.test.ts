import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const state: {
    reject?: (error: unknown) => Promise<never>
    ok?: (response: unknown) => unknown
  } = {}
  const client = {
    defaults: {} as { baseURL?: string },
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    interceptors: {
      request: {
        use: vi.fn(),
      },
      response: {
        use: (ok: (response: unknown) => unknown, reject: (error: unknown) => Promise<never>) => {
          state.ok = ok
          state.reject = reject
        },
      },
    },
  }
  return { state, client }
})

vi.mock('axios', () => ({
  default: { create: () => mocks.client },
}))

import { ApiError, apiClient, isCanceledError, setApiBaseUrl } from '@/services/apiClient'

const reject = (error: unknown) => mocks.state.reject!(error)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.client.get.mockResolvedValue({ data: { ok: true } })
  mocks.client.post.mockResolvedValue({ data: { created: true } })
  mocks.client.patch.mockResolvedValue({ data: { patched: true } })
})

describe('apiClient helpers', () => {
  it('بدنهٔ پاسخ را برمی‌گرداند', async () => {
    await expect(apiClient.get('/a')).resolves.toEqual({ ok: true })
    await expect(apiClient.post('/b', { x: 1 })).resolves.toEqual({ created: true })
    expect(mocks.client.post).toHaveBeenCalledWith('/b', { x: 1 }, undefined)
    await expect(apiClient.patch('/c', { y: 2 })).resolves.toEqual({ patched: true })
    expect(mocks.client.patch).toHaveBeenCalledWith('/c', { y: 2 }, undefined)
  })

  it('interceptor پاسخ موفق را دست‌نخورده برمی‌گرداند', () => {
    const response = { data: { ok: true } }
    expect(mocks.state.ok!(response)).toBe(response)
  })

  it('setApiBaseUrl آدرس پایه را عوض می‌کند', () => {
    setApiBaseUrl('http://127.0.0.1:3000/api')
    expect(mocks.client.defaults.baseURL).toBe('http://127.0.0.1:3000/api')
  })
})

describe('toApiError via interceptor', () => {
  it('پیام و فیلدهای سرور را نگه می‌دارد', async () => {
    const error = { response: { status: 422, data: { message: 'خطای فرم', code: 'invalid', fields: { a: 'b' }, details: { d: 1 } } } }
    const apiError = await reject(error).catch((e) => e)
    expect(apiError).toBeInstanceOf(ApiError)
    expect(apiError).toMatchObject({ status: 422, code: 'invalid', fields: { a: 'b' }, details: { d: 1 } })
  })

  it('بدون پیام سرور، پیام وضعیت و بدون پاسخ، پیام شبکه می‌سازد', async () => {
    expect(await reject({ response: { status: 500 } }).catch((e) => e)).toMatchObject({
      message: 'خطای سرور (500)',
      status: 500,
    })
    expect(await reject(new Error('boom')).catch((e) => e)).toMatchObject({
      message: 'ارتباط با سرور برقرار نشد',
    })
  })

  it('خطای ApiError موجود را همان‌طور برمی‌گرداند', async () => {
    const existing = new ApiError('خودم')
    await expect(reject(existing).catch((e) => e)).resolves.toBe(existing)
  })

  it('قطع درخواست را به پیام لغو تبدیل می‌کند', async () => {
    const canceled = Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' })
    expect(await reject(canceled).catch((e) => e)).toMatchObject({ message: 'درخواست لغو شد', code: 'canceled' })
  })
})

describe('isCanceledError', () => {
  it('همهٔ شکل‌های قطع را می‌شناسد', () => {
    expect(isCanceledError(new ApiError('x', { code: 'canceled' }))).toBe(true)
    expect(isCanceledError({ __CANCEL__: true })).toBe(true)
    expect(isCanceledError({ code: 'ERR_CANCELED' })).toBe(true)
    expect(isCanceledError({ name: 'CanceledError' })).toBe(true)
    expect(isCanceledError({ name: 'AbortError' })).toBe(true)
  })

  it('خطاهای دیگر را رد می‌کند', () => {
    expect(isCanceledError(new ApiError('x'))).toBe(false)
    expect(isCanceledError(null)).toBe(false)
    expect(isCanceledError('x')).toBe(false)
    expect(isCanceledError({})).toBe(false)
  })
})
