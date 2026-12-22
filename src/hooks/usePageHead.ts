import { useEffect } from 'react'
import {
  DOC_LANG,
  docLanguage,
  pageHeadTags,
  resetPageHead,
  resetPageJsonLd,
  setPageHead,
  setPageJsonLd,
  type PageHeadInput,
} from '@/lib/pageHead'
import type { JsonLdNode } from '@/lib/structuredData'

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

function jsonLdKey(jsonLd: PageHeadInput['jsonLd']): string {
  return jsonLd?.length ? JSON.stringify(jsonLd) : ''
}

/**
 * تگ‌های سرصفحهٔ همین صفحه را در مسیر کلاینتی هم‌گام می‌کند.
 *
 * صفحه‌ای که با SSR آمده تگ‌هایش را دارد؛ این هوک همان‌ها را جایگزین می‌کند
 * (بدون تکرار) و با رفتن به صفحهٔ بعد، canonical/hreflang قبلی را پاک می‌کند.
 * اگر `jsonLd` پاس داده شود، تگ‌های `data-hv-jsonld="1"` بدون تداخل با
 * اسکریپت‌های SSR هم‌گام و هنگام خروج پاک می‌شوند.
 */
export function usePageHead(input: PageHeadInput): void {
  const { title, description, path, type, locale, image, noindex, robots, referrerPolicy } = input
  const alternateKey = alternatesKey(input.alternates)
  const schemaKey = jsonLdKey(input.jsonLd)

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
        robots,
        referrerPolicy,
        alternates: parseAlternates(alternateKey),
      }),
    )
    setPageJsonLd(schemaKey ? (JSON.parse(schemaKey) as JsonLdNode[]) : undefined)
    return () => {
      document.documentElement.lang = DOC_LANG.fa.lang
      document.documentElement.dir = DOC_LANG.fa.dir
      resetPageHead()
      resetPageJsonLd()
    }
  }, [title, description, path, type, locale, image, noindex, robots, referrerPolicy, alternateKey, schemaKey])
}
