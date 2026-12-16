import { Link } from 'react-router-dom'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { CLASSIFIED_CATEGORIES, NEWS_CATEGORIES } from '@/constants/categories'
import { BRAND_WORDMARK } from '@/components/BrandLogo/BrandLogo'
import { env } from '@/config/env'
import { useNewsCategories } from '@/hooks/useNews'
import './Footer.css'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  // فهرست دیتابیسی است؛ ثابت فقط تا رسیدن داده برای رنگ‌آمیزی اولیه می‌ماند.
  const categories = useNewsCategories().data
  const newsCategories = categories?.length
    ? categories.map((entry) => ({ slug: entry.slug, label: entry.name }))
    : NEWS_CATEGORIES

  return (
    // پابرگ سایت فارسی است حتی وقتی سند (صفحهٔ /sv خبر) sv/ltr می‌شود.
    <footer className="footer" lang="fa" dir="rtl">
      <div className="container footer__grid">
        <div className="footer__brand">
          <span className="footer__logo">{BRAND_WORDMARK}</span>
          <p className="footer__text">
            خبر روز سوئد به فارسی، آگهی‌های کاریابی و آگهی‌های متفرقه برای جامعه ایرانی
            سوئد.
          </p>
        </div>

        <div className="footer__column">
          <h3 className="footer__title">اخبار</h3>
          <ul>
            {newsCategories.map((category) => (
              <li key={category.slug}>
                <Link to={ROUTES.news(category.slug)} className="footer__link">
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__column">
          <h3 className="footer__title">آگهی‌ها</h3>
          <ul>
            {CLASSIFIED_CATEGORIES.slice(0, 5).map((category) => (
              <li key={category.slug}>
                <Link
                  to={`${ROUTE_PATTERNS.classifieds}?category=${category.slug}`}
                  className="footer__link"
                >
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__column">
          <h3 className="footer__title">دسترسی سریع</h3>
          <ul>
            <li>
              <Link to={ROUTE_PATTERNS.jobs} className="footer__link">
                آگهی‌های کاری
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.businesses} className="footer__link">
                کسب‌وکارهای ایرانی
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.advertise} className="footer__link">
                درخواست تبلیغات
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="container footer__bottom">
        <p>© {CURRENT_YEAR} {env.appName} — همه حقوق محفوظ است.</p>
      </div>
    </footer>
  )
}
