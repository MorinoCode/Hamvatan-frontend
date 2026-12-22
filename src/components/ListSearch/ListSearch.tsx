import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import './ListSearch.css'

interface ListSearchProps {
  /** عبارت فعلی از URL (منبع حقیقت)؛ با Back/Forward هم‌گام می‌شود. */
  value: string
  onSearch: (value: string) => void
  placeholder: string
  /** کنترل اضافه کنار دکمهٔ جست‌وجو، مثل منوی کشویی دسته‌ها */
  children?: ReactNode
}

// تایپ با تأخیر کوتاه به سرور می‌رود تا هر کلید یک درخواست نسازد؛ عبارت
// یک‌نویسه‌ای (و خالی‌نشده) فرستاده نمی‌شود چون سرور حداقل ۲ نویسه می‌خواهد.
const DEBOUNCE_MS = 400

export default function ListSearch({ value, onSearch, placeholder, children }: ListSearchProps) {
  const searchId = useId()
  const [draft, setDraft] = useState(value)
  const [syncedValue, setSyncedValue] = useState(value)

  // مقدار URL عوض شد (پاک کردن فیلتر، لینک اشتراکی، Back): ورودی هم هم‌گام شود.
  // هم‌گام‌سازی در رندر انجام می‌شود تا اثر جدایی با یک رندر اضافه لازم نباشد.
  if (value !== syncedValue) {
    setSyncedValue(value)
    setDraft(value)
  }

  useEffect(() => {
    const next = draft.trim()
    if (next === value || next.length === 1) return
    const timer = setTimeout(() => onSearch(next), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [draft, value, onSearch])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = draft.trim()
    if (next.length === 1) return
    onSearch(next)
  }

  return (
    <form className="list-search" role="search" onSubmit={submit}>
      <input
        id={searchId}
        name="q"
        type="search"
        className="list-search__input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={64}
      />
      <button type="submit" className="btn btn--ghost list-search__submit">
        جست‌وجو
      </button>
      {children}
    </form>
  )
}
