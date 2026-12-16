import type { HTMLAttributes, ReactNode } from 'react'
import './RelatedSection.css'

interface RelatedSectionProps {
  id: string
  title: ReactNode
  /** کنار تیتر؛ مثلاً لینک «بیشتر از دستهٔ …». */
  action?: ReactNode
  children: ReactNode
  className?: string
  attrs?: Pick<HTMLAttributes<HTMLElement>, 'lang' | 'dir'>
}

/** بخش تمام‌عرض «مرتبط/مشابه» پایین صفحه‌های جزئیات، با تیتر و اکشن هم‌ردیف. */
export default function RelatedSection({ id, title, action, children, className, attrs }: RelatedSectionProps) {
  return (
    <section className={['related-section', className].filter(Boolean).join(' ')} aria-labelledby={id} {...attrs}>
      <div className="related-section__head">
        <h2 className="related-section__title" id={id}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
