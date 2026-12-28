import { Link } from 'react-router-dom'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ROUTE_PATTERNS } from '@/config/routes'
import { env } from '@/config/env'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import '@/pages/LegalPage/LegalPage.css'

export default function TermsPage() {
  useDocumentTitle('قوانین و مقررات استفاده')
  usePageHead({
    title: 'قوانین و مقررات استفاده',
    description: `شرایط استفاده، قواعد انتشار آگهی، سیاست عدم تحمل محتوای نامناسب و رسیدگی به گزارش‌ها در ${env.appName}.`,
    path: ROUTE_PATTERNS.terms,
    type: 'website',
  })

  return (
    <div className="container page legal-page">
      <ArticleHeader
        title="قوانین و مقررات استفاده (EULA)"
        lead={`استفاده از وب‌سایت و اپلیکیشن ${env.appName} و ثبت آگهی به معنای پذیرش شرایط زیر است.`}
      />

      <div className="legal-card">
        <section className="legal-section">
          <h2>۱. سیاست عدم تحمل محتوای نامناسب و سوءاستفاده (UGC)</h2>
          <p>
            در {env.appName} هیچ‌گونه تحملی نسبت به محتوای غیرقانونی، کلاهبرداری، فریب، نفرت‌پراکنی،
            آزار و اذیت، محتوای غیراخلاقی، نقض حق نشر یا انتشار اطلاعات خصوصی دیگران بدون اجازه وجود ندارد.
            تمامی آگهی‌های کاری و متفرقه پیش از انتشار عمومی توسط تیم بازبینی بررسی می‌شوند.
          </p>
        </section>

        <section className="legal-section">
          <h2>۲. گزارش تخلف، مسدودسازی و رسیدگی حداکثر ۲۴ ساعته</h2>
          <ul className="legal-list">
            <li>
              در صفحهٔ هر خبر، آگهی کاری، آگهی متفرقه و پروفایل کسب‌وکار، دکمهٔ «گزارش این محتوا» در دسترس است.
            </li>
            <li>
              کاربران می‌توانند آگهی‌های ناخواسته یا مزاحم را فوراً از نمای خود پنهان/مسدود کنند.
            </li>
            <li>
              تیم پشتیبانی متعهد است گزارش‌های تخلف را ظرف حداکثر ۲۴ ساعت بررسی کند و در صورت احراز
              تخلف، محتوا را حذف و دسترسی متخلف را مسدود نماید.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>۳. مسئولیت آگهی‌دهندگان و معاملات</h2>
          <p>
            مسئولیت صحت اطلاعات آگهی‌های شغلی، نیازمندی‌ها و معاملات میان کاربران بر عهدهٔ طرفین معامله است.
            {env.appName} هیچ پرداخت مستقیمی میان خریدار و فروشنده انجام نمی‌دهد و همواره توصیه می‌کند
            پیش از پرداخت وجه، هویت و شرایط آگهی‌دهنده را بررسی کنید.
          </p>
        </section>

        <section className="legal-section">
          <h2>۴. مالکیت محتوا و خبرها</h2>
          <p>
            اخبار منتشرشده در هم‌وطن با ذکر نام و لینک منبع اصلی و به‌منظور اطلاع‌رسانی به جامعهٔ فارسی‌زبان
            سوئد تهیه و ترجمه می‌شوند. تبلیغات و محتوای حمایت‌شده همواره با برچسب واضح «تبلیغ» مشخص هستند.
          </p>
        </section>

        <div className="legal-actions">
          <Link to={ROUTE_PATTERNS.privacy} className="btn btn--primary">
            سیاست حریم خصوصی
          </Link>
          <Link to={ROUTE_PATTERNS.support} className="btn btn--ghost">
            گزارش مشکل یا تماس با پشتیبانی
          </Link>
        </div>
      </div>
    </div>
  )
}
