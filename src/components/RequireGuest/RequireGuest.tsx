import { Navigate } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'

/**
 * مسیرهای مهمانانه (ورود/ثبت‌نام): فقط برای کاربران مهمان.
 * اگر کاربر وارد شده است، به صفحه اصلی ریدایرکت می‌شود.
 */
export default function RequireGuest({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) return null

  if (user) {
    return <Navigate to={ROUTES.home} replace />
  }

  return <>{children}</>
}