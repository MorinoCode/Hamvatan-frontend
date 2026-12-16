import type { HTMLAttributes, ReactNode } from 'react'
import './DetailLayout.css'

interface DetailLayoutProps {
  children: ReactNode
  /** ستون کناری چسبان (دکمه‌ها، خلاصه)؛ در موبایل زیر متن می‌آید. */
  aside?: ReactNode
  asideClassName?: string
  asideAttrs?: Pick<HTMLAttributes<HTMLElement>, 'lang' | 'dir'>
  className?: string
}

/**
 * چیدمان دوستونهٔ صفحه‌های جزئیات (خبر، آگهی کاری و…): متن با عرض خوانا و
 * ستون کناری چسبان. زیر ۹۶۰px همه زیر هم.
 */
export default function DetailLayout({ children, aside, asideClassName, asideAttrs, className }: DetailLayoutProps) {
  return (
    <div className={['detail-layout', !aside && 'detail-layout--single', className].filter(Boolean).join(' ')}>
      <div className="detail-layout__main">{children}</div>
      {aside && (
        <aside className={['detail-layout__aside', asideClassName].filter(Boolean).join(' ')} {...asideAttrs}>
          {aside}
        </aside>
      )}
    </div>
  )
}
