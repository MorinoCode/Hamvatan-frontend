import type { ReactNode } from 'react'
import './CardStats.css'

export interface CardStat {
  /** برچسب کوچک، مثل «منبع» یا «حقوق» */
  label: string
  value: ReactNode
  /** آخرین ستون را به انتهای ردیف (چپ در RTL) می‌چسباند */
  end?: boolean
  className?: string
}

/**
 * ردیف آمار پایین کارت‌ها (خبر، آگهی کاری و…): مقدار پررنگ، برچسب کوچک بالای
 * آن و خط عمودی بین ستون‌ها. ستون‌های بدون مقدار نشان داده نمی‌شوند.
 */
export default function CardStats({ items, className }: { items: CardStat[]; className?: string }) {
  const visible = items.filter((item) => item.value !== null && item.value !== undefined && item.value !== '')
  if (visible.length === 0) return null
  return (
    <dl className={['card-stats', className].filter(Boolean).join(' ')}>
      {visible.map((item) => (
        <div
          key={item.label}
          className={['card-stats__item', item.end && 'card-stats__item--end', item.className]
            .filter(Boolean)
            .join(' ')}
        >
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
