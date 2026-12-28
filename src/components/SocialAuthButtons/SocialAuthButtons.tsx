import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppleAuth, useAuthProviders, useGoogleAuth } from '@/hooks/useAuth'
import { requestAppleIdToken, requestGoogleIdToken } from '@/lib/socialAuthClient'
import FormAlert from '@/components/FormAlert/FormAlert'
import './SocialAuthButtons.css'

interface SocialAuthButtonsProps {
  mode: 'login' | 'signup'
  redirectTo: string
  onRequiresTwoFactor?: (challengeToken: string) => void
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.55-5.17 3.55-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.46 2.2-1.2 2.97-.77.81-2.02 1.43-3.12 1.35-.14-1.1.4-2.25 1.13-2.98.78-.81 2.09-1.41 3.19-1.34ZM20.73 17.07c-.5 1.13-.74 1.63-1.38 2.63-.9 1.37-2.16 3.08-3.73 3.1-1.39.02-1.75-.91-3.64-.9-1.89.01-2.29.92-3.68.9-1.57-.02-2.77-1.56-3.67-2.93C2.12 16.05 1.86 11.56 3.4 9.2c1.1-1.69 2.83-2.68 4.46-2.68 1.66 0 2.71.92 4.08.92 1.33 0 2.15-.92 4.07-.92 1.45 0 2.99.79 4.08 2.15-3.59 1.97-3 7.1.64 8.4Z" />
    </svg>
  )
}

export default function SocialAuthButtons({
  mode,
  redirectTo,
  onRequiresTwoFactor,
}: SocialAuthButtonsProps) {
  const navigate = useNavigate()
  const { data: providers } = useAuthProviders()
  const googleAuth = useGoogleAuth()
  const appleAuth = useAppleAuth()

  const [activeProvider, setActiveProvider] = useState<'google' | 'apple' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const actionVerb = mode === 'signup' ? 'ثبت‌نام' : 'ورود'
  const busy = activeProvider !== null || googleAuth.isPending || appleAuth.isPending

  async function handleGoogle() {
    setError(null)
    if (!providers?.google.enabled || !providers.google.clientId) {
      setError('ورود با گوگل هنوز در تنظیمات سرور (GOOGLE_CLIENT_ID) فعال نشده است.')
      return
    }
    setActiveProvider('google')
    try {
      const { idToken, nonce } = await requestGoogleIdToken(providers.google.clientId)
      const data = await googleAuth.mutateAsync({ idToken, nonce })
      if ('requires2fa' in data && data.challengeToken) {
        onRequiresTwoFactor?.(data.challengeToken)
        return
      }
      navigate(redirectTo, { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'ورود با گوگل انجام نشد.')
    } finally {
      setActiveProvider(null)
    }
  }

  async function handleApple() {
    setError(null)
    if (!providers?.apple.enabled || !providers.apple.clientId) {
      setError('ورود با اپل هنوز در تنظیمات سرور (APPLE_CLIENT_ID) فعال نشده است.')
      return
    }
    setActiveProvider('apple')
    try {
      const payload = await requestAppleIdToken(providers.apple.clientId, providers.apple.redirectUri)
      const data = await appleAuth.mutateAsync(payload)
      if ('requires2fa' in data && data.challengeToken) {
        onRequiresTwoFactor?.(data.challengeToken)
        return
      }
      navigate(redirectTo, { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'ورود با اپل انجام نشد.')
    } finally {
      setActiveProvider(null)
    }
  }

  return (
    <div className="social-auth">
      {error && <FormAlert>{error}</FormAlert>}

      <div className="social-auth__buttons">
        <button
          type="button"
          className="social-auth__btn social-auth__btn--apple"
          disabled={busy}
          onClick={() => void handleApple()}
        >
          <AppleIcon />
          <span>{activeProvider === 'apple' ? 'در حال اتصال به اپل…' : `${actionVerb} با اپل`}</span>
        </button>

        <button
          type="button"
          className="social-auth__btn social-auth__btn--google"
          disabled={busy}
          onClick={() => void handleGoogle()}
        >
          <GoogleIcon />
          <span>{activeProvider === 'google' ? 'در حال اتصال به گوگل…' : `${actionVerb} با گوگل`}</span>
        </button>
      </div>

      <div className="social-auth__divider" role="separator">
        <span>یا با ایمیل</span>
      </div>
    </div>
  )
}
