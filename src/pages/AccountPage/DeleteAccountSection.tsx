import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import { useDeleteAccount } from '@/hooks/useAuth'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'

interface DeleteAccountSectionProps {
  hasPassword: boolean
  twoFactorEnabled: boolean
}

export default function DeleteAccountSection({
  hasPassword,
  twoFactorEnabled,
}: DeleteAccountSectionProps) {
  const navigate = useNavigate()
  const deleteAccount = useDeleteAccount()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteCode, setDeleteCode] = useState('')
  const [deleteConfirmed, setDeleteConfirmed] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  return (
    <div className="account-section">
      <h2 className="account-section__title">حذف دائمی حساب کاربری</h2>
      <p className="account-section__desc">
        حساب کاربری، نشست‌ها و اشتراک‌های اعلان شما به‌طور کامل و غیرقابل‌بازگشت حذف می‌شوند.
      </p>
      {!deleteOpen ? (
        <button
          type="button"
          className="btn btn--ghost btn--block"
          onClick={() => {
            setDeleteOpen(true)
            setDeleteError(null)
          }}
        >
          حذف حساب کاربری
        </button>
      ) : (
        <>
          {hasPassword && (
            <PasswordField
              id="account-delete-password"
              label="رمز عبور فعلی"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          )}
          {twoFactorEnabled && (
            <FormField
              id="account-delete-code"
              label="کد ۶ رقمی یا کد بازیابی ۲FA"
              value={deleteCode}
              onChange={(event) => setDeleteCode(event.target.value)}
              autoComplete="one-time-code"
              dir="ltr"
              required
            />
          )}
          <label className="form-checkbox">
            <input
              type="checkbox"
              checked={deleteConfirmed}
              onChange={(event) => setDeleteConfirmed(event.target.checked)}
            />
            <span>تأیید می‌کنم حذف حساب دائمی و غیرقابل‌بازگشت است.</span>
          </label>
          {deleteError && <FormAlert>{deleteError}</FormAlert>}
          <button
            type="button"
            className="btn btn--primary btn--block"
            disabled={deleteAccount.isPending}
            onClick={() => {
              setDeleteError(null)
              if (hasPassword && !deletePassword) {
                setDeleteError('رمز عبور فعلی را وارد کنید')
                return
              }
              if (twoFactorEnabled && deleteCode.trim().length < 6) {
                setDeleteError('کد تأیید دو مرحله‌ای را وارد کنید')
                return
              }
              if (!deleteConfirmed) {
                setDeleteError('تأیید دائمی بودن حذف حساب الزامی است')
                return
              }
              deleteAccount.mutate(
                {
                  ...(hasPassword ? { password: deletePassword } : { confirm: true }),
                  ...(deleteCode.trim() ? { code: deleteCode.trim() } : {}),
                },
                {
                  onSuccess: () => navigate(ROUTES.home, { replace: true }),
                  onError: (err) =>
                    setDeleteError(err instanceof Error ? err.message : 'حذف حساب ممکن نشد'),
                },
              )
            }}
          >
            {deleteAccount.isPending ? 'در حال حذف حساب…' : 'تأیید حذف دائمی حساب'}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              setDeleteOpen(false)
              setDeletePassword('')
              setDeleteCode('')
              setDeleteConfirmed(false)
              setDeleteError(null)
            }}
          >
            انصراف
          </button>
        </>
      )}
    </div>
  )
}
