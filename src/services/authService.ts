import { apiClient } from '@/services/apiClient'
import type {
  AppleOAuthPayload,
  AuthProvidersResponse,
  AuthResponse,
  GoogleOAuthPayload,
  LoginPayload,
  MeResponse,
  SignupPayload,
} from '@/types'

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

export interface ResetPasswordPayload {
  token: string
  password: string
}

export interface VerifyEmailPayload {
  token: string
}

export interface ForgotPasswordPayload {
  email: string
}

export interface TwoFactorVerifyPayload {
  challengeToken: string
  code: string
}

export interface TwoFactorDisablePayload {
  password?: string
  code: string
}

export interface StepUpPayload {
  password: string
  code: string
}

export interface DeleteAccountPayload {
  password?: string
  confirm?: boolean
  code?: string
}

/**
 * احراز هویت سایت عمومی (همان نشست بک‌اند: کوکی HttpOnly، resposta JSON).
 * همه فراخوانی‌ها با credentials=true هستند تا کوکی نشست ارسال شود.
 */
export function login(payload: LoginPayload): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>('/auth/login', payload)
}

export function signup(payload: SignupPayload): Promise<AuthResponse> {
  return apiClient.post<AuthResponse>('/auth/signup', payload)
}

export function fetchAuthProviders(): Promise<AuthProvidersResponse> {
  return apiClient.get<AuthProvidersResponse>('/auth/providers')
}

export function loginWithGoogle(payload: GoogleOAuthPayload): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>('/auth/oauth/google', payload)
}

export function loginWithApple(payload: AppleOAuthPayload): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>('/auth/oauth/apple', payload)
}

export function fetchCurrentUser(): Promise<MeResponse> {
  return apiClient.get<MeResponse>('/auth/me')
}

export function logout(): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>('/auth/logout')
}

export function verifyTwoFactor(payload: TwoFactorVerifyPayload): Promise<AuthResponse> {
  return apiClient.post<AuthResponse>('/auth/2fa/verify', payload)
}

export function fetchTwoFactorStatus(): Promise<{ enabled: boolean }> {
  return apiClient.get('/auth/2fa/status')
}

export function setupTwoFactor(): Promise<{
  secret: string
  otpauthUrl: string
  qrDataUrl: string
  recoveryCodes: string[]
}> {
  return apiClient.post('/auth/2fa/setup')
}

export function enableTwoFactor(code: string): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>('/auth/2fa/enable', { code })
}

export function disableTwoFactor(payload: TwoFactorDisablePayload): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>('/auth/2fa/disable', payload)
}

export function stepUp(payload: StepUpPayload): Promise<{
  ok: boolean
  stepUpMinutes: number
}> {
  return apiClient.post<{ ok: boolean; stepUpMinutes: number }>('/auth/step-up', payload)
}

export function forgotPassword(payload: ForgotPasswordPayload): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>('/auth/forgot-password', payload)
}

export function resetPassword(payload: ResetPasswordPayload): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>('/auth/reset-password', payload)
}

export function verifyEmail(payload: VerifyEmailPayload): Promise<{ ok: boolean; emailVerified: boolean }> {
  return apiClient.post<{ ok: boolean; emailVerified: boolean }>('/auth/verify-email', payload)
}

export function resendVerification(): Promise<{ ok: boolean; alreadyVerified: boolean }> {
  return apiClient.post<{ ok: boolean; alreadyVerified: boolean }>('/auth/resend-verification')
}

export function deleteAccount(payload: DeleteAccountPayload): Promise<{ ok: boolean }> {
  return apiClient.delete<{ ok: boolean }>('/auth/account', { data: payload })
}

export function updateProfile(payload: { displayName: string }): Promise<AuthResponse> {
  return apiClient.patch<AuthResponse>('/auth/profile', payload)
}

export function changePassword(payload: {
  currentPassword?: string
  newPassword: string
  code?: string
}): Promise<{ ok: boolean; revokedOtherSessions: number; user: AuthResponse['user'] }> {
  return apiClient.post('/auth/change-password', payload)
}

export function logoutAllDevices(keepCurrent = true): Promise<{ ok: boolean; revokedCount: number }> {
  return apiClient.post('/auth/logout-all', { keepCurrent })
}

export function exportAccountData(): Promise<Record<string, unknown>> {
  return apiClient.get<Record<string, unknown>>('/auth/export')
}