import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import {
  BUSINESS_CATEGORIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
} from '@/constants/categories'
import { BrandMark } from '@/components/BrandLogo/BrandLogo'
import { BRAND_WORDMARK } from '@/components/BrandLogo/brandWordmark'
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

interface FooterColumnProps {
  title: string
  children: ReactNode
}

/**
 * ستون لینک فوتر: در دسکتاپ همیشه باز است و در موبایل (<= 640px) به
 * آکاردئون تبدیل می‌شود. لیست لینک‌ها همیشه در DOM/SSR باقی می‌مانند تا
 * Googlebot همهٔ پیوندهای داخلی را بدون تغییر بخزد.
 */
function FooterColumn({ title, children }: FooterColumnProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className={`footer__column${open ? ' footer__column--open' : ''}`}>
      <h3 className="footer__title">
        <button
          type="button"
          className="footer__trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span>{title}</span>
          <ChevronDown size={18} className="footer__chevron" aria-hidden="true" />
        </button>
      </h3>
      <div id={panelId} className="footer__panel">
        <div className="footer__panel-inner">{children}</div>
      </div>
    </div>
  )
}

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
          <Link to={ROUTE_PATTERNS.home} className="footer__brand-link">
            <span className="footer__brand-badge" aria-hidden="true">
              <BrandMark size={26} />
            </span>
            <span className="footer__logo">{BRAND_WORDMARK}</span>
          </Link>
          <p className="footer__text">
            خبر روز سوئد به فارسی، کاریابی و استخدام، نیازمندی‌ها و معرفی کسب‌وکارهای ایرانی
            در سوئد.
          </p>
        </div>

        <FooterColumn title="اخبار">
          <ul>
            {newsCategories.map((category) => (
              <li key={category.slug}>
                <Link to={ROUTES.news(category.slug)} className="footer__link">
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </FooterColumn>

        <FooterColumn title="آگهی‌ها و نیازمندی‌ها">
          <ul>
            {CLASSIFIED_CATEGORIES.map((category) => (
              <li key={category.slug}>
                <Link to={ROUTES.classifieds(category.slug)} className="footer__link">
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </FooterColumn>

        <FooterColumn title="کاریابی و کسب‌وکار">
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
        </FooterColumn>

        <FooterColumn title="شهرهای سوئد و دسترسی سریع">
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
            <li>
              <Link to={ROUTE_PATTERNS.about} className="footer__link">
                درباره ما و شناسنامه رسانه
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.support} className="footer__link">
                پشتیبانی و تماس با ما
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.privacy} className="footer__link">
                حریم خصوصی
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.terms} className="footer__link">
                قوانین و مقررات
              </Link>
            </li>
            <li>
              <Link to={ROUTE_PATTERNS.deleteAccount} className="footer__link">
                حذف حساب کاربری
              </Link>
            </li>
          </ul>
        </FooterColumn>
      </div>

      <div className="container footer__bottom">
        <p>© {CURRENT_YEAR} {env.appName} — همه حقوق محفوظ است.</p>
      </div>
    </footer>
  )
}
