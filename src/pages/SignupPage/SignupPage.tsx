import './SignupPage.css'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { useAuth, useSignup, getFieldErrors } from '@/hooks/useAuth'
import { safeRedirectTarget } from '@/lib/safeRedirect'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'
import SocialAuthButtons from '@/components/SocialAuthButtons/SocialAuthButtons'
import { AuthBrand } from '@/components/BrandLogo/BrandLogo'

interface LocationState {
  from?: string
}

export default function SignupPage() {
  useDocumentTitle('ثبت‌نام')
  usePageHead({ title: 'ثبت‌نام', description: 'ساخت حساب کاربری در هم‌وطن.', path: null, noindex: true })

  const { user, isLoading } = useAuth()
  const signup = useSignup()
  const navigate = useNavigate()
  const location = useLocation()
  const rawFrom = (location.state as LocationState | null)?.from
  const redirectTo = rawFrom ? safeRedirectTarget(rawFrom, ROUTES.account) : ROUTES.account

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!isLoading && user) {
      navigate(redirectTo, { replace: true })
    }
  }, [isLoading, user, navigate, redirectTo])

  if (!isLoading && user) {
    return null
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    if (!email.trim()) nextErrors.email = 'ایمیل را وارد کنید'
    if (!password) nextErrors.password = 'رمز عبور را وارد کنید'
    if (password && password.length < 10) nextErrors.password = 'رمز عبور باید حداقل ۱۰ نویسه باشد'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    signup.mutate(
      { email: email.trim(), password },
      {
        onSuccess: () => {
          navigate(redirectTo, { replace: true })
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
        <AuthBrand />

        <div className="signup-card__intro">
          <h1>ثبت‌نام</h1>
          <p>
            {redirectTo === ROUTES.postAd
              ? 'برای ثبت آگهی و مدیریت آن از داخل پروفایل، یک حساب کاربری بسازید.'
              : 'برای ثبت آگهی و مدیریت آگهی‌های خود یک حساب بسازید.'}
          </p>
        </div>

        <SocialAuthButtons mode="signup" redirectTo={redirectTo} />

        <form className="signup-card__form" onSubmit={handleSubmit} noValidate>
          <FormAlert>{signup.error?.message}</FormAlert>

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

          <p className="password-hint">
            با ثبت‌نام،{' '}
            <Link to={ROUTES.terms} className="link">قوانین و مقررات استفاده</Link>
            {' و '}
            <Link to={ROUTES.privacy} className="link">سیاست حریم خصوصی</Link>
            {' هم‌وطن را می‌پذیرید.'}
          </p>

          <button type="submit" className="btn btn--primary btn--block" disabled={signup.isPending}>
            {signup.isPending && <span className="btn__spinner" aria-hidden="true" />}
            {signup.isPending ? 'در حال ثبت‌نام…' : 'ثبت‌نام'}
          </button>
        </form>

        <div className="signup-card__footer">
          <p className="signup-card__note">
            {'حساب کاربری دارید؟ '}
            <Link to={ROUTES.login} state={rawFrom ? { from: redirectTo } : undefined} className="link">
              ورود به سایت
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
