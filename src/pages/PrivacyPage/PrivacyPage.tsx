import { Link } from 'react-router-dom'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ROUTE_PATTERNS } from '@/config/routes'
import { env } from '@/config/env'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import '@/pages/LegalPage/LegalPage.css'

export default function PrivacyPage() {
  useDocumentTitle('سیاست حریم خصوصی')
  usePageHead({
    title: 'سیاست حریم خصوصی',
    description: `نحوه جمع‌آوری، نگهداری، حفاظت و حذف داده‌های کاربران در ${env.appName} مطابق GDPR و قوانین App Store و Google Play.`,
    path: ROUTE_PATTERNS.privacy,
    type: 'website',
  })

  return (
    <div className="container page legal-page">
      <ArticleHeader
        title="سیاست حریم خصوصی"
        lead={`شفافیت دربارهٔ داده‌هایی که در وب‌سایت و اپلیکیشن ${env.appName} دریافت، پردازش یا ذخیره می‌شوند.`}
      />

      <div className="legal-card">
        <section className="legal-section">
          <h2>۱. داده‌هایی که جمع‌آوری می‌کنیم</h2>
          <ul className="legal-list">
            <li>
              <strong>حساب کاربری (اختیاری):</strong> نام نمایشی، نشانی ایمیل و رمز عبور هش‌شده
              (با الگوریتم scrypt). مرور خبرها، آگهی‌ها و کسب‌وکارها بدون ساخت حساب امکان‌پذیر است.
            </li>
            <li>
              <strong>آگهی‌ها و درخواست‌های تبلیغ:</strong> عنوان، توضیحات، شهر، دسته، تصویر بارگذاری‌شده
              و اطلاعات تماس (ایمیل یا شماره تلفن) که خود کاربر برای نمایش یا پیگیری وارد می‌کند.
            </li>
            <li>
              <strong>اعلان‌های پوش (اختیاری):</strong> در صورت فعال‌سازی دستی توسط کاربر، شناسهٔ دستگاه
              (توکن FCM/APNs یا اشتراک Web Push) و دسته‌های انتخابی اعلان.
            </li>
            <li>
              <strong>گزارش تخلف و امنیت:</strong> دلیل گزارش، توضیح اختیاری، و داده‌های فنی پایه
              (مانند نشانی IP برای جلوگیری از اسپم و حملات امنیتی).
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>۲. نحوه استفاده و عدم فروش داده</h2>
          <p>
            داده‌های شما صرفاً برای ارائهٔ خدمات پلتفرم، ارسال اعلان‌های درخواستی، بررسی آگهی‌ها،
            پاسخ به گزارش‌های تخلف و حفظ امنیت سرویس استفاده می‌شوند. ما اطلاعات شخصی کاربران را
            به اشخاص ثالث نمی‌فروشیم و از SDKهای تبلیغاتی ردیاب (مانند IDFA یا ردیاب‌های بین‌اپلیکیشنی)
            استفاده نمی‌کنیم.
          </p>
        </section>

        <section className="legal-section">
          <h2>۳. سرویس‌های زیرساختی همکار</h2>
          <p>
            برای ارسال اعلان‌های پوش موبایل از سرویس‌های رسمی Apple Push Notification service (APNs) و
            Firebase Cloud Messaging (FCM) و برای ارسال ایمیل‌های سیستمی (تأیید ایمیل، بازیابی رمز،
            رسید آگهی) از سرویس ایمیل تراکنشی استفاده می‌شود. پیام‌های دستیار راهنمای سایت به‌صورت
            محلی پردازش می‌شوند و برای مدل‌های بیرونی ارسال یا ذخیره نمی‌شوند.
          </p>
        </section>

        <section className="legal-section">
          <h2>۴. نگهداری، حقوق GDPR و حذف داده</h2>
          <p>
            مطابق مقررات حفاظت از دادهٔ اتحادیه اروپا (GDPR)، شما حق دسترسی، اصلاح و حذف دائمی
            حساب و داده‌های شخصی خود را دارید. کاربران دارای حساب می‌توانند هر زمان از داخل اپلیکیشن
            (بخش «حساب کاربری») یا از صفحهٔ اختصاصی حذف حساب اقدام کنند. پس از حذف حساب، نشست‌ها،
            توکن‌های ورود و اشتراک‌های اعلان بلافاصله پاک می‌شوند.
          </p>
        </section>

        <div className="legal-actions">
          <Link to={ROUTE_PATTERNS.deleteAccount} className="btn btn--primary">
            حذف حساب و داده‌ها
          </Link>
          <Link to={ROUTE_PATTERNS.terms} className="btn btn--ghost">
            قوانین و مقررات
          </Link>
          <Link to={ROUTE_PATTERNS.support} className="btn btn--ghost">
            تماس با پشتیبانی
          </Link>
        </div>
      </div>
    </div>
  )
}
