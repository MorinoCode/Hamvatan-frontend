import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import './CookieNotice.css'

const STORAGE_KEY = 'hv_cookie_notice_v1'

/**
 * اطلاعیهٔ شفاف کوکی‌های ضروری (مطابق قوانین حریم خصوصی سوئد / اتحادیهٔ اروپا).
 * این سایت هیچ کوکی تبلیغاتی یا ردیاب شخص ثالثی نمی‌گذارد و فقط از کوکی ضروری نشست استفاده می‌کند.
 */
export default function CookieNotice() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== 'ack') {
        const timer = window.setTimeout(() => setVisible(true), 0)
        return () => window.clearTimeout(timer)
      }
    } catch {
      // دسترسی محدود به localStorage نباید باعث خطا شود.
    }
  }, [])

  if (!visible) return null

  const handleDismiss = () => {
    setVisible(false)
    try {
      window.localStorage.setItem(STORAGE_KEY, 'ack')
    } catch {
      // نادیده گرفته می‌شود.
    }
  }

  return (
    <aside className="cookie-notice" aria-label="اطلاعیه کوکی و حریم خصوصی">
      <p className="cookie-notice__text">
        هم‌وطن برای امنیت نشست و کارکرد سایت فقط از کوکی‌های ضروری استفاده می‌کند و هیچ ردیاب تبلیغاتی ندارد.{' '}
        <Link to={ROUTES.privacy} className="cookie-notice__link">
          حریم خصوصی
        </Link>
      </p>
      <button type="button" className="btn btn--primary btn--sm" onClick={handleDismiss}>
        متوجه شدم
      </button>
    </aside>
  )
}
