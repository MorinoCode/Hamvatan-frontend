import './VerifyEmailPage.css'
import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { authKeys, useAuth } from '@/hooks/useAuth'
import { verifyEmail, resendVerification } from '@/services/authService'

export default function VerifyEmailPage() {
  useDocumentTitle('تأیید ایمیل')
  // توکن داخل URL است: noindex و no-referrer جلوی ایندکس و نشت آن در Referer را می‌گیرد.
  usePageHead({ title: 'تأیید ایمیل', description: 'تأیید ایمیل حساب کاربری Hamvatan.se', noindex: true, referrerPolicy: 'no-referrer', type: 'website' })

  const { token: pathToken = '' } = useParams<{ token?: string }>()
  const [searchParams] = useSearchParams()
  const token = pathToken || searchParams.get('token') || ''
  const navigate = useNavigate()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const [verified, setVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!token) {
      setError('توکن تأیید نامعتبر است')
      return
    }
    setVerifying(true)
    setError(null)
    verifyEmail({ token })
      .then(() => {
        setVerifying(false)
        setVerified(true)
        // emailVerified کاربر واردشده در کش /me کهنه است.
        void queryClient.invalidateQueries({ queryKey: authKeys.me })
      })
      .catch((err) => {
        setVerifying(false)
        setError(err.message || 'تأیید ایمیل با خطا مواجه شد')
      })
  }, [token, queryClient])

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
          <div className="auth-card__brand">
            <span className="auth-card__logo" aria-hidden="true">T</span>
            <div>
              <strong>Hamvatan.se</strong>
              <span>تأیید ایمیل</span>
            </div>
          </div>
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
        <div className="auth-card__brand">
          <span className="auth-card__logo" aria-hidden="true">T</span>
          <div>
            <strong>Hamvatan.se</strong>
            <span>تأیید ایمیل</span>
          </div>
        </div>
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