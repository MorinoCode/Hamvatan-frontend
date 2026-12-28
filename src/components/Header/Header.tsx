import { Link, NavLink, type NavLinkRenderProps, useLocation } from 'react-router-dom'
import { Bell, User } from 'lucide-react'
import { ROUTE_PATTERNS } from '@/config/routes'
import { BrandMark } from '@/components/BrandLogo/BrandLogo'
import { BRAND_WORDMARK } from '@/components/BrandLogo/brandWordmark'
import RobotAvatar from '@/components/ChatWidget/RobotAvatar'
import { CHAT_COPY } from '@/components/ChatWidget/chatCopy'
import { useAuth } from '@/hooks/useAuth'
import { useUiStore } from '@/store/uiStore'
import { useEffect, useRef } from 'react'
import './Header.css'

interface NavItem {
  to: string
  label: string
  /** فقط روی همین مسیر فعال شود (برای «/» لازم است، وگرنه همیشه فعال است). */
  end?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: ROUTE_PATTERNS.home, label: 'خانه', end: true },
  { to: ROUTE_PATTERNS.news, label: 'اخبار سوئد' },
  { to: ROUTE_PATTERNS.jobs, label: 'کاریابی' },
  { to: ROUTE_PATTERNS.classifieds, label: 'آگهی‌ها' },
  { to: ROUTE_PATTERNS.businesses, label: 'کسب‌وکارها' },
]

export default function Header() {
  const { user } = useAuth()
  const isMobileMenuOpen = useUiStore((state) => state.isMobileMenuOpen)
  const toggleMobileMenu = useUiStore((state) => state.toggleMobileMenu)
  const closeMobileMenu = useUiStore((state) => state.closeMobileMenu)
  const isChatOpen = useUiStore((state) => state.isChatOpen)
  const toggleChat = useUiStore((state) => state.toggleChat)
  const openPushModal = useUiStore((state) => state.openPushModal)
  const { pathname } = useLocation()
  const burgerRef = useRef<HTMLButtonElement>(null)

  const navClassName = ({ isActive }: NavLinkRenderProps) =>
    isActive ? 'header__link header__link--active' : 'header__link'

  // بستن منو موبایل در تغییر مسیر (POP/PUSH).
  useEffect(() => {
    closeMobileMenu()
  }, [pathname, closeMobileMenu])

  // Escape فقط وقتی منو باز است منو را می‌بندد و فوکوس را به دکمهٔ منو برمی‌گرداند
  // تا کاربر کیبورد/صفحه‌خوان گم نشود. وقت بسته بودن، کلید Escape به پنل چت می‌رسد.
  useEffect(() => {
    if (!isMobileMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      closeMobileMenu()
      burgerRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMobileMenuOpen, closeMobileMenu])

  // قفل اسکرول بدنه هنگام باز بودن کشوی موبایل و بازگردانی وضعیت قبلی هنگام بستن.
  useEffect(() => {
    if (!isMobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isMobileMenuOpen])

  // بستن منو در ریزرز به دسکتاپ.
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 860) closeMobileMenu()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [closeMobileMenu])

  return (
    // نوار سایت فارسی است حتی وقتی سند (صفحهٔ /sv خبر) sv/ltr می‌شود.
    <header className="header" lang="fa" dir="rtl">
      <div className="container header__inner">
        <Link to={ROUTE_PATTERNS.home} className="header__brand" onClick={closeMobileMenu}>
          <BrandMark className="header__brand-icon" />
          <div className="header__brand-text">
            <span className="header__logo">{BRAND_WORDMARK}</span>
            <span className="header__tagline">اخبار سوئد به فارسی</span>
          </div>
        </Link>

        <nav className="header__nav" aria-label="ناوبری اصلی">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClassName}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header__actions">
          <button
            type="button"
            className="header__chat-btn"
            aria-label={CHAT_COPY.fa.open}
            aria-expanded={isChatOpen}
            title={CHAT_COPY.fa.title}
            onClick={() => {
              closeMobileMenu()
              toggleChat()
            }}
          >
            <RobotAvatar size={28} />
          </button>
          <button
            type="button"
            className="header__bell"
            aria-label="تنظیمات پوش نوتیفیکیشن"
            title="پوش نوتیفیکیشن اخبار و آگهی‌ها"
            onClick={() => openPushModal()}
          >
            <Bell size={18} aria-hidden="true" />
          </button>
          <div className="header__cta">
            <Link to={ROUTE_PATTERNS.postAd} className="btn btn--gold">
              ثبت آگهی
            </Link>
            <Link to={ROUTE_PATTERNS.advertise} className="btn btn--primary">
              تبلیغات
            </Link>
            {user ? (
              <Link
                to={ROUTE_PATTERNS.account}
                className="header__account-link"
                aria-label="حساب من"
                title="پروفایل و مدیریت آگهی‌های من"
              >
                <User size={16} aria-hidden="true" />
                <span className="header__account-label">{user.displayName || 'حساب من'}</span>
              </Link>
            ) : (
              <Link to={ROUTE_PATTERNS.login} className="btn btn--ghost header__login-btn">
                ورود
              </Link>
            )}
          </div>
          <button
            ref={burgerRef}
            type="button"
            className="header__burger"
            aria-label="باز و بسته کردن منو"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-nav"
            onClick={toggleMobileMenu}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav id="mobile-nav" className="header__mobile-nav" aria-label="ناوبری موبایل">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navClassName}
              onClick={closeMobileMenu}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="mobile-nav__auth">
            {user ? (
              <Link to={ROUTE_PATTERNS.account} className="btn btn--ghost btn--block" onClick={closeMobileMenu}>
                حساب من ({user.displayName || 'پروفایل'})
              </Link>
            ) : (
              <div className="mobile-nav__auth-row">
                <Link to={ROUTE_PATTERNS.login} className="btn btn--ghost btn--block" onClick={closeMobileMenu}>
                  ورود
                </Link>
                <Link to={ROUTE_PATTERNS.signup} className="btn btn--ghost btn--block" onClick={closeMobileMenu}>
                  ثبت‌نام
                </Link>
              </div>
            )}
            <Link to={ROUTE_PATTERNS.postAd} className="btn btn--gold btn--block" onClick={closeMobileMenu}>
              ثبت آگهی
            </Link>
            <Link to={ROUTE_PATTERNS.advertise} className="btn btn--primary btn--block" onClick={closeMobileMenu}>
              تبلیغات
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
