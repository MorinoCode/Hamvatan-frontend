import './LoginPage.css'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { AuthBrand } from '@/components/BrandLogo/BrandLogo'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { useAuth, useLogin, useVerifyTwoFactor, getFieldErrors } from '@/hooks/useAuth'
import { safeRedirectTarget } from '@/lib/safeRedirect'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'
import SocialAuthButtons from '@/components/SocialAuthButtons/SocialAuthButtons'

interface LocationState {
  from?: string
}

export default function LoginPage() {
  useDocumentTitle('ورود به سایت')
  usePageHead({ title: 'ورود به سایت', description: 'ورود به حساب کاربری هم‌وطن.', path: null, noindex: true })

  const { user, isLoading } = useAuth()
  const login = useLogin()
  const verify = useVerifyTwoFactor()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = safeRedirectTarget((location.state as LocationState | null)?.from)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [challengeToken, setChallengeToken] = useState<string | null>(null)
  const [code, setCode] = useState('')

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
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (data) => {
          if ('requires2fa' in data) {
            setChallengeToken(data.challengeToken ?? null)
            return
          }
          navigate(redirectTo, { replace: true })
        },
        onError: (error) => {
          const fieldErrors = getFieldErrors(error)
          setErrors((prev) => ({ ...prev, ...fieldErrors }))
        },
      },
    )
  }

  const handleVerify = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = code.trim()
    if (trimmed.length < 6 || trimmed.length > 20) {
      setErrors({ code: 'کد ۶ رقمی یا کد بازیابی را وارد کنید' })
      return
    }
    setErrors({})
    verify.mutate(
      { challengeToken: challengeToken!, code: trimmed },
      { onSuccess: () => navigate(redirectTo, { replace: true }) },
    )
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <AuthBrand />

        <div className="login-card__intro">
          <h1>ورود</h1>
          <p>
            {redirectTo === ROUTES.postAd
              ? 'برای ثبت آگهی ابتدا وارد حساب کاربری خود شوید یا یک حساب جدید بسازید.'
              : 'برای ثبت آگهی و مدیریت آگهی‌های خود وارد شوید.'}
          </p>
        </div>

        {challengeToken ? (
          <form className="login-card__form" onSubmit={handleVerify} noValidate>
            <FormAlert>{verify.error?.message}</FormAlert>
            <p className="muted">
              رمز عبور درست بود. کد ۶ رقمی برنامه احراز هویت را وارد کنید یا یکی از کدهای بازیابی
              یک‌بارمصرف را بزنید.
            </p>
            <FormField
              id="2fa-code"
              label="کد تأیید دو مرحله‌ای"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              error={errors.code}
              autoComplete="one-time-code"
              dir="ltr"
              required
            />
            <button type="submit" className="btn btn--primary btn--block" disabled={verify.isPending}>
              {verify.isPending && <span className="btn__spinner" aria-hidden="true" />}
              {verify.isPending ? 'در حال بررسی…' : 'تأیید و ورود'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => {
                setChallengeToken(null)
                setCode('')
                verify.reset()
              }}
            >
              بازگشت
            </button>
          </form>
        ) : (
          <>
            <SocialAuthButtons
              mode="login"
              redirectTo={redirectTo}
              onRequiresTwoFactor={(token) => setChallengeToken(token)}
            />
            <form className="login-card__form" onSubmit={handleSubmit} noValidate>
            <FormAlert>{login.error?.message}</FormAlert>

            <FormField
              id="email"
              label="ایمیل"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
              autoComplete="username"
              dir="ltr"
              required
            />

            <PasswordField
              id="password"
              label="رمز عبور"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
              autoComplete="current-password"
              required
            />

            <button type="submit" className="btn btn--primary btn--block" disabled={login.isPending}>
              {login.isPending && <span className="btn__spinner" aria-hidden="true" />}
              {login.isPending ? 'در حال ورود…' : 'ورود به سایت'}
            </button>
          </form>
          </>
        )}

        <div className="login-card__footer">
          <p className="login-card__note">
            {'نمی‌توانید وارد شوید؟ '}
            <Link to={ROUTES.forgotPassword} className="link">
              فراموشی رمز عبور
            </Link>
          </p>
          <p className="login-card__note">
            {'هنوز حساب ندارید؟ '}
            <Link
              to={ROUTES.signup}
              state={redirectTo !== ROUTES.home ? { from: redirectTo } : undefined}
              className="link"
            >
              ثبت‌نام
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}