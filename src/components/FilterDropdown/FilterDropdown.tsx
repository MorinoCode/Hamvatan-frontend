import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Check } from 'lucide-react'
import './FilterDropdown.css'

export interface FilterDropdownItem {
  key: string
  label: string
  /** لینک واقعی (برای فیلترهای مسیرمحور و قابل خزش) */
  to?: string
  /** یا انتخاب با جاوااسکریپت (مثلاً فیلتر ?category= در فهرست کار) */
  onSelect?: () => void
  active?: boolean
}

interface FilterDropdownProps {
  /** نام فهرست برای صفحه‌خوان، مثل «دسته‌های خبر» */
  label: string
  items: FilterDropdownItem[]
  className?: string
}

/**
 * منوی کشویی انتخاب فیلتر (مثلاً دستهٔ خبر). گزینه‌ها لینک واقعی‌اند، نه
 * <select>، تا خزنده هم از فهرست به آرشیو هر دسته برسد؛ فهرست همیشه در HTML
 * هست و فقط وقتی بسته است پنهان می‌شود.
 */
export default function FilterDropdown({ label, items, className }: FilterDropdownProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const current = items.find((item) => item.active) ?? items[0]

  // بستن با کلیک بیرون یا کلید Escape
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        rootRef.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={['filter-dropdown', open && 'is-open', className].filter(Boolean).join(' ')}>
      <button
        type="button"
        className="filter-dropdown__trigger"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${label}: ${current?.label ?? ''}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="filter-dropdown__current">{current?.label}</span>
        <ChevronDown className="filter-dropdown__chevron" size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>

      <nav id={listId} className="filter-dropdown__menu" aria-label={label} hidden={!open}>
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              {item.to !== undefined ? (
                <Link
                  to={item.to}
                  className={`filter-dropdown__item${item.active ? ' is-active' : ''}`}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <span>{item.label}</span>
                  {item.active && <Check size={16} strokeWidth={2.4} aria-hidden="true" />}
                </Link>
              ) : (
                <button
                  type="button"
                  className={`filter-dropdown__item${item.active ? ' is-active' : ''}`}
                  aria-pressed={item.active ?? false}
                  onClick={() => {
                    setOpen(false)
                    item.onSelect?.()
                  }}
                >
                  <span>{item.label}</span>
                  {item.active && <Check size={16} strokeWidth={2.4} aria-hidden="true" />}
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
