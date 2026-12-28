import { Link } from 'react-router-dom'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ROUTE_PATTERNS } from '@/config/routes'
import { env } from '@/config/env'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import '@/pages/LegalPage/LegalPage.css'

export default function SupportPage() {
  useDocumentTitle('پشتیبانی و تماس با ما')
  usePageHead({
    title: 'پشتیبانی و تماس با ما',
    description: `راه‌های تماس با تیم پشتیبانی ${env.appName}، گزارش خطای اپلیکیشن، پیگیری آگهی و درخواست‌های حریم خصوصی.`,
    path: ROUTE_PATTERNS.support,
    type: 'website',
  })

  return (
    <div className="container page legal-page">
      <ArticleHeader
        title="پشتیبانی و تماس با ما"
        lead={`سوال، مشکل فنی در اپلیکیشن iOS/Android یا وب‌سایت، یا نیاز به پیگیری آگهی دارید؟ تیم ${env.appName} پاسخ‌گو است.`}
      />

      <div className="legal-card">
        <section className="legal-section">
          <h2>۱. راه‌های ارتباطی مستقیم</h2>
          <ul className="legal-list">
            <li>
              <strong>پشتیبانی کاربران و گزارش مشکل اپلیکیشن:</strong>{' '}
              <a href="mailto:support@hamvatan.se" dir="ltr">support@hamvatan.se</a>
            </li>
            <li>
              <strong>تحریریه و اصلاح اخبار:</strong>{' '}
              <a href="mailto:editorial@hamvatan.se" dir="ltr">editorial@hamvatan.se</a>
            </li>
            <li>
              <strong>حریم خصوصی و درخواست‌های GDPR:</strong>{' '}
              <a href="mailto:privacy@hamvatan.se" dir="ltr">privacy@hamvatan.se</a>
            </li>
          </ul>
          <p className="legal-meta">
            زمان پاسخ‌گویی معمول: حداکثر ۲۴ ساعت کاری. گزارش‌های تخلف محتوایی در اولویت فوری بررسی می‌شوند.
          </p>
        </section>

        <section className="legal-section">
          <h2>۲. دسترسی سریع به خدمات</h2>
          <ul className="legal-list">
            <li>
              برای حذف دائمی حساب کاربری و داده‌ها از صفحهٔ{' '}
              <Link to={ROUTE_PATTERNS.deleteAccount}>حذف حساب کاربری</Link> اقدام کنید.
            </li>
            <li>
              برای گزارش یک خبر، آگهی یا کسب‌وکار نامناسب، از دکمهٔ «گزارش این محتوا» در پایین همان صفحه استفاده کنید.
            </li>
            <li>
              برای هماهنگی تبلیغات، از فرم <Link to={ROUTE_PATTERNS.advertise}>درخواست تبلیغات</Link> استفاده کنید.
            </li>
          </ul>
        </section>

        <div className="legal-actions">
          <Link to={ROUTE_PATTERNS.deleteAccount} className="btn btn--primary">
            حذف حساب کاربری
          </Link>
          <Link to={ROUTE_PATTERNS.about} className="btn btn--ghost">
            درباره ما و شناسنامه رسانه
          </Link>
          <Link to={ROUTE_PATTERNS.privacy} className="btn btn--ghost">
            سیاست حریم خصوصی
          </Link>
        </div>
      </div>
    </div>
  )
}
