import { Link } from 'react-router-dom'
import './HubCard.css'

interface HubCardProps {
  to: string
  title: string
  hint: string
  /** رنگ کارت: آبی یا زرد پرچم سوئد */
  tone?: 'blue' | 'yellow'
}

/**
 * کارت یک بخش سایت در نوار زیر هیرو. هر چهار بخش (اخبار، کسب‌وکار، کاریابی،
 * متفرقه) از همین یک کامپوننت ساخته می‌شوند. در حالت عادی کارت با رنگ بخش
 * (آبی یا زرد) پر است و در هاور/فوکوس سفید می‌شود.
 */
export default function HubCard({ to, title, hint, tone = 'blue' }: HubCardProps) {
  return (
    <Link to={to} className={`hub-card hub-card--${tone}`}>
      <span className="hub-card__title">{title}</span>
      <span className="hub-card__hint">{hint}</span>
    </Link>
  )
}
