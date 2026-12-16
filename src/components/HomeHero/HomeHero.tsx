import HeroBackground from './HeroBackground'
import './HomeHero.css'

/**
 * بخش معرفی صفحهٔ اصلی هم‌وطن: شخصیت تعاملی با رنگ‌های پرچم سوئد،
 * و پیام اصلی سایت.
 */
export default function HomeHero() {
  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <HeroBackground />
      <div className="home-hero__content">
        <h1 id="home-hero-title" className="home-hero__title">
          خبر و کسب‌وکار ایرانیان سوئد
        </h1>
        {/* متن معرفی باید هر چهار بخش سایت را نام ببرد: اخبار، معرفی کسب‌وکار،
            آگهی کاری و آگهی متفرقه. */}
        <p className="home-hero__text">
          اخبار سوئد به فارسی، آگهی‌های کاری، معرفی کسب‌وکارها و خرید و فروش، همه در یک جا.
        </p>
      </div>
    </section>
  )
}
