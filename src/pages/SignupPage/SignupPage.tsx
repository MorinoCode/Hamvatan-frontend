import './SignupPage.css'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/config/routes'
import { useSignup, getFieldErrors } from '@/hooks/useAuth'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'

export default function SignupPage() {
  useDocumentTitle('ثبت‌نام')

  const signup = useSignup()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    if (!displayName.trim()) nextErrors.displayName = 'نام نمایشی را وارد کنید'
    if (displayName.trim().length < 2) nextErrors.displayName = 'نام باید حداقل ۲ نویسه باشد'
    if (!email.trim()) nextErrors.email = 'ایمیل را وارد کنید'
    if (!password) nextErrors.password = 'رمز عبور را وارد کنید'
    if (password.length < 10) nextErrors.password = 'رمز عبور باید حداقل ۱۰ نویسه باشد'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    signup.mutate(
      { displayName: displayName.trim(), email: email.trim(), password },
      {
        onSuccess: () => {
          navigate(ROUTES.account, { replace: true })
        },
        onError: (error) => {
          const fieldErrors = getFieldErrors(error)
          setErrors((prev) => ({ ...prev, ...fieldErrors }))
        },
      },
    )
  }

  return (
    <div className="signup-page">
      <div className="signup-card">
        <div className="signup-card__brand">
          <span className="signup-card__logo" aria-hidden="true">
            T
          </span>
          <div>
            <strong>Hamvatan.se</strong>
            <span>ثبت‌نام کاربر جدید</span>
          </div>
        </div>

        <div className="signup-card__intro">
          <h1>ثبت‌نام</h1>
          <p>برای ثبت آگهی و مدیریت محتوای خود یک حساب بسازید.</p>
        </div>

        <form className="signup-card__form" onSubmit={handleSubmit} noValidate>
          <FormAlert>{signup.error?.message}</FormAlert>

          <FormField
            id="displayName"
            label="نام نمایشی"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            error={errors.displayName}
            autoComplete="name"
            required
            maxLength={60}
          />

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

          <PasswordField
            id="password"
            label="رمز عبور"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            autoComplete="new-password"
            required
          />

          <p className="password-hint">
            رمز عبور باید حداقل ۱۰ نویسه باشد و شامل حرف، عدد و غیررایج باشد.
          </p>

          <button type="submit" className="btn btn--primary btn--block" disabled={signup.isPending}>
            {signup.isPending && <span className="btn__spinner" aria-hidden="true" />}
            {signup.isPending ? 'در حال ثبت‌نام…' : 'ثبت‌نام'}
          </button>
        </form>

        <div className="signup-card__footer">
          <p className="signup-card__note">
            {'دارید حساب؟ '}
            <Link to={ROUTES.login} className="link">
              ورود به سایت
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}