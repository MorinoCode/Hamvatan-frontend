import type { ComponentType } from 'react'
import { NavLink, type NavLinkRenderProps } from 'react-router-dom'
import { ROUTE_PATTERNS } from '@/config/routes'
import {
  BusinessesNavIcon,
  ClassifiedsNavIcon,
  HomeNavIcon,
  JobsNavIcon,
  NewsNavIcon,
  type NavIconProps,
} from './NavIcons'
import './BottomNav.css'

interface BottomNavItem {
  to: string
  label: string
  shortLabel: string
  icon: ComponentType<NavIconProps>
  end?: boolean
}

const ITEMS: BottomNavItem[] = [
  { to: ROUTE_PATTERNS.home, label: 'خانه', shortLabel: 'خانه', icon: HomeNavIcon, end: true },
  { to: ROUTE_PATTERNS.news, label: 'اخبار سوئد', shortLabel: 'خبر', icon: NewsNavIcon },
  { to: ROUTE_PATTERNS.jobs, label: 'کاریابی', shortLabel: 'کاریابی', icon: JobsNavIcon },
  { to: ROUTE_PATTERNS.classifieds, label: 'آگهی‌های متفرقه', shortLabel: 'آگهی', icon: ClassifiedsNavIcon },
  { to: ROUTE_PATTERNS.businesses, label: 'کسب‌وکارها', shortLabel: 'معرفی', icon: BusinessesNavIcon },
]

/**
 * نوار ناوبری شیشه‌ای پایین صفحه در موبایل (آیکون اختصاصی برند + برچسب تک‌کلمه‌ای).
 * در دسکتاپ پنهان است و در موبایل بدون اشغال زیاد یا مزاحمت برای محتوا،
 * دسترسی یک‌لمسی به ۵ مسیر اصلی را فراهم می‌کند.
 */
export default function BottomNav() {
  const linkClass = ({ isActive }: NavLinkRenderProps) =>
    isActive ? 'bottom-nav__link bottom-nav__link--active' : 'bottom-nav__link'

  return (
    <div className="bottom-nav-wrap" lang="fa" dir="rtl">
      <nav className="bottom-nav" aria-label="ناوبری سریع موبایل">
        {ITEMS.map(({ to, label, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={linkClass}
            aria-label={label}
            title={label}
          >
            {({ isActive }) => (
              <>
                <Icon size={22} active={isActive} />
                <span className="bottom-nav__label">{shortLabel}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
