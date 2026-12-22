import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  signup: vi.fn(),
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
  verifyTwoFactor: vi.fn(),
  stepUp: vi.fn(),
}))
vi.mock('@/services/authService', () => auth)

import { ApiError } from '@/services/apiClient'
import {
  authKeys,
  getFieldErrors,
  useAuth,
  useCurrentUser,
  useLogin,
  useLogout,
  useSignup,
  useStepUp,
  useVerifyTwoFactor,
} from '@/hooks/useAuth'

const user = { id: 'u1', email: 'a@b.se', displayName: 'A' }
let client: QueryClient

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.clearAllMocks()
})

describe('useCurrentUser / useAuth', () => {
  it('selects the user out of the /auth/me response', async () => {
    auth.fetchCurrentUser.mockResolvedValue({ user })
    const { result } = renderHook(() => useCurrentUser(), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual(user))
  })

  it('useAuth reports loading, then the user', async () => {
    auth.fetchCurrentUser.mockResolvedValue({ user })
    const { result } = renderHook(() => useAuth(), { wrapper })
    expect(result.current.isLoading).toBe(true)
    expect(result.current.user).toBeNull()
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.user).toEqual(user)
    expect(result.current.isError).toBe(false)
  })

  it('useAuth exposes isError and a null user when the request fails', async () => {
    auth.fetchCurrentUser.mockRejectedValue(new Error('x'))
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.user).toBeNull()
  })
})

describe('mutations', () => {
  it('useLogin caches the user on success', async () => {
    auth.fetchCurrentUser.mockResolvedValue({ user })
    auth.login.mockResolvedValue({ user })
    const { result } = renderHook(() => useLogin(), { wrapper })
    await act(() => result.current.mutateAsync({ email: 'a', password: 'b' } as never))
    expect(auth.login).toHaveBeenCalledWith({ email: 'a', password: 'b' })
    expect(client.getQueryData(authKeys.me)).toEqual({ user })
  })

  it('useLogin does not cache a user when 2FA is required', async () => {
    auth.login.mockResolvedValue({ requires2fa: true, challengeToken: 'ct', user: null })
    const { result } = renderHook(() => useLogin(), { wrapper })
    await act(() => result.current.mutateAsync({ email: 'a', password: 'b' } as never))
    expect(client.getQueryData(authKeys.me)).toBeUndefined()
  })

  it('useSignup caches the new user', async () => {
    auth.fetchCurrentUser.mockResolvedValue({ user })
    auth.signup.mockResolvedValue({ user })
    const { result } = renderHook(() => useSignup(), { wrapper })
    await act(() => result.current.mutateAsync({ email: 'a' } as never))
    expect(auth.signup).toHaveBeenCalledWith({ email: 'a' })
    expect(client.getQueryData(authKeys.me)).toEqual({ user })
  })

  it('useVerifyTwoFactor sends the challenge and caches the user', async () => {
    auth.verifyTwoFactor.mockResolvedValue({ user })
    const { result } = renderHook(() => useVerifyTwoFactor(), { wrapper })
    await act(() => result.current.mutateAsync({ challengeToken: 'ct', code: '123456' }))
    expect(auth.verifyTwoFactor).toHaveBeenCalledWith({ challengeToken: 'ct', code: '123456' })
    expect(client.getQueryData(authKeys.me)).toEqual({ user })
  })

  it('useLogout nulls the user and drops non-auth cached queries', async () => {
    auth.logout.mockResolvedValue({ ok: true })
    client.setQueryData(authKeys.me, { user })
    client.setQueryData(['saved', 'alerts'], [1])
    const { result } = renderHook(() => useLogout(), { wrapper })
    await act(() => result.current.mutateAsync())
    expect(client.getQueryData(authKeys.me)).toEqual({ user: null })
    expect(client.getQueryData(['saved', 'alerts'])).toBeUndefined()
  })

  it('useStepUp posts the credentials and invalidates the me query', async () => {
    auth.stepUp.mockResolvedValue({ ok: true, stepUpMinutes: 10 })
    client.setQueryData(authKeys.me, { user })
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useStepUp(), { wrapper })
    await act(() => result.current.mutateAsync({ password: 'pw', code: '1' }))
    expect(auth.stepUp).toHaveBeenCalledWith({ password: 'pw', code: '1' })
    expect(spy).toHaveBeenCalledWith({ queryKey: authKeys.me })
  })
})

describe('getFieldErrors', () => {
  it('returns server field errors from an ApiError', () => {
    const error = new ApiError('bad', { status: 422, fields: { email: 'taken' } })
    expect(getFieldErrors(error)).toEqual({ email: 'taken' })
  })

  it('returns an empty object for ApiError without fields and for other errors', () => {
    expect(getFieldErrors(new ApiError('bad', { status: 500 }))).toEqual({})
    expect(getFieldErrors(new Error('x'))).toEqual({})
    expect(getFieldErrors(null)).toEqual({})
  })
})

afterEach(() => client.clear())
