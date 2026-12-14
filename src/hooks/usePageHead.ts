import { useEffect } from 'react'
import {
  DOC_LANG,
  docLanguage,
  pageHeadTags,
  resetPageHead,
  setPageHead,
  type PageHeadInput,
} from '@/lib/pageHead'

/** `alternates` آرایهٔ تازه در هر رندر است؛ کلید رشته‌ای وابستگی پایدار می‌دهد. */
function alternatesKey(alternates: PageHeadInput['alternates']): string {
  return (alternates ?? []).map((alternate) => `${alternate.hreflang}=${alternate.path}`).join('|')
}

function parseAlternates(key: string): PageHeadInput['alternates'] {
  if (!key) return []
  return key.split('|').map((pair) => {
    const [hreflang, ...rest] = pair.split('=')
    return { hreflang, path: rest.join('=') }
  })
}

/**
 * تگ‌های سرصفحهٔ همین صفحه را در مسیر کلاینتی هم‌گام می‌کند.
 *
 * صفحه‌ای که با SSR آمده تگ‌هایش را دارد؛ این هوک همان‌ها را جایگزین می‌کند
 * (بدون تکرار) و با رفتن به صفحهٔ بعد، canonical/hreflang قبلی را پاک می‌کند.
 */
export function usePageHead(input: PageHeadInput): void {
  const { title, description, path, type, locale, image, noindex, referrerPolicy } = input
  const alternateKey = alternatesKey(input.alternates)

  useEffect(() => {
    if (!title) return
    // زبان/جهت خود سند از همان locale صفحه (مثل og:locale و hreflang)؛ بدون
    // این، `/sv` بعد از ناوبری داخل SPA دوباره fa/rtl می‌شد.
    document.documentElement.lang = docLanguage(locale).lang
    document.documentElement.dir = docLanguage(locale).dir
    setPageHead(
      pageHeadTags({
        title,
        description,
        path,
        type,
        locale,
        image,
        noindex,
        referrerPolicy,
        alternates: parseAlternates(alternateKey),
      }),
    )
    return () => {
      document.documentElement.lang = DOC_LANG.fa.lang
      document.documentElement.dir = DOC_LANG.fa.dir
      resetPageHead()
    }
  }, [title, description, path, type, locale, image, noindex, referrerPolicy, alternateKey])
}
