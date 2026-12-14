import './HighlightText.css'

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * عبارت جست‌وجو را در متن کارت برجسته می‌کند.
 *
 * چرا سمت کلاینت: سرور متن کامل/خلاصه را می‌فرستد و کلاینت با همان `q`ی که در
 * URL دارد هایلایت می‌کند؛ پس یک پاسخ کش‌شده برای هر عبارت دوباره ساخته نمی‌شود.
 * واژه‌های یک‌نویسه کنار گذاشته می‌شوند (سرور هم آن‌ها را نمی‌پذیرد) و
 * عبارت‌های بلندتر اول تطبیق می‌خورند تا زیرمجموعهٔ کوتاه، بخشی از واژهٔ بلند
 * را جدا نکنـد.
 */
export default function HighlightText({ text, query }: { text?: string; query?: string }) {
  const value = text ?? ''
  // همان توکن‌سازی سرور (`lib/search.js`): نقطه/پرانتز/کاراکترهای نحوی جدا
  // می‌شوند تا عبارت‌هایی مثل «(React)» همان «React» را برجسته کنند که API
  // واقعاً با آن تطبیق داده است.
  const tokens = (query ?? '')
    .split(/[^\p{L}\p{N}_]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2)
    .sort((a, b) => b.length - a.length)

  if (!value || !tokens.length) return <>{value}</>

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi')
  const segments = value.split(pattern)

  return (
    <>
      {segments.map((segment, index) =>
        index % 2 === 1 ? (
          <mark className="hl" key={index}>
            {segment}
          </mark>
        ) : (
          segment
        ),
      )}
    </>
  )
}
