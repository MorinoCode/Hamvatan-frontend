import { useState } from 'react'
import { disableTwoFactor, enableTwoFactor, setupTwoFactor } from '@/services/authService'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'

interface TwoFactorSectionProps {
  hasPassword: boolean
  enabled: boolean | undefined
  statusError: string | null
  onEnabledChange: (next: boolean) => void
}

export default function TwoFactorSection({
  hasPassword,
  enabled,
  statusError,
  onEnabledChange,
}: TwoFactorSectionProps) {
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

  return (
    <div className="account-section">
      <h2 className="account-section__title">ورود دومرحله‌ای (۲FA)</h2>
      <p className="account-section__desc">
        لایه امنیتی بیشتر برای حساب شما. پس از فعال شدن، در هر ورود کد ۶ رقمی لازم است.
      </p>

      {statusError ? (
        <FormAlert>{statusError}</FormAlert>
      ) : enabled === undefined ? (
        <div className="account-card__loading">در حال بررسی وضعیت ۲FA…</div>
      ) : enabled ? (
        <>
          <div className="account-card__success">ورود دومرحله‌ای فعال است</div>
          {hasPassword && (
            <PasswordField
              id="2fa-disable-password"
              label="رمز عبور فعلی"
              value={disablePassword}
              onChange={(event) => setDisablePassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          )}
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
              if ((hasPassword && !disablePassword) || disableCode.trim().length < 6) {
                setActionError(
                  hasPassword ? 'رمز عبور و کد تأیید را وارد کنید' : 'کد تأیید را وارد کنید',
                )
                return
              }
              setDisableLoading(true)
              disableTwoFactor({
                ...(hasPassword ? { password: disablePassword } : {}),
                code: disableCode.trim(),
              })
                .then(() => {
                  onEnabledChange(false)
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
              <img
                src={qrDataUrl}
                alt="QR Code برای برنامه احراز هویت"
                className="qr-code"
                loading="eager"
                decoding="async"
                width="200"
                height="200"
              />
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
                      onEnabledChange(true)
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
  )
}
