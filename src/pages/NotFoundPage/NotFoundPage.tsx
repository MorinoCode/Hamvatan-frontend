import { Link } from 'react-router-dom'
import { ArrowFillButton } from '@/components/ui/arrow-fill-button'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { NEWS_CATEGORIES } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useNewsCategories } from '@/hooks/useNews'
import './NotFoundPage.css'

/**
 * صفحهٔ ۴۰۴ بازیابی‌محور.
 *
 * وضعیت HTTP/سئو از قبل درست بود (`404` واقعی + `noindex, follow`)، ولی کاربر
 * فقط دکمهٔ «خانه» داشت و هر لینک شکسته به بن‌بست می‌رسید. اینجا سه راه خروج
 * هست: جست‌وجوی واقعی روی فهرست اخبار (`GET /news?q=…` — همان پارامتری که API
 * می‌شناسد و هیچ درخواستی در خود ۴۰۴ لازم ندارد)، پیوند بخش‌های اصلی، و آرشیو
 * مسیرمحور هر دستهٔ خبر. همهٔ این‌ها در HTML سرور رندر می‌شوند تا `follow`
 * روی ۴۰۴ به صفحات زنده اشاره کند.
 */
export default function NotFoundPage() {
  useDocumentTitle('صفحه پیدا نشد')
  usePageHead({
    title: 'صفحه پیدا نشد',
    description: 'آدرس وجود ندارد یا جابه‌جا شده است. جست‌وجو کنید یا از بخش‌های زیر ادامه دهید.',
    path: null,
    type: 'website',
    noindex: true,
  })
  // لینک موضوع‌ها از فهرست دیتابیسی؛ ثابت فقط fallback رنگ‌آمیزی اولیه است.
  const categories = useNewsCategories().data
  const newsCategories = categories?.length
    ? categories.map((entry) => ({ slug: entry.slug, label: entry.name }))
    : NEWS_CATEGORIES

  return (
    <div className="container page not-found">
      <span className="not-found__code">۴۰۴</span>
      <h1 className="not-found__title">این صفحه پیدا نشد</h1>
      <p className="not-found__text">
        آدرس وجود ندارد یا جابه‌جا شده است. جست‌وجو کنید یا از بخش‌های زیر ادامه دهید.
      </p>

      {/* بدون جاوااسکریپت هم کار می‌کند: مرورگر خودش ?q= را به فهرست می‌فرستد. */}
      <form className="not-found__search" role="search" action={ROUTE_PATTERNS.news} method="get">
        <input
          className="not-found__input"
          type="search"
          name="q"
          minLength={2}
          maxLength={64}
          placeholder="جست‌وجو در اخبار…"
          aria-label="جست‌وجو در اخبار"
        />
        <button className="btn btn--primary" type="submit">
          جست‌وجو
        </button>
      </form>

      <nav className="not-found__links" aria-label="بخش‌های اصلی سایت">
        <Link to={ROUTE_PATTERNS.news}>اخبار</Link>
        <Link to={ROUTE_PATTERNS.jobs}>آگهی‌های کاری</Link>
        <Link to={ROUTE_PATTERNS.classifieds}>آگهی‌های متفرقه</Link>
        <Link to={ROUTE_PATTERNS.businesses}>کسب‌وکارها</Link>
        <Link to={ROUTE_PATTERNS.advertise}>تبلیغات</Link>
      </nav>

      <nav className="not-found__links not-found__links--muted" aria-label="موضوع‌های خبر">
        {newsCategories.map((category) => (
          <Link key={category.slug} to={ROUTES.news(category.slug)}>
            {category.label}
          </Link>
        ))}
      </nav>

      <ArrowFillButton to={ROUTE_PATTERNS.home}>
        بازگشت به صفحه اصلی
      </ArrowFillButton>
    </div>
  )
}
