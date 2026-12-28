import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from '@/components/BottomNav/BottomNav'
import ChatWidget from '@/components/ChatWidget/ChatWidget'
import CookieNotice from '@/components/CookieNotice/CookieNotice'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import Footer from '@/components/Footer/Footer'
import Header from '@/components/Header/Header'
import { useScrollRestoration } from '@/hooks/useScrollRestoration'
import './Layout.css'

export default function Layout() {
  const { pathname } = useLocation()
  // رفتن به مسیر تازه از بالای صفحه، و بازگشت به همان موقعیت در Back/Forward.
  // جزئیات و محدودیت‌ها در خود هوک ثبت شده‌اند.
  useScrollRestoration()

  return (
    <div className="layout">
      {/* اولین عنصر قابل فوکوس سند: کاربر کیبورد/صفحه‌خوان بدون رد کردن ~۶ لینک
          هدر، مستقیم به محتوا می‌رود. تا فوکوس نگیرد از دید پنهان است. */}
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>

      <Header />

      {/* هر صفحه بنر «بالای صفحه» اختصاصی خودش را داخل همان صفحه رندر می‌کند؛
          عمداً هیچ اسلات سراسری مشترکی اینجا نیست. */}
      <main className="layout__main" id="main" tabIndex={-1}>
        {/* مرز خطا فقط دور محتوای مسیر است: خرابی یک صفحه هدر/فوتر/چت را هم
            از بین نمی‌برد. `key={pathname}` مرز را در هر مسیر تازه از نو
            می‌سازد، پس خطای صفحهٔ قبلی روی صفحهٔ بعدی نمی‌ماند (بدون setState
            در lifecycle). مرز سراسری در `App` تور ایمنی خطای خود قالب است. */}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
      <BottomNav />

      {/* دستیار محلی روی همهٔ مسیرها در دسترس است؛ در Layout نصب می‌شود تا
          هر صفحهٔ تازه هم بدون کار اضافه آن را داشته باشد. */}
      <ChatWidget />
      <CookieNotice />
    </div>
  )
}
