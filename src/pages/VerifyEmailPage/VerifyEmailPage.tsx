import './VerifyEmailPage.css'
import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/config/routes'
import { verifyEmail, resendVerification } from '@/services/authService'

export default function VerifyEmailPage() {
  useDocumentTitle('تأیید ایمیل')

  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const navigate = useNavigate()

  const [verified, setVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!token) {
      setError('تو تأیید نامعتبر است')
      return
    }
    setVerifying(true)
    verifyEmail({ token })
      .then(() => {
        setVerifying(false)
        setVerified(true)
      })
      .catch((err) => {
        setVerifying(false)
        setError(err.message || 'تأیید ایمیل با خطا مواجه شد')
      })
  }, [token])

  const handleResend = () => {
    setResending(true)
    resendVerification()
      .then(() => setResending(false))
      .catch(() => setResending(false))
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
              onClick={() => navigate(ROUTES.login, { replace: true })}
            >
              ورود به سایت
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
          <p>{verifying ? 'در حال تأیید…' : 'لطفاً منتظر بمانید…'}</p>
        </div>
        {error && (
          <div className="auth-card__error" role="alert">
            {error}
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? 'در حال ارسال…' : 'ارسال دوباره لینک تأیید'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}