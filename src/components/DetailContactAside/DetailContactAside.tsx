import type { ReactNode } from 'react'
import BookmarkButton from '@/components/BookmarkButton/BookmarkButton'
import DetailFacts, { type DetailFact } from '@/components/DetailFacts/DetailFacts'
import HideContentButton from '@/components/HideContentButton/HideContentButton'
import ReportContent from '@/components/ReportContent/ReportContent'
import ShareActions from '@/components/ShareActions/ShareActions'
import type { HiddenKind } from '@/lib/hiddenContent'
import { hasControlChar, isSafeUrl, safePhoneHref } from '@/lib/url'
import type { ContentReportTargetType } from '@/services/reportsService'

export interface DetailActionLink {
  href: string
  label: string
  external?: boolean
  className?: string
}

export interface DetailContactAsideProps {
  /** تیتر کارت تماس/مشخصات (اختیاری). */
  factsTitle?: string
  /** متن حالت خالی وقتی هیچ راه تماسی ثبت نشده است. */
  factsEmpty?: ReactNode
  factsClassName?: string
  /** ردیف‌های اضافی پیش از اطلاعات تماس (مثل دسته، شهر و حقوق در آگهی کاری). */
  leadingFacts?: DetailFact[]
  /** اطلاعات تماس (یکدست و بدون آیکون در همهٔ صفحات جزئیات). */
  contactName?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  phoneLabel?: string
  emailLabel?: string
  /** اگر false باشد، کارت تماس وقتی هیچ فیلدی ندارد نمایش داده نمی‌شود. */
  showFactsCard?: boolean
  /** دکمهٔ اکشن اصلی (وب‌سایت یا ارسال درخواست) — همیشه زیر بخش تماس و بدون آیکون. */
  primaryAction?: DetailActionLink | null
  report: {
    targetType: ContentReportTargetType
    targetId: string | number
    targetTitle: string
  }
  /** فقط برای آگهی‌های کاربر؛ دکمهٔ پنهان‌سازی تنها در اپ موبایل iOS/Android رندر می‌شود. */
  hideKind?: HiddenKind
}

/**
 * ستون کناری مشترک صفحات جزئیات (کسب‌وکار، آگهی کاری و آگهی متفرقه):
 * ۱) کارت اطلاعات و راه‌های تماس (بدون آیکون)
 * ۲) دکمهٔ اکشن اصلی (وب‌سایت / ارسال درخواست، بدون آیکون)
 * ۳) دکمهٔ گزارش محتوا (و در اپ موبایل، پنهان کردن آگهی)
 */
export default function DetailContactAside({
  factsTitle,
  factsEmpty,
  factsClassName,
  leadingFacts = [],
  contactName,
  contactPhone,
  contactEmail,
  phoneLabel = 'تلفن',
  emailLabel = 'ایمیل',
  showFactsCard = true,
  primaryAction,
  report,
  hideKind,
}: DetailContactAsideProps) {
  const phoneHref = safePhoneHref(contactPhone)
  const contactItems: DetailFact[] = [
    ...(contactName ? [{ key: 'name', label: 'نام', value: contactName }] : []),
    ...(phoneHref && contactPhone
      ? [
          {
            key: 'phone',
            label: phoneLabel,
            value: (
              <a className="detail-facts__link" href={phoneHref} dir="ltr">
                {contactPhone}
              </a>
            ),
          },
        ]
      : contactPhone
        ? [{ key: 'phone', label: phoneLabel, value: contactPhone }]
        : []),
    ...(contactEmail
      ? [
          {
            key: 'email',
            label: emailLabel,
            value: (
              <a
                className="detail-facts__link"
                href={`mailto:${encodeURIComponent(contactEmail)}`}
                dir="ltr"
              >
                {contactEmail}
              </a>
            ),
          },
        ]
      : []),
  ]

  const allFacts = [...leadingFacts, ...contactItems]

  const safeActionHref = (() => {
    const raw = primaryAction?.href?.trim()
    if (!raw || hasControlChar(raw)) return null
    if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) return raw
    if (/^(?:mailto|tel):/i.test(raw)) return raw
    return isSafeUrl(raw) ? raw : null
  })()

  return (
    <>
      {showFactsCard && (
        <DetailFacts
          className={factsClassName}
          title={factsTitle}
          empty={factsEmpty}
          items={allFacts}
        />
      )}

      {primaryAction && safeActionHref && (
        <a
          className={['btn', 'btn--primary', primaryAction.className].filter(Boolean).join(' ')}
          href={safeActionHref}
          {...(primaryAction.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {primaryAction.label}
        </a>
      )}

      <BookmarkButton targetType={report.targetType} targetId={report.targetId} />

      <ShareActions title={report.targetTitle} />

      <ReportContent
        targetType={report.targetType}
        targetId={report.targetId}
        targetTitle={report.targetTitle}
      />

      {hideKind && (
        <HideContentButton kind={hideKind} id={report.targetId} label={report.targetTitle} />
      )}
    </>
  )
}
