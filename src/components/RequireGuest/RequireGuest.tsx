import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { safeRedirectTarget } from '@/lib/safeRedirect'

/**
 * مسیرهای مهمانانه (ورود/ثبت‌نام): فقط برای کاربران مهمان.
 * اگر کاربر وارد شده است، به مقصد داخلی مجاز در `state.from` یا `/account` می‌رود.
 */
export default function RequireGuest({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return null

  if (user) {
    const from = (location.state as { from?: unknown } | null)?.from
    return <Navigate to={safeRedirectTarget(from)} replace />
  }

  return <>{children}</>
}