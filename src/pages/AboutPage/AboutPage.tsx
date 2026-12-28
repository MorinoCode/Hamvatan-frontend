import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ROUTE_PATTERNS } from '@/config/routes'
import { env } from '@/config/env'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { organizationNode } from '@/lib/structuredData'
import '@/pages/LegalPage/LegalPage.css'

export default function AboutPage() {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => [organizationNode(origin)], [origin])
  useDocumentTitle('درباره ما و شناسنامه رسانه')
  usePageHead({
    title: 'درباره ما و شناسنامه رسانه',
    description: `آشنایی با ${env.appName}، ناشر، خط‌مشی تحریریه، شفافیت منابع خبری و راه‌های تماس برای ایرانیان مقیم سوئد.`,
    path: ROUTE_PATTERNS.about,
    type: 'website',
    jsonLd,
  })

  return (
    <div className="container page legal-page">
      <ArticleHeader
        title="درباره هم‌وطن و شناسنامه رسانه"
        lead="پایگاه مستقل خبر، کاریابی، نیازمندی‌ها و دایرکتوری کسب‌وکارهای فارسی‌زبان در سوئد."
      />

      <div className="legal-card">
        <section className="legal-section">
          <h2>۱. معرفی و مالکیت رسانه</h2>
          <p>
            {env.appName} یک رسانه و پلتفرم جامعه‌محور مستقر در سوئد است که با هدف اطلاع‌رسانی
            شفاف و دقیق به زبان فارسی (و نسخهٔ دوزبانهٔ سوئدی برای خبرهای منتخب) و ایجاد پل ارتباطی
            میان فارسی‌زبانان، کارفرمایان و کسب‌وکارهای فعال در سوئد فعالیت می‌کند.
          </p>
        </section>

        <section className="legal-section">
          <h2>۲. خط‌مشی تحریریه و شفافیت منابع خبری</h2>
          <ul className="legal-list">
            <li>
              <strong>انتساب شفاف منبع:</strong> خبرهای برگرفته از رسانه‌ها و نهادهای رسمی سوئد
              (مانند ادارات دولتی و خبرگزاری‌های معتبر سوئد) همواره همراه با نام و لینک مستقیم منبع اصلی
              و تاریخ انتشار منتشر می‌شوند.
            </li>
            <li>
              <strong>بازبینی انسانی:</strong> تمامی مطالب خبری، آگهی‌های شغلی و نیازمندی‌ها پیش از انتشار
              یا پس از گزارش کاربران توسط تیم تحریریه و بازبینی بررسی می‌شوند.
            </li>
            <li>
              <strong>تفکیک خبر از تبلیغ:</strong> هرگونه بنر یا کارت تبلیغاتی به‌طور آشکار با برچسب
              «تبلیغ» مشخص می‌شود و هیچ محتوای پولی به‌عنوان خبر مستقل منتشر نمی‌شود.
            </li>
            <li>
              <strong>اصلاح و شفافیت:</strong> در صورت مشاهدهٔ خطا در متن یا ترجمهٔ یک خبر، از طریق
              دکمهٔ «گزارش این محتوا» در انتهای همان خبر یا صفحهٔ پشتیبانی اطلاع دهید تا بررسی و اصلاح شود.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>۳. اطلاعات ناشر و تماس تحریریه</h2>
          <p>
            برای ارتباط با تیم تحریریه، اصلاح خبر، درخواست‌های حقوقی یا همکاری تجاری می‌توانید از طریق
            نشانی ایمیل <a href="mailto:info@hamvatan.se" dir="ltr">info@hamvatan.se</a> یا صفحهٔ پشتیبانی
            با ما در تماس باشید.
          </p>
          <p className="legal-meta">حوزهٔ پوشش: سوئد (Stockholm, Göteborg, Malmö و سراسر سوئد)</p>
        </section>

        <div className="legal-actions">
          <Link to={ROUTE_PATTERNS.support} className="btn btn--primary">
            پشتیبانی و تماس با ما
          </Link>
          <Link to={ROUTE_PATTERNS.privacy} className="btn btn--ghost">
            سیاست حریم خصوصی
          </Link>
          <Link to={ROUTE_PATTERNS.terms} className="btn btn--ghost">
            قوانین و مقررات
          </Link>
        </div>
      </div>
    </div>
  )
}
