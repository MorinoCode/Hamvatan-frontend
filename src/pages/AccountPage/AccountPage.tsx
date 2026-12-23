import './AccountPage.css'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { useAuth, useLogout } from '@/hooks/useAuth'
import {
  disableTwoFactor,
  enableTwoFactor,
  fetchTwoFactorStatus,
  resendVerification,
  setupTwoFactor,
} from '@/services/authService'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'

export default function AccountPage() {
  useDocumentTitle('حساب کاربری')
  usePageHead({
    title: 'حساب کاربری',
    description: 'مدیریت حساب کاربری و ورود دومرحله‌ای در Hamvatan.se',
    noindex: true,
    type: 'website',
  })

  const { user, isLoading, isError } = useAuth()
  const logout = useLogout()
  const navigate = useNavigate()

  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean | undefined>(undefined)
  const [twoFactorStatusError, setTwoFactorStatusError] = useState<string | null>(null)
  const [setupLoading, setSetupLoading] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [setupError, setSetupError] = useState<string | null>(null)
  const [enableLoading, setEnableLoading] = useState(false)
  const [enableCode, setEnableCode] = useState('')
  const [disableLoading, setDisableLoading] = useState(false)
  const [disablePassword, setDisablePassword] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [resendingVerification, setResendingVerification] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    setTwoFactorStatusError(null)
    fetchTwoFactorStatus()
      .then((res) => {
        if (active) {
          setTwoFactorStatusError(null)
          setTwoFactorEnabled(res.enabled)
        }
      })
      .catch(() => {
        if (active) {
          setTwoFactorStatusError('دریافت وضعیت ورود دومرحله‌ای ممکن نشد؛ صفحه را تازه کنید.')
        }
      })
    return () => {
      active = false
    }
  }, [user])

  if (isLoading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <div className="account-card__header">
            <span className="account-card__logo" aria-hidden="true">T</span>
            <div>
              <strong>Hamvatan.se</strong>
              <span>حساب کاربری</span>
            </div>
          </div>
          <div className="account-card__loading">در حال بارگذاری…</div>
        </div>
      </div>
    )
  }

  if (isError || !user) {
    return (
      <div className="account-page">
        <div className="account-card">
          <div className="account-card__header">
            <span className="account-card__logo" aria-hidden="true">T</span>
            <div>
              <strong>Hamvatan.se</strong>
              <span>حساب کاربری</span>
            </div>
          </div>
          <div className="account-card__intro">
            <h1>ورود به حساب کاربری</h1>
            <p>برای دسترسی به حساب کاربری باید وارد شوید.</p>
          </div>
          <div className="account-card__actions">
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
    <div className="account-page">
      <div className="account-card">
        <div className="account-card__header">
          <span className="account-card__logo" aria-hidden="true">T</span>
          <div>
            <strong>Hamvatan.se</strong>
            <span>حساب کاربری</span>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              logout.mutate(undefined, { onSuccess: () => navigate(ROUTES.home, { replace: true }) })
            }}
          >
            خروج از حساب
          </button>
        </div>

        <div className="account-card__intro">
          <h1>{user.displayName}</h1>
          <p>{user.email}</p>
          <p className="meta">
            نقش: {user.role ?? 'کاربر'} •
            تایید ایمیل: {user.emailVerified ? 'بله' : 'خیر'}
          </p>
          {!user.emailVerified && (
            <div className="account-card__verify">
              <button
                type="button"
                className="btn btn--ghost"
                disabled={resendingVerification}
                onClick={() => {
                  setResendingVerification(true)
                  setVerificationMessage(null)
                  resendVerification()
                    .then((res) => {
                      setResendingVerification(false)
                      setVerificationMessage(
                        res.alreadyVerified ? 'ایمیل شما قبلاً تأیید شده است.' : 'لینک تأیید ایمیل ارسال شد.',
                      )
                    })
                    .catch((err) => {
                      setResendingVerification(false)
                      setVerificationMessage(err?.message || 'ارسال لینک تأیید ممکن نشد.')
                    })
                }}
              >
                {resendingVerification ? 'در حال ارسال…' : 'ارسال لینک تأیید ایمیل'}
              </button>
              {verificationMessage && <p className="muted">{verificationMessage}</p>}
            </div>
          )}
        </div>

        <div className="account-section">
          <h2 className="account-section__title">ورود دومرحله‌ای (۲FA)</h2>
          <p className="account-section__desc">
            لایه امنیتی بیشتر برای حساب شما. پس از فعال شدن، در هر ورود کد ۶ رقمی لازم است.
          </p>

          {twoFactorStatusError ? (
            <FormAlert>{twoFactorStatusError}</FormAlert>
          ) : twoFactorEnabled === undefined ? (
            <div className="account-card__loading">در حال بررسی وضعیت ۲FA…</div>
          ) : twoFactorEnabled ? (
            <>
              <div className="account-card__success">
                ورود دومرحله‌ای فعال است
              </div>
              <PasswordField
                id="2fa-disable-password"
                label="رمز عبور فعلی"
                value={disablePassword}
                onChange={(event) => setDisablePassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <FormField
                id="2fa-disable-code"
                label="کد ۶ رقمی یا کد بازیابی"
                value={disableCode}
                onChange={(event) => setDisableCode(event.target.value)}
                autoComplete="one-time-code"
                dir="ltr"
                required
              />
              {actionError && <FormAlert>{actionError}</FormAlert>}
              <button
                type="button"
                className="btn btn--ghost btn--block"
                onClick={() => {
                  setActionError(null)
                  if (!disablePassword || disableCode.trim().length < 6) {
                    setActionError('رمز عبور و کد تأیید را وارد کنید')
                    return
                  }
                  setDisableLoading(true)
                  disableTwoFactor({ password: disablePassword, code: disableCode.trim() })
                    .then(() => {
                      setTwoFactorEnabled(false)
                      setDisablePassword('')
                      setDisableCode('')
                      setQrDataUrl(null)
                      setRecoveryCodes(null)
                      setDisableLoading(false)
                    })
                    .catch((err) => {
                      setDisableLoading(false)
                      setActionError(err.message || 'خطا در غیرفعال‌سازی')
                    })
                }}
                disabled={disableLoading}
              >
                {disableLoading ? 'در حال غیرفعال‌سازی…' : 'غیرفعال‌سازی ورود دومرحله‌ای'}
              </button>
            </>
          ) : (
            <>
              {qrDataUrl && (
                <div className="account-card__setup">
                  <h3>اسکن QR Code</h3>
                  <img src={qrDataUrl} alt="QR Code برای برنامه احراز هویت" className="qr-code" loading="eager" decoding="async" width="200" height="200" />
                  <p className="qr-code__hint">کدهای بازیابی را در جای امن نگه دارید:</p>
                  <ul className="recovery-codes">
                    {recoveryCodes?.map((code, i) => (
                      <li key={i}>{code}</li>
                    ))}
                  </ul>
                  <FormField
                    id="2fa-enable-code"
                    label="کد ۶ رقمی از برنامه احراز هویت"
                    value={enableCode}
                    onChange={(event) => setEnableCode(event.target.value)}
                    error={actionError ?? undefined}
                    autoComplete="one-time-code"
                    dir="ltr"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn--primary btn--block"
                    onClick={() => {
                      setActionError(null)
                      setEnableLoading(true)
                      enableTwoFactor(enableCode.trim())
                        .then(() => {
                          setTwoFactorEnabled(true)
                          setEnableCode('')
                          setQrDataUrl(null)
                          setRecoveryCodes(null)
                          setEnableLoading(false)
                        })
                        .catch((err) => {
                          setEnableLoading(false)
                          setActionError(err.message || 'کد تأیید نادرست است')
                        })
                    }}
                    disabled={enableLoading}
                  >
                    {enableLoading ? 'در حال تأیید…' : 'تأیید و فعال‌سازی'}
                  </button>
                </div>
              )}
              {!qrDataUrl && (
                <button
                  type="button"
                  className="btn btn--primary btn--block"
                  onClick={() => {
                    setSetupLoading(true)
                    setSetupError(null)
                    setupTwoFactor()
                      .then((data) => {
                        setQrDataUrl(data.qrDataUrl)
                        setRecoveryCodes(data.recoveryCodes)
                        setSetupError(null)
                      })
                      .catch((err) => setSetupError(err.message || 'خطا در تنظیم ۲FA'))
                      .finally(() => setSetupLoading(false))
                  }}
                  disabled={setupLoading}
                >
                  {setupLoading ? 'در حال تنظیم…' : 'تنظیم ورود دومرحله‌ای'}
                </button>
              )}
              {setupError && <FormAlert>{setupError}</FormAlert>}
            </>
          )}
        </div>

        <div className="account-card__footer">
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => navigate(ROUTES.home, { replace: true })}
          >
            بازگشت به صفحه اصلی
          </button>
        </div>
      </div>
    </div>
  )
}