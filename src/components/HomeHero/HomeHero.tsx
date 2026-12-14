import { Link } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'
import { ROUTE_PATTERNS } from '@/config/routes'
import './HomeHero.css'

/**
 * کارت معرفی صفحهٔ اصلی: پیام اصلی سایت و دکمهٔ شروع.
 * پس‌زمینه‌اش پرچم سوئد است (آبی با صلیب زرد).
 */
export default function HomeHero() {
  const [searchParams] = useSearchParams()
  const activeSearch = (searchParams.get('q') ?? '').trim()

  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero__content">
        <span className="badge badge--accent">پلتفرم فارسی‌زبانان سوئد</span>
        <h1 id="home-hero-title" className="home-hero__title">
          خبر روز سوئد، به زبان فارسی
        </h1>
        {/* متن معرفی باید هر چهار بخش سایت را نام ببرد: اخبار، معرفی کسب‌وکار،
            آگهی کاری و آگهی متفرقه. */}
        <p className="home-hero__text">
          مهم‌ترین خبرهای سوئد را به فارسی بخوانید، کسب‌وکارهای ایرانیان را بشناسید و
          کار، خانه و خدمات را در آگهی‌های کاری و متفرقه پیدا کنید.
        </p>
        <div className="home-hero__actions">
          <Link to={ROUTE_PATTERNS.news} className="btn btn--primary">
            خواندن اخبار
          </Link>
        </div>
        <div className="home-hero__search">
          <form role="search" className="home-hero__search-form" action={ROUTE_PATTERNS.news} method="get">
            <input
              type="search"
              name="q"
              value={activeSearch}
              placeholder="جست‌وجو در اخبار، آگهی‌ها و کسب‌وکارها..."
              className="home-hero__search-input"
              aria-label="جست‌وجو در کل سایت"
              maxLength={64}
            />
            <button type="submit" className="btn btn--primary home-hero__search-btn">
              جست‌وجو
            </button>
          </form>
        </div>
        <div className="home-hero__actions">
          <Link to={ROUTE_PATTERNS.news} className="btn btn--primary">
            خواندن اخبار
          </Link>
        </div>
      </div>
    </section>
  )
}
