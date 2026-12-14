import './ForgotPasswordPage.css'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/config/routes'
import { forgotPassword } from '@/services/authService'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'

export default function ForgotPasswordPage() {
  useDocumentTitle('فراموشی رمز عبور')

  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    if (!email.trim()) nextErrors.email = 'ایمیل را وارد کنید'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    forgotPassword({ email: email.trim() })
      .then(() => {
        setSubmitting(false)
        setSent(true)
      })
      .catch((error) => {
        setSubmitting(false)
        setErrors({ email: error.message || 'خطا در ارسال درخواست' })
      })
  }

  if (sent) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-card__brand">
            <span className="auth-card__logo" aria-hidden="true">T</span>
            <div>
              <strong>Hamvatan.se</strong>
              <span>فراموشی رمز عبور</span>
            </div>
          </div>
          <div className="auth-card__intro">
            <h1>ایمیل بازیابی ارسال شد</h1>
            <p>
              اگر این ایمیل در سیستم باشد، لینک بازیابی رمز عبور به آن ارسال شد.
              لطفاً صندوق ورودی خود را بررسی کنید.
            </p>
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
            <span>فراموشی رمز عبور</span>
          </div>
        </div>
        <div className="auth-card__intro">
          <h1>فراموشی رمز عبور</h1>
          <p>ایمیل خود را وارد کنید تا لینک بازیابی به آن ارسال شود.</p>
        </div>
        <form className="auth-card__form" onSubmit={handleSubmit} noValidate>
          <FormAlert>{errors.email}</FormAlert>
          <FormField
            id="email"
            label="ایمیل"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
            autoComplete="email"
            dir="ltr"
            required
          />
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={submitting}
          >
            {submitting ? 'در حال ارسال…' : 'ارسال لینک بازیابی'}
          </button>
        </form>
        <div className="auth-card__footer">
          <p className="auth-card__note">
            {'دارید رمز؟ '}
            <Link to={ROUTES.login} className="link">ورود به سایت</Link>
          </p>
        </div>
      </div>
    </div>
  )
}