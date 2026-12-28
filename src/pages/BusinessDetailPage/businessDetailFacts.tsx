import type { DetailFact } from '@/components/DetailFacts/DetailFacts'
import { safeTargetUrl } from '@/lib/url'
import type { Business } from '@/types'

/** ساخت ردیف‌های اطلاعات تکمیلی پروفایل کسب‌وکار (آدرس، نقشه، ساعات کاری و شبکه‌های اجتماعی). */
export function buildBusinessExtraFacts(business: Business): {
  websiteHref: string | undefined
  hasContact: boolean
  hasDirectContact: boolean
  extraFacts: DetailFact[]
} {
  const websiteHref = safeTargetUrl(business.websiteUrl)
  const mapsHref = safeTargetUrl(business.mapsUrl)
  const instagramHref = safeTargetUrl(business.instagramUrl)
  const telegramHref = safeTargetUrl(business.telegramUrl)

  const extraFacts: DetailFact[] = [
    ...(business.address ? [{ key: 'address', label: 'آدرس', value: business.address }] : []),
    ...(mapsHref
      ? [
          {
            key: 'maps',
            label: 'مسیریابی',
            value: (
              <a
                className="detail-facts__link"
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                نمایش روی Google Maps
              </a>
            ),
          },
        ]
      : []),
    ...(business.openingHours
      ? [{ key: 'hours', label: 'ساعات کاری', value: business.openingHours }]
      : []),
    ...(instagramHref
      ? [
          {
            key: 'instagram',
            label: 'اینستاگرام',
            value: (
              <a
                className="detail-facts__link"
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                صفحهٔ اینستاگرام
              </a>
            ),
          },
        ]
      : []),
    ...(telegramHref
      ? [
          {
            key: 'telegram',
            label: 'تلگرام',
            value: (
              <a
                className="detail-facts__link"
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                کانال / اکانت تلگرام
              </a>
            ),
          },
        ]
      : []),
  ]

  const hasRichFacts = extraFacts.length > 0
  const hasContact = Boolean(websiteHref || business.contactEmail || business.contactPhone || hasRichFacts)
  const hasDirectContact = Boolean(business.contactEmail || business.contactPhone || hasRichFacts)

  return { websiteHref, hasContact, hasDirectContact, extraFacts }
}
