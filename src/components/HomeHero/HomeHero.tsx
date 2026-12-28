import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import HeroBackground from './HeroBackground'
import './HomeHero.css'

/**
 * بخش معرفی صفحهٔ اصلی هم‌وطن: شخصیت تعاملی با رنگ‌های پرچم سوئد،
 * پیام اصلی سایت و جست‌وجوی سراسری در هر چهار بخش.
 */
export default function HomeHero() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const clean = query.trim()
    navigate(clean ? ROUTES.search(clean) : ROUTES.search())
  }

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
        <form className="home-hero__search" role="search" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="home-hero-search-input">
            جست‌وجوی سراسری در هم‌وطن
          </label>
          <input
            id="home-hero-search-input"
            className="home-hero__search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجو در اخبار، مشاغل و آگهی‌ها…"
            maxLength={80}
          />
          <button type="submit" className="btn btn--primary btn--sm">
            جست‌وجو
          </button>
        </form>
      </div>
    </section>
  )
}
