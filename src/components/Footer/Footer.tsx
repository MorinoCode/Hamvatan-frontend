import { Link } from 'react-router-dom'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import {
  BUSINESS_CATEGORIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
} from '@/constants/categories'
import { BRAND_WORDMARK } from '@/components/BrandLogo/BrandLogo'
import { env } from '@/config/env'
import { useNewsCategories } from '@/hooks/useNews'
import './Footer.css'

const CURRENT_YEAR = new Date().getFullYear()

const TOP_CITY_HUBS = [
  { to: ROUTES.jobCity('stockholm', 'it'), label: 'کار IT در استکهلم' },
  { to: ROUTES.businessCity('stockholm', 'restaurant'), label: 'رستوران ایرانی استکهلم' },
  { to: ROUTES.jobCity('goteborg', 'restaurant'), label: 'کار رستوران در گوتنبرگ' },
  { to: ROUTES.businessCity('goteborg', 'restaurant'), label: 'رستوران ایرانی گوتنبرگ' },
]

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
            خبر روز سوئد به فارسی، کاریابی و استخدام، نیازمندی‌ها و معرفی کسب‌وکارهای ایرانی
            در سوئد.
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
          <h3 className="footer__title">آگهی‌ها و نیازمندی‌ها</h3>
          <ul>
            {CLASSIFIED_CATEGORIES.map((category) => (
              <li key={category.slug}>
                <Link to={ROUTES.classifieds(category.slug)} className="footer__link">
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__column">
          <h3 className="footer__title">کاریابی و کسب‌وکار</h3>
          <ul>
            {JOB_CATEGORIES.slice(0, 4).map((category) => (
              <li key={`job-${category.slug}`}>
                <Link to={ROUTES.jobs(category.slug)} className="footer__link">
                  استخدام {category.label}
                </Link>
              </li>
            ))}
            {BUSINESS_CATEGORIES.slice(0, 4).map((category) => (
              <li key={`biz-${category.slug}`}>
                <Link to={ROUTES.businesses(category.slug)} className="footer__link">
                  کسب‌وکارهای {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__column">
          <h3 className="footer__title">شهرهای سوئد و دسترسی سریع</h3>
          <ul>
            {TOP_CITY_HUBS.map((hub) => (
              <li key={hub.to}>
                <Link to={hub.to} className="footer__link">
                  {hub.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to={ROUTE_PATTERNS.jobs} className="footer__link">
                همه آگهی‌های کاری
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.businesses} className="footer__link">
                همه کسب‌وکارهای ایرانی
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
