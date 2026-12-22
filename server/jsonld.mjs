/**
 * تزریق JSON-LD در HTML سمت سرور.
 *
 * `src/lib/structuredData.ts` گره‌ها را می‌سازد (داخل باندل SSR)؛ این ماژول
 * مستقل فقط آن‌ها را به تگ `<script type="application/ld+json">` تبدیل می‌کند تا
 * با `node --test` قابل تست باشد.
 *
 * امنیت: متن خبر/آگهی از کاربر می‌آید و ممکن است `</script>` داشته باشد. هر
 * `<`، `>` و `&` به escape یونیکد JSON تبدیل می‌شود تا تگ هرگز بسته نشود (و
 * U+2028/U+2029 هم که در JS قدیمی رشته را می‌شکنند).
 */

const ESCAPES = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}

/** یک گره → متن JSON امن برای قرار گرفتن داخل script. */
export function serializeJsonLd(node) {
  return JSON.stringify(node).replace(/[<>&\u2028\u2029]/g, (character) => ESCAPES[character])
}

function hasValidType(type) {
  if (typeof type === 'string') return type.length > 0
  return Array.isArray(type) && type.length > 0 && type.every((item) => typeof item === 'string' && item.length > 0)
}

function isNode(node) {
  return (
    Boolean(node) &&
    typeof node === 'object' &&
    !Array.isArray(node) &&
    node['@context'] === 'https://schema.org' &&
    hasValidType(node['@type'])
  )
}

/**
 * فهرست گره‌ها → رشتهٔ تگ‌ها. گرهٔ نامعتبر بی‌صدا حذف می‌شود تا یک دادهٔ ناقص
 * کل خروجی را نشکند؛ فهرست خالی یعنی رشتهٔ خالی (هیچ تگی درج نمی‌شود).
 */
export function renderJsonLdScript(nodes) {
  const list = Array.isArray(nodes) ? nodes.filter(isNode) : []
  return list.map((node) => `<script type="application/ld+json">${serializeJsonLd(node)}</script>`).join('\n    ')
}
