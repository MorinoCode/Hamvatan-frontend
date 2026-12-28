import type { ReactNode } from 'react'
import './DetailFacts.css'

export interface DetailFact {
  key: string
  label: string
  value: ReactNode
  icon?: ReactNode
}

interface DetailFactsProps {
  items: DetailFact[]
  /** تیتر اختیاری کارت، مثل «تماس با آگهی‌دهنده». */
  title?: string
  /** وقتی هیچ ردیفی نیست، به‌جای فهرست نشان داده می‌شود. */
  empty?: ReactNode
  className?: string
}

/** کارت خلاصهٔ مشخصات (دسته، شهر، حقوق، تماس…) در ستون کناری صفحه‌های جزئیات. */
export default function DetailFacts({ items, title, empty, className }: DetailFactsProps) {
  return (
    <section
      className={['detail-facts', className].filter(Boolean).join(' ')}
      aria-label={title}
    >
      {title && <h2 className="detail-facts__title">{title}</h2>}
      {items.length > 0 ? (
        <dl className="detail-facts__list">
          {items.map((item) => (
            <div key={item.key} className="detail-facts__row">
              <dt className="detail-facts__term">
                {item.icon && (
                  <span className="detail-facts__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span className="detail-facts__label">{item.label}</span>
              </dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        empty && <p className="detail-facts__empty">{empty}</p>
      )}
    </section>
  )
}
