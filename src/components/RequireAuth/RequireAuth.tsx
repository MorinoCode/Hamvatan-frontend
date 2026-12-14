import { Navigate, useLocation } from 'react-router-dom'
import PageLoader from '@/components/PageLoader/PageLoader'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'

/**
 * مسیرهای محافظت‌شده: فقط برای کاربران واردشده.
 * اگر کاربر وارد نشده است، به صفحه ورود ریدایرکت می‌شود (با پارامتر redirect
 * تا بعد از ورود به همان صفحه برگردد).
 */
export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const { pathname } = useLocation()

  if (isLoading) return <PageLoader label="در بررسی وضعیت ورود…" />

  if (!user) {
    return <Navigate to={ROUTES.login} state={{ from: pathname }} replace />
  }

  return <>{children}</>
}