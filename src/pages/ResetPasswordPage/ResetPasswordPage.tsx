import './ResetPasswordPage.css'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { getFieldErrors } from '@/hooks/useAuth'
import { ROUTES } from '@/config/routes'
import { resetPassword } from '@/services/authService'
import FormAlert from '@/components/FormAlert/FormAlert'
import PasswordField from '@/components/PasswordField/PasswordField'
import { AuthBrand } from '@/components/BrandLogo/BrandLogo'

export default function ResetPasswordPage() {
  useDocumentTitle('بازیابی رمز عبور')
  // توکن داخل URL است: noindex/nofollow و no-referrer جلوی ایندکس و نشت آن در Referer را می‌گیرد.
  usePageHead({ title: 'بازیابی رمز عبور', description: 'تعیین رمز عبور تازه برای حساب Hamvatan.se', path: null, robots: 'noindex, nofollow', referrerPolicy: 'no-referrer', type: 'website' })

  const { token: pathToken = '' } = useParams<{ token?: string }>()
  const [searchParams] = useSearchParams()
  const rawToken = pathToken || searchParams.get('token') || ''
  const [token, setToken] = useState(rawToken)
  if (rawToken && rawToken !== token) {
    setToken(rawToken)
  }
  const navigate = useNavigate()

  useEffect(() => {
    if (!rawToken) return
    if (typeof window !== 'undefined' && window.history.replaceState) {
      const cleanPath = pathToken
        ? window.location.pathname.replace(/\/+$/, '').replace(/\/[^/]+$/, '') || '/'
        : window.location.pathname
      window.history.replaceState(window.history.state, '', cleanPath)
    }
  }, [rawToken, pathToken])

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    if (!token) nextErrors.password = 'لینک بازیابی نامعتبر است'
    if (!password) nextErrors.password = 'رمز عبور را وارد کنید'
    else if (password.length < 10) nextErrors.password = 'رمز عبور باید حداقل ۱۰ نویسه باشد'
    if (password !== confirmPassword) nextErrors.confirmPassword = 'رمزها مطابقت ندارند'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    resetPassword({ token, password })
      .then(() => {
        setSubmitting(false)
        navigate(ROUTES.login, { replace: true })
      })
      .catch((error) => {
        setSubmitting(false)
        // خطای ۴۲۲ سیاست رمز (مثلاً «رمز رایج») در fields.password است، نه در message.
        setErrors({ password: getFieldErrors(error).password || error.message || 'لینک بازیابی نامعتبر است' })
      })
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <AuthBrand />
        <div className="auth-card__intro">
          <h1>بازیابی رمز عبور</h1>
          <p>رمز عبور جدید را وارد کنید.</p>
        </div>
        <form className="auth-card__form" onSubmit={handleSubmit} noValidate>
          <FormAlert>{errors.password || errors.confirmPassword}</FormAlert>
          <PasswordField
            id="password"
            label="رمز عبور جدید"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            autoComplete="new-password"
            required
          />
          <PasswordField
            id="confirmPassword"
            label="تأیید رمز عبور جدید"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={errors.confirmPassword}
            autoComplete="new-password"
            required
          />
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={submitting}
          >
            {submitting ? 'در حال تغییر…' : 'تغییر رمز عبور'}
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