/** خطاهای فیلدی سرور: { email: 'ایمیل معتبر نیست' } */
export type FieldErrors = Partial<Record<string, string>>

export interface User {
  id: string | number
  displayName: string
  email: string
  role?: string
  emailVerified?: boolean
  hasPassword?: boolean
  createdAt?: string
}

export interface MeResponse {
  user: User | null
}

export interface AuthResponse {
  user: User
}

export interface LoginPayload {
  email: string
  password: string
}

export interface SignupPayload {
  displayName?: string
  email: string
  password: string
}

export interface AuthProvidersResponse {
  google: { enabled: boolean; clientId: string }
  apple: { enabled: boolean; clientId: string; redirectUri: string }
}

export interface GoogleOAuthPayload {
  idToken: string
  nonce?: string
}

export interface AppleOAuthPayload {
  idToken: string
  nonce?: string
  user?: {
    firstName?: string
    lastName?: string
  }
}
