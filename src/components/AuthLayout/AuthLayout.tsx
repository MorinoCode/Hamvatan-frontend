import { Outlet } from 'react-router-dom'
import './AuthLayout.css'

/**
 * چیدمان مشترک صفحات احراز هویت (ورود، ثبت‌نام، فراموشی رمز و غیره).
 * Outlet پر می‌شود؛ centered card، بل reactive و sans-serif.
 */
export default function AuthLayout() {
  return (
    <div className="auth-layout">
      <div className="auth-layout__card">
        <Outlet />
      </div>
    </div>
  )
}