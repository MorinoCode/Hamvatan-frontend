import { Link, NavLink, type NavLinkRenderProps, useLocation } from 'react-router-dom'
import { ROUTE_PATTERNS } from '@/config/routes'
import { env } from '@/config/env'
import { useUiStore } from '@/store/uiStore'
import { useEffect, useId } from 'react'
import './Header.css'

interface NavItem {
  to: string
  label: string
}

const NAV_ITEMS: NavItem[] = [
  { to: ROUTE_PATTERNS.news, label: 'اخبار سوئد' },
  { to: ROUTE_PATTERNS.jobs, label: 'کاریابی' },
  { to: ROUTE_PATTERNS.classifieds, label: 'آگهی‌ها' },
  { to: ROUTE_PATTERNS.businesses, label: 'کسب‌وکارها' },
  { to: ROUTE_PATTERNS.advertise, label: 'تبلیغات' },
]

export default function Header() {
  const isMobileMenuOpen = useUiStore((state) => state.isMobileMenuOpen)
  const toggleMobileMenu = useUiStore((state) => state.toggleMobileMenu)
  const closeMobileMenu = useUiStore((state) => state.closeMobileMenu)
  const { pathname } = useLocation()
  const gradientId = useId()

  const navClassName = ({ isActive }: NavLinkRenderProps) =>
    isActive ? 'header__link header__link--active' : 'header__link'

  // بستن منو موبایل در تغییر مسیر (POP/PUSH).
  useEffect(() => {
    closeMobileMenu()
  }, [pathname, closeMobileMenu])

  // بستن منو در دکمهٔ Escape.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobileMenu()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [closeMobileMenu])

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
          <svg
            viewBox="0 0 100 100"
            width="38"
            height="38"
            className="header__brand-icon"
            aria-hidden="true"
            fill="none"
          >
            <defs>
              <linearGradient id={`headerNavy-${gradientId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#194c7a" />
                <stop offset="100%" stop-color="#0c253e" />
              </linearGradient>
              <linearGradient id={`headerGold-${gradientId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#f8ce56" />
                <stop offset="100%" stop-color="#dd9919" />
              </linearGradient>
            </defs>
            <rect x="16" y="18" width="13" height="64" rx="6.5" fill={`url(#headerNavy-${gradientId})`} />
            <rect x="71" y="18" width="13" height="64" rx="6.5" fill={`url(#headerNavy-${gradientId})`} />
            <rect x="26" y="44" width="48" height="12" rx="6" fill={`url(#headerNavy-${gradientId})`} />
            <circle cx="50" cy="50" r="17" fill={`url(#headerNavy-${gradientId})`} />
            <circle cx="50" cy="50" r="7.5" fill="#ffffff" />
            <circle cx="50" cy="20" r="7.5" fill={`url(#headerGold-${gradientId})`} />
          </svg>
          <div className="header__brand-text">
            <span className="header__logo">{env.appName}</span>
            <span className="header__tagline">اخبار سوئد به فارسی</span>
          </div>
        </Link>

        <nav className="header__nav" aria-label="ناوبری اصلی">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClassName}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header__actions">
          <button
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
              className={navClassName}
              onClick={closeMobileMenu}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="mobile-nav__auth">
            <Link to={ROUTE_PATTERNS.login} className="btn btn--ghost btn--block" onClick={closeMobileMenu}>
              ورود
            </Link>
            <Link to={ROUTE_PATTERNS.signup} className="btn btn--primary btn--block" onClick={closeMobileMenu}>
              ثبت‌نام
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}