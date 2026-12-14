import './AccountPage.css'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/config/routes'
import { useCurrentUser, useLogout } from '@/hooks/useAuth'
import { setupTwoFactor, enableTwoFactor, disableTwoFactor } from '@/services/authService'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'

export default function AccountPage() {
  useDocumentTitle('حساب کاربری')

  const { data, isLoading, isError } = useCurrentUser()
  const logout = useLogout()
  const navigate = useNavigate()

  const user = (data as { user: { displayName: string; email: string; role?: string; emailVerified: boolean } | null } | undefined)?.user ?? null

  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean | undefined>(undefined)
  const [setupLoading, setSetupLoading] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [setupError, setSetupError] = useState<string | null>(null)
  const [enableLoading, setEnableLoading] = useState(false)
  const [enableCode, setEnableCode] = useState('')
  const [disableLoading, setDisableLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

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
            <h1>ورود_required</h1>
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
            خروج از همه نشست‌ها
          </button>
        </div>

        <div className="account-card__intro">
          <h1>{user.displayName}</h1>
          <p>{user.email}</p>
          <p className="meta">
            نقش: {user.role ?? 'کاربر'} •
            تایید ایمیل: {user.emailVerified ? 'بله' : 'خیر'}
          </p>
        </div>

        <div className="account-section">
          <h2 className="account-section__title">ورود دومرحله‌ای (۲FA)</h2>
          <p className="account-section__desc">
            لایه امنیتی بیشتر برای حساب شما. پس از فعال شدن، در هر ورود کد ۶ رقمی لازم است.
          </p>

          {twoFactorEnabled === undefined ? (
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => {
                setSetupLoading(true)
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
          ) : twoFactorEnabled ? (
            <>
              <div className="account-card__success">
                ✅ ورود دومرحله‌ای فعال است
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--block"
                onClick={() => {
                  setDisableLoading(true)
                  disableTwoFactor({ password: '', code: '' })
                    .then(() => {
                      setTwoFactorEnabled(false)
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
                  <p className="qr-code__hint">کدها بازیابی را در مكان security نگه دارید:</p>
                  <ul className="recovery-codes">
                    {recoveryCodes?.map((code, i) => (
                      <li key={i}>{code}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="btn btn--primary btn--block"
                    onClick={() => {
                      setEnableLoading(true)
                      enableTwoFactor(enableCode)
                        .then(() => {
                          setTwoFactorEnabled(true)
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
                </div>
              )}
              {!qrDataUrl && (
                <button
                  type="button"
                  className="btn btn--primary btn--block"
                  onClick={() => {
                    setSetupLoading(true)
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
              {actionError && <FormAlert>{actionError}</FormAlert>}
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