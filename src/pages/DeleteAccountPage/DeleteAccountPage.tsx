import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'
import { ROUTE_PATTERNS, ROUTES } from '@/config/routes'
import { env } from '@/config/env'
import { useAuth, useDeleteAccount } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { fetchTwoFactorStatus } from '@/services/authService'
import '@/pages/LegalPage/LegalPage.css'

/**
 * صفحهٔ عمومی وب برای حذف حساب کاربری و داده‌ها (الزام Google Play Data Safety
 * و Apple Guideline 5.1.1(v)). اگر کاربر وارد شده باشد می‌تواند مستقیم همین‌جا
 * یا از صفحهٔ حساب کاربری اقدام کند؛ اگر وارد نشده باشد راهنمای کامل و لینک ورود
 * و پشتیبانی را می‌بیند.
 */
export default function DeleteAccountPage() {
  useDocumentTitle('حذف حساب کاربری و داده‌ها')
  usePageHead({
    title: 'حذف حساب کاربری و داده‌ها',
    description: `درخواست و راهنمای حذف دائمی حساب کاربری و داده‌های مرتبط در وب‌سایت و اپلیکیشن ${env.appName}.`,
    path: ROUTE_PATTERNS.deleteAccount,
    type: 'website',
  })

  const { user } = useAuth()
  const deleteAccount = useDeleteAccount()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleted, setDeleted] = useState(false)
  const [twoFactorUserId, setTwoFactorUserId] = useState<string | number | null>(null)

  const currentUserId = user?.id ?? null
  useEffect(() => {
    if (currentUserId === null) return
    let active = true
    fetchTwoFactorStatus()
      .then((res) => {
        if (active) setTwoFactorUserId(res.enabled ? currentUserId : null)
      })
      .catch(() => {
        // در صورت خطای شبکه، فیلد کد بدون مسدود کردن فرم بر اساس پاسخ سرور بررسی می‌شود.
      })
    return () => {
      active = false
    }
  }, [currentUserId])

  const twoFactorEnabled = currentUserId !== null && twoFactorUserId === currentUserId

  const hasPassword = user?.hasPassword !== false

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (hasPassword && !password) {
      setError('رمز عبور فعلی را وارد کنید')
      return
    }
    if (twoFactorEnabled && code.trim().length < 6) {
      setError('کد تأیید دو مرحله‌ای را وارد کنید')
      return
    }
    if (!confirmed) {
      setError('برای ادامه باید تأیید کنید که حذف حساب دائمی و غیرقابل‌بازگشت است')
      return
    }

    deleteAccount.mutate(
      {
        ...(hasPassword ? { password } : { confirm: true }),
        ...(code.trim() ? { code: code.trim() } : {}),
      },
      {
        onSuccess: () => {
          setDeleted(true)
          setPassword('')
          setCode('')
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'حذف حساب ممکن نشد')
        },
      },
    )
  }

  return (
    <div className="container page legal-page">
      <ArticleHeader
        title="حذف حساب کاربری و داده‌ها"
        lead={`کاربران وب‌سایت و اپلیکیشن ${env.appName} می‌توانند هر زمان حساب کاربری و داده‌های مرتبط خود را به‌صورت دائمی حذف کنند.`}
      />

      <div className="legal-card">
        <section className="legal-section">
          <h2>چه داده‌هایی بلافاصله حذف می‌شوند؟</h2>
          <ul className="legal-list">
            <li>اطلاعات حساب کاربری (نام نمایشی، نشانی ایمیل، رمز عبور هش‌شده و تنظیمات ۲FA).</li>
            <li>تمام نشست‌های فعال، کدهای بازیابی و توکن‌های احراز هویت.</li>
            <li>اشتراک‌های اعلان پوش (Web Push و موبایل) متصل به حساب شما.</li>
          </ul>
          <p className="legal-meta">
            سوابق امنیتی غیرشخصی (بدون نام و ایمیل شما) صرفاً برای حفظ یکپارچگی فنی و الزامات قانونی نگه داشته می‌شوند.
          </p>
        </section>

        {deleted ? (
          <section className="legal-section" role="status">
            <h2>حساب کاربری شما با موفقیت حذف شد</h2>
            <p>
              تمامی نشست‌ها و اطلاعات حساب شما پاک شدند. اگر آگهی مهمان دارید می‌توانید از لینک
              مدیریت داخل ایمیل رسید، آن را ببندید یا برای حذف با پشتیبانی تماس بگیرید.
            </p>
            <div className="legal-actions">
              <button type="button" className="btn btn--primary" onClick={() => navigate(ROUTES.home, { replace: true })}>
                بازگشت به صفحه اصلی
              </button>
            </div>
          </section>
        ) : user ? (
          <section className="legal-section">
            <h2>حذف فوری حساب فعلی ({user.email})</h2>
            <form onSubmit={handleSubmit} noValidate>
              {error && <FormAlert>{error}</FormAlert>}
              {hasPassword && (
                <PasswordField
                  id="delete-account-password"
                  label="رمز عبور فعلی"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              )}
              {twoFactorEnabled && (
                <FormField
                  id="delete-account-2fa"
                  label="کد ۶ رقمی یا کد بازیابی ۲FA"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  autoComplete="one-time-code"
                  dir="ltr"
                  required
                />
              )}
              <label className="form-checkbox">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                <span>می‌دانم که حذف حساب کاربری دائمی و غیرقابل‌بازگشت است.</span>
              </label>
              <div className="legal-actions">
                <button type="submit" className="btn btn--primary" disabled={deleteAccount.isPending}>
                  {deleteAccount.isPending ? 'در حال حذف حساب…' : 'حذف دائمی حساب کاربری'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="legal-section">
            <h2>روش‌های حذف حساب</h2>
            <ul className="legal-list">
              <li>
                <strong>داخل اپلیکیشن یا وب‌سایت:</strong> وارد حساب خود شوید، به صفحهٔ{' '}
                <Link to={ROUTES.account}>حساب کاربری</Link> بروید و از بخش «حذف دائمی حساب کاربری»
                اقدام کنید.
              </li>
              <li>
                <strong>درخواست بدون دسترسی به رمز عبور:</strong> اگر به حساب خود دسترسی ندارید،
                از همان ایمیل ثبت‌شده به نشانی{' '}
                <a href="mailto:privacy@hamvatan.se" dir="ltr">privacy@hamvatan.se</a> پیام بدهید تا پس از
                احراز مالکیت، حذف حساب ظرف حداکثر ۷۲ ساعت انجام شود.
              </li>
            </ul>
            <div className="legal-actions">
              <Link to={ROUTES.login} state={{ from: ROUTE_PATTERNS.deleteAccount }} className="btn btn--primary">
                ورود برای حذف فوری حساب
              </Link>
              <Link to={ROUTE_PATTERNS.support} className="btn btn--ghost">
                تماس با پشتیبانی
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
