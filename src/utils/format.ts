const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const svDateFormatter = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

export function formatDate(
  value?: string | number | Date | null,
  locale: 'fa' | 'sv' = 'fa',
): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return locale === 'sv' ? svDateFormatter.format(date) : dateFormatter.format(date)
}
