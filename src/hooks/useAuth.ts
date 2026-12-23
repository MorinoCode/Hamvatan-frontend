import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/services/apiClient'
import {
  login as loginApi,
  signup as signupApi,
  fetchCurrentUser as fetchMeApi,
  logout as logoutApi,
  verifyTwoFactor as verifyTwoFactorApi,
  stepUp as stepUpApi,
} from '@/services/authService'
import type { AuthResponse, LoginPayload, SignupPayload } from '@/types'

export interface LoginResponse {
  user: {
    id: string
    email: string
    displayName: string
    role: string
    emailVerified: boolean
    createdAt: string
  }
  requires2fa?: boolean
  challengeToken?: string
  expiresIn?: number
}

export const authKeys = {
  me: ['auth', 'me'] as const,
}

export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: fetchMeApi,
    staleTime: 60 * 1000,
    select: (data) => data.user,
  })
}

export function useAuth() {
  const query = useCurrentUser()
  return {
    user: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  }
}

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: LoginPayload): Promise<LoginResponse> => {
      return loginApi(payload)
    },
    onSuccess: (data) => {
      if ('requires2fa' in data) return
      queryClient.setQueryData(authKeys.me, { user: data.user })
      queryClient.invalidateQueries({ queryKey: authKeys.me })
    },
  })
}

export function useSignup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: SignupPayload): Promise<AuthResponse> => {
      return signupApi(payload)
    },
    onSuccess: (data) => {
      queryClient.setQueryData(authKeys.me, { user: data.user })
      queryClient.invalidateQueries({ queryKey: authKeys.me })
    },
  })
}

export function useVerifyTwoFactor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: {
      challengeToken: string
      code: string
    }): Promise<AuthResponse> => verifyTwoFactorApi(payload),
    onSuccess: (data) => queryClient.setQueryData(authKeys.me, { user: data.user }),
  })
}

function clearSensitiveStorage() {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem('ad_request_token')
    sessionStorage.removeItem('listing_token_job')
    sessionStorage.removeItem('listing_token_classified')
  } catch {
    // نادیده‌گرفتن خطای حالت خصوصی مرورگر
  }
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: logoutApi,
    onSettled: () => {
      clearSensitiveStorage()
      queryClient.setQueryData(authKeys.me, { user: null })
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' })
    },
  })
}

export function useStepUp() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: { password: string; code: string }): Promise<{
      ok: boolean
      stepUpMinutes: number
    }> => stepUpApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.me })
    },
  })
}

/**
 * اگر خطای سرور fields داشته باشد، آن‌ها را به شکل Record<string, string> برمی‌گرداند
 * تا در فرم‌ها نمایش داده شود.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.fields) {
    return error.fields as Record<string, string>
  }
  return {}
}