import './VerifyEmailPage.css'
import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { authKeys, useAuth } from '@/hooks/useAuth'
import { verifyEmail, resendVerification } from '@/services/authService'
import { AuthBrand } from '@/components/BrandLogo/BrandLogo'

export default function VerifyEmailPage() {
  useDocumentTitle('تأیید ایمیل')
  // توکن داخل URL است: noindex و no-referrer جلوی ایندکس و نشت آن در Referer را می‌گیرد.
  usePageHead({ title: 'تأیید ایمیل', description: 'تأیید ایمیل حساب کاربری Hamvatan.se', path: null, noindex: true, referrerPolicy: 'no-referrer', type: 'website' })

  const { token: pathToken = '' } = useParams<{ token?: string }>()
  const [searchParams] = useSearchParams()
  const rawToken = pathToken || searchParams.get('token') || ''
  const [token] = useState(rawToken)
  const navigate = useNavigate()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!rawToken) return
    if (typeof window !== 'undefined' && window.history.replaceState) {
      const cleanPath = pathToken
        ? window.location.pathname.replace(/\/+$/, '').replace(/\/[^/]+$/, '') || '/'
        : window.location.pathname
      window.history.replaceState(window.history.state, '', cleanPath)
    }
  }, [rawToken, pathToken])

  const [verified, setVerified] = useState(false)
  const [verifying, setVerifying] = useState(() => Boolean(rawToken))
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let active = true
    verifyEmail({ token })
      .then(() => {
        if (!active) return
        setVerifying(false)
        setVerified(true)
        // emailVerified کاربر واردشده در کش /me کهنه است.
        void queryClient.invalidateQueries({ queryKey: authKeys.me })
      })
      .catch((err) => {
        if (!active) return
        setVerifying(false)
        setFetchError(err.message || 'تأیید ایمیل با خطا مواجه شد')
      })
    return () => {
      active = false
    }
  }, [token, queryClient])

  const error = !token ? 'توکن تأیید نامعتبر است' : fetchError

  const handleResend = () => {
    setResending(true)
    setResendMessage(null)
    resendVerification()
      .then((res) => {
        setResending(false)
        setResendMessage(
          res.alreadyVerified ? 'ایمیل شما قبلاً تأیید شده است.' : 'لینک تأیید دوباره ارسال شد.',
        )
      })
      .catch((err) => {
        setResending(false)
        setResendMessage(err?.message || 'برای ارسال دوباره باید وارد حساب کاربری شده باشید.')
      })
  }

  if (verified) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <AuthBrand />
          <div className="auth-card__intro">
            <h1>ایمیل تأیید شد</h1>
            <p>حساب شما با موفقیت فعال شد.</p>
          </div>
          <div className="auth-card__actions">
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => navigate(user ? ROUTES.account : ROUTES.login, { replace: true })}
            >
              {user ? 'رفتن به حساب کاربری' : 'ورود به سایت'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <AuthBrand />
        <div className="auth-card__intro">
          <h1>تأیید ایمیل</h1>
          <p>{verifying ? 'در حال تأیید…' : error ? 'نتیجهٔ تأیید ایمیل' : 'لطفاً منتظر بمانید…'}</p>
        </div>
        {error && (
          <div className="auth-card__error" role="alert">
            <p>{error}</p>
            {user && (
              <button
                type="button"
                className="btn btn--ghost btn--block"
                onClick={handleResend}
                disabled={resending}
              >
                {resending ? 'در حال ارسال…' : 'ارسال دوباره لینک تأیید'}
              </button>
            )}
            {resendMessage && <p className="muted">{resendMessage}</p>}
          </div>
        )}
      </div>
    </div>
  )
}