import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'
import { authKeys, getFieldErrors } from '@/hooks/useAuth'
import { changePassword, logoutAllDevices, updateProfile } from '@/services/authService'
import type { MeResponse } from '@/types'

interface ProfileSettingsSectionProps {
  displayName: string
  hasPassword: boolean
  twoFactorEnabled?: boolean
}

export default function ProfileSettingsSection({
  displayName,
  hasPassword,
  twoFactorEnabled = false,
}: ProfileSettingsSectionProps) {
  const queryClient = useQueryClient()

  const [name, setName] = useState(displayName)
  const [nameBusy, setNameBusy] = useState(false)
  const [nameError, setNameError] = useState('')
  const [nameNotice, setNameNotice] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})
  const [pwNotice, setPwNotice] = useState('')

  const [sessionsBusy, setSessionsBusy] = useState(false)
  const [sessionsNotice, setSessionsNotice] = useState('')
  const [sessionsError, setSessionsError] = useState('')

  const handleNameSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const clean = name.trim()
    if (clean.length < 2) {
      setNameError('نام نمایشی باید حداقل ۲ نویسه باشد')
      return
    }
    setNameBusy(true)
    setNameError('')
    setNameNotice('')
    try {
      const res = await updateProfile({ displayName: clean })
      queryClient.setQueryData<MeResponse>(authKeys.me, (prev) =>
        prev ? { ...prev, user: res.user } : { user: res.user },
      )
      setName(res.user.displayName)
      setNameNotice('نام نمایشی ذخیره شد.')
    } catch (caught) {
      const fields = getFieldErrors(caught)
      setNameError(
        fields.displayName || (caught instanceof Error ? caught.message : 'ذخیره نام ممکن نشد'),
      )
    } finally {
      setNameBusy(false)
    }
  }

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (hasPassword && !currentPassword) nextErrors.currentPassword = 'رمز عبور فعلی را وارد کنید'
    if (newPassword.length < 10) nextErrors.newPassword = 'رمز عبور جدید باید حداقل ۱۰ نویسه باشد'
    if (newPassword !== confirmPassword) nextErrors.confirmPassword = 'تکرار رمز عبور مطابقت ندارد'
    if (twoFactorEnabled && twoFactorCode.trim().length < 6) {
      nextErrors.code = 'کد تأیید دو مرحله‌ای را وارد کنید'
    }
    setPwErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setPwBusy(true)
    setPwNotice('')
    try {
      const res = await changePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
        ...(twoFactorCode.trim() ? { code: twoFactorCode.trim() } : {}),
      })
      queryClient.setQueryData<MeResponse>(authKeys.me, (prev) =>
        prev ? { ...prev, user: res.user } : { user: res.user },
      )
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTwoFactorCode('')
      setPwNotice(
        res.revokedOtherSessions > 0
          ? `رمز عبور ذخیره شد و ${res.revokedOtherSessions} نشست دیگر بسته شد.`
          : 'رمز عبور با موفقیت ذخیره شد.',
      )
    } catch (caught) {
      const fields = getFieldErrors(caught)
      setPwErrors({
        currentPassword: fields.currentPassword || '',
        newPassword: fields.newPassword || '',
        code: fields.code || '',
        form:
          !fields.currentPassword && !fields.newPassword && !fields.code
            ? caught instanceof Error
              ? caught.message
              : 'تغییر رمز عبور ممکن نشد'
            : '',
      })
    } finally {
      setPwBusy(false)
    }
  }

  const handleLogoutOthers = async () => {
    setSessionsBusy(true)
    setSessionsError('')
    setSessionsNotice('')
    try {
      const res = await logoutAllDevices(true)
      setSessionsNotice(
        res.revokedCount > 0
          ? `از ${res.revokedCount} دستگاه دیگر خارج شدید.`
          : 'نشست فعال دیگری روی دستگاه‌های دیگر وجود نداشت.',
      )
    } catch (caught) {
      setSessionsError(caught instanceof Error ? caught.message : 'بستن نشست‌ها ممکن نشد')
    } finally {
      setSessionsBusy(false)
    }
  }

  return (
    <>
      <div className="account-section">
        <h2 className="account-section__title">مشخصات پروفایل</h2>
        <form onSubmit={handleNameSubmit} noValidate>
          <FormAlert>{nameError}</FormAlert>
          {nameNotice && (
            <p className="muted" role="status">
              {nameNotice}
            </p>
          )}
          <FormField
            id="profile-display-name"
            label="نام نمایشی"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setNameError('')
            }}
            maxLength={120}
            required
          />
          <button type="submit" className="btn btn--ghost btn--block" disabled={nameBusy}>
            {nameBusy ? 'در حال ذخیره…' : 'ذخیره نام نمایشی'}
          </button>
        </form>
      </div>

      <div className="account-section">
        <h2 className="account-section__title">
          {hasPassword ? 'تغییر رمز عبور' : 'تعیین رمز عبور برای حساب'}
        </h2>
        <p className="account-section__desc">
          {hasPassword
            ? 'پس از تغییر رمز، نشست‌های سایر دستگاه‌ها به‌صورت خودکار بسته می‌شوند.'
            : 'با تعیین رمز عبور می‌توانید علاوه بر Google/Apple با ایمیل و رمز هم وارد شوید.'}
        </p>
        <form onSubmit={handlePasswordSubmit} noValidate>
          <FormAlert>{pwErrors.form}</FormAlert>
          {pwNotice && (
            <p className="muted" role="status">
              {pwNotice}
            </p>
          )}
          {hasPassword && (
            <PasswordField
              id="account-current-password"
              label="رمز فعلی حساب"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              error={pwErrors.currentPassword}
              autoComplete="current-password"
              required
            />
          )}
          <PasswordField
            id="account-new-password"
            label="رمز عبور جدید"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            error={pwErrors.newPassword}
            autoComplete="new-password"
            required
          />
          <PasswordField
            id="account-confirm-password"
            label="تکرار رمز عبور جدید"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={pwErrors.confirmPassword}
            autoComplete="new-password"
            required
          />
          {twoFactorEnabled && (
            <FormField
              id="account-password-2fa-code"
              label="کد ۶ رقمی یا کد بازیابی ۲FA"
              value={twoFactorCode}
              onChange={(event) => setTwoFactorCode(event.target.value)}
              error={pwErrors.code}
              autoComplete="one-time-code"
              dir="ltr"
              required
            />
          )}
          <button type="submit" className="btn btn--ghost btn--block" disabled={pwBusy}>
            {pwBusy ? 'در حال ذخیره…' : hasPassword ? 'تغییر رمز عبور' : 'ثبت رمز عبور'}
          </button>
        </form>
      </div>

      <div className="account-section">
        <h2 className="account-section__title">نشست‌ها و دستگاه‌ها</h2>
        <p className="account-section__desc">
          اگر روی دستگاه دیگری وارد شده‌اید و دسترسی به آن ندارید، همهٔ نشست‌های دیگر را ببندید.
        </p>
        <FormAlert>{sessionsError}</FormAlert>
        {sessionsNotice && (
          <p className="muted" role="status">
            {sessionsNotice}
          </p>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--block"
          disabled={sessionsBusy}
          onClick={() => void handleLogoutOthers()}
        >
          {sessionsBusy ? 'در حال بستن نشست‌ها…' : 'خروج از همهٔ دستگاه‌های دیگر'}
        </button>
      </div>
    </>
  )
}
