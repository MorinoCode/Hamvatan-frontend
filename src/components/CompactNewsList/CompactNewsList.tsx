import { Link } from 'react-router-dom'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { newsDetailPath } from '@/lib/newsLocale'
import { formatDate } from '@/utils/format'
import type { NewsItem } from '@/types'
import './CompactNewsList.css'

/**
 * فهرست فشردهٔ خبر (تصویر کوچک + تیتر + تاریخ؛ نام لینک فقط تیتر است) برای ستون کناری و «اخبار مرتبط».
 * همیشه نسخهٔ فارسیِ خبر لینک می‌شود: نسخهٔ سوئدی ممکن است وجود نداشته باشد و
 * آن نشانی ۳۰۲ بخورد. تصویر تزئینی است (alt خالی) چون تیتر کنارش آمده.
 */
interface CompactNewsListProps {
  items: NewsItem[]
  /** list: همیشه ردیفی. grid: در عرض کافی کارت‌های کنار هم، در موبایل ردیفی. */
  layout?: 'list' | 'grid'
  className?: string
}

export default function CompactNewsList({ items, layout = 'list', className }: CompactNewsListProps) {
  return (
    <ul className={['compact-news', `compact-news--${layout}`, className].filter(Boolean).join(' ')}>
      {items.map((entry) => (
        <li key={entry.id} className="compact-news__item">
          <div className="compact-news__text">
            <Link className="compact-news__link" to={newsDetailPath(entry.slug, 'fa')}>
              {entry.title}
            </Link>
            <span className="compact-news__date">{formatDate(entry.publishedAt)}</span>
          </div>
          {entry.image ? (
            <ResponsiveImage
              className="compact-news__thumb"
              src={entry.image}
              alt=""
              sizes="84px"
              width={84}
              height={64}
            />
          ) : (
            <span className="compact-news__thumb compact-news__thumb--empty" aria-hidden="true" />
          )}
        </li>
      ))}
    </ul>
  )
}
