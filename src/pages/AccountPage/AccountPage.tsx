import './AccountPage.css'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { ROUTES } from '@/config/routes'
import { useAuth, useLogout } from '@/hooks/useAuth'
import {
  clearHiddenContent,
  isNativeMobileApp,
  unhideContentItem,
  useHiddenContent,
} from '@/lib/hiddenContent'
import { fetchTwoFactorStatus, resendVerification } from '@/services/authService'
import BookmarksSection from './BookmarksSection'
import DataExportSection from './DataExportSection'
import DeleteAccountSection from './DeleteAccountSection'
import MyListingsSection from './MyListingsSection'
import ProfileSettingsSection from './ProfileSettingsSection'
import TwoFactorSection from './TwoFactorSection'

const ROLE_LABELS: Record<string, string> = {
  admin: 'مدیر',
  editor: 'ویراستار',
  moderator: 'ناظر',
  member: 'کاربر عادی',
}

export default function AccountPage() {
  useDocumentTitle('حساب کاربری')
  usePageHead({
    title: 'حساب کاربری',
    description: 'مدیریت حساب کاربری و ورود دومرحله‌ای در Hamvatan.se',
    path: null,
    noindex: true,
    type: 'website',
  })

  const { user, isLoading, isError } = useAuth()
  const logout = useLogout()
  const hiddenItems = useHiddenContent()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab: 'listings' | 'bookmarks' | 'security' =
    rawTab === 'security' ? 'security' : rawTab === 'bookmarks' ? 'bookmarks' : 'listings'

  const setActiveTab = (next: 'listings' | 'bookmarks' | 'security') => {
    const params = new URLSearchParams(searchParams)
    if (next === 'listings') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean | undefined>(undefined)
  const [twoFactorStatusError, setTwoFactorStatusError] = useState<string | null>(null)
  const [resendingVerification, setResendingVerification] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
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
            <span className="account-card__logo" aria-hidden="true">H</span>
            <div className="account-card__brand">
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
            <span className="account-card__logo" aria-hidden="true">H</span>
            <div className="account-card__brand">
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
              onClick={() => navigate(ROUTES.login, { replace: true, state: { from: ROUTES.account } })}
            >
              ورود به سایت
            </button>
            <Link
              to={ROUTES.signup}
              state={{ from: ROUTES.account }}
              className="btn btn--ghost btn--block"
            >
              ثبت‌نام و ساخت حساب کاربری
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const hasPassword = user.hasPassword !== false

  return (
    <div className="account-page">
      <div className="account-card">
        <div className="account-card__header">
          <span className="account-card__logo" aria-hidden="true">H</span>
          <div className="account-card__brand">
            <strong>Hamvatan.se</strong>
            <span>حساب کاربری</span>
          </div>
          <button
            type="button"
            className="btn btn--ghost account-card__logout"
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
            نقش: {(user.role && ROLE_LABELS[user.role]) ?? user.role ?? 'کاربر'} •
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

        <div className="account-tabs" role="tablist" aria-label="بخش‌های پروفایل">
          <button
            type="button"
            role="tab"
            id="account-tab-listings"
            aria-selected={activeTab === 'listings'}
            aria-controls="account-panel-listings"
            className={`account-tabs__btn${activeTab === 'listings' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('listings')}
          >
            آگهی‌های من
          </button>
          <button
            type="button"
            role="tab"
            id="account-tab-bookmarks"
            aria-selected={activeTab === 'bookmarks'}
            aria-controls="account-panel-bookmarks"
            className={`account-tabs__btn${activeTab === 'bookmarks' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('bookmarks')}
          >
            ذخیره‌شده‌ها
          </button>
          <button
            type="button"
            role="tab"
            id="account-tab-security"
            aria-selected={activeTab === 'security'}
            aria-controls="account-panel-security"
            className={`account-tabs__btn${activeTab === 'security' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            امنیت و تنظیمات حساب
          </button>
        </div>

        {activeTab === 'listings' ? (
          <div
            role="tabpanel"
            id="account-panel-listings"
            aria-labelledby="account-tab-listings"
          >
            <MyListingsSection />
          </div>
        ) : activeTab === 'bookmarks' ? (
          <div
            role="tabpanel"
            id="account-panel-bookmarks"
            aria-labelledby="account-tab-bookmarks"
          >
            <BookmarksSection />
          </div>
        ) : (
          <div
            role="tabpanel"
            id="account-panel-security"
            aria-labelledby="account-tab-security"
          >
            <ProfileSettingsSection
              displayName={user.displayName}
              hasPassword={hasPassword}
              twoFactorEnabled={twoFactorEnabled}
            />

            <TwoFactorSection
              hasPassword={hasPassword}
              enabled={twoFactorEnabled}
              statusError={twoFactorStatusError}
              onEnabledChange={setTwoFactorEnabled}
            />

            <DataExportSection />

            {isNativeMobileApp() && hiddenItems.length > 0 && (
              <div className="account-section">
                <h2 className="account-section__title">آگهی‌های پنهان‌شده ({hiddenItems.length})</h2>
                <p className="account-section__desc">
                  آگهی‌هایی که از نمای خود مخفی کرده‌اید؛ هر زمان می‌توانید دوباره نمایش دهید.
                </p>
                <ul className="recovery-codes">
                  {hiddenItems.map((entry) => (
                    <li key={entry.key}>
                      <span>{entry.label}</span>{' '}
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        onClick={() => unhideContentItem(entry.key)}
                      >
                        بازگردانی
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn btn--ghost btn--block"
                  onClick={() => clearHiddenContent()}
                >
                  نمایش دوبارهٔ همهٔ آگهی‌ها
                </button>
              </div>
            )}

            <DeleteAccountSection
              hasPassword={hasPassword}
              twoFactorEnabled={Boolean(twoFactorEnabled)}
            />
          </div>
        )}

        <div className="account-card__footer">
          <div className="account-card__legal-links">
            <Link to={ROUTES.privacy} className="link">حریم خصوصی</Link>
            {' · '}
            <Link to={ROUTES.terms} className="link">قوانین استفاده</Link>
            {' · '}
            <Link to={ROUTES.support} className="link">پشتیبانی</Link>
          </div>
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
