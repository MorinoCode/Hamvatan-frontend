import { useEffect, useId, useRef, type MouseEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  PUBLIC_DEFAULT_PAGE_SIZE,
  PUBLIC_PAGE_SIZES,
  popListCursor,
  pushListCursor,
} from '@/lib/listUrlState'
import './Pagination.css'

/**
 * کلیک چپِ ساده در همین زبانه → بارگذاری درون‌صفحه‌ای. هر چیز دیگر (modifier
 * یا کلیک میانی) باید به رفتار پیش‌فرض برود: باز شدن href واقعی در زبانهٔ تازه.
 */
const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

interface PaginationLinkProps {
  /** جهت لنگر؛ فقط با href واقعی منتشر می‌شود. */
  rel: 'prev' | 'next'
  /** نشانی صفحهٔ مقصد؛ `null` یعنی این جهت وجود ندارد (اولین/آخرین صفحه). */
  href: string | null
  label: string
  onNavigate: () => void
}

/**
 * لنگر مشترک «قبلی» و «بعدی»؛ هر دو دقیقاً یک ساختار و یک رفتار دارند.
 *
 * - بدون JS، مرورگر خودش همان href را می‌رود (`rel=prev/next` هم برای خزنده
 *   هست)، پس کل مسیر رفت و برگشت فهرست قابل خزش است.
 * - با JS، کلیک چپ ساده preventDefault می‌شود و بارگذاری تدریجی همان صفحه
 *   اجرا می‌شود؛ modifier/کلیک میانی دست‌نخورده می‌ماند و در زبانهٔ تازه باز
 *   می‌شود.
 * - جهت بدون مقصد، نه `href` دارد نه `rel` (لنگر بی‌href با rel=next/prev یک
 *   سیگنال خزشی ناقص است) و با `aria-disabled` غیرفعال اعلام می‌شود.
 */
function PaginationLink({ rel, href, label, onNavigate }: PaginationLinkProps) {
  // در حالت غیرفعال از <span> به‌جای <a> بدون href استفاده می‌شود تا ممیزی
  // crawlable-anchors گوگل روی لنگر بی‌مقصد خطا ندهد.
  if (!href) {
    return (
      <span className="btn btn--ghost" aria-disabled="true">
        {label}
      </span>
    )
  }
  return (
    <a
      className="btn btn--ghost"
      rel={rel}
      href={href}
      aria-disabled="false"
      onClick={(event) => {
        if (!plainClick(event)) return
        event.preventDefault()
        onNavigate()
      }}
    >
      {label}
    </a>
  )
}

interface PaginationProps {
  /** شمارهٔ صفحهٔ فعلی؛ از طول مسیر cursor در URL می‌آید. */
  page: number
  hasMore: boolean
  hasPrevious: boolean
  nextCursor: string | null
  onNext: (cursor: string | null) => void
  onPrevious: () => void
  pageSize: number
  defaultPageSize?: number
  /** گزینه‌های انتخاب اندازهٔ صفحه؛ باید با اندازه‌های مجاز همان فهرست یکی باشد. */
  pageSizes?: number[]
  onPageSizeChange?: (size: number) => void
  /** دادهٔ همین صفحه در حال بارگذاری است (در فهرست‌ها: `isPlaceholderData`). */
  busy?: boolean
  /** `id` ظرف نتایج؛ بعد از تغییر صفحه، فوکوس و اسکرول به آن می‌رود. */
  resultsId?: string
}

/**
 * صفحه‌بندی «قبلی/بعدی» برای فهرست‌های keyset.
 *
 * API عمومی شمارش کل برنمی‌گرداند (count(*) روی هر درخواست گران است)، پس
 * شماره صفحه و بازهٔ «۲۱–۴۰ از ۵۳۴» نداریم؛ همان چیزی که سرور می‌دهد:
 * «صفحهٔ بعدی هست یا نه» و cursor آن.
 */
export default function Pagination({
  page,
  hasMore,
  hasPrevious,
  nextCursor,
  onNext,
  onPrevious,
  pageSize,
  defaultPageSize = PUBLIC_DEFAULT_PAGE_SIZE,
  pageSizes = PUBLIC_PAGE_SIZES,
  onPageSizeChange,
  busy = false,
  resultsId,
}: PaginationProps) {
  const location = useLocation()
  const pageSizeId = useId()
  const statusRef = useRef<HTMLSpanElement>(null)
  // فقط بارگذاری درون‌صفحه‌ای (کلیک ساده/«قبلی») باید فوکوس را جابه‌جا کند؛
  // باز شدن لینک در زبانهٔ تازه نباید صفحهٔ فعلی را از جای کاربر بلند کند.
  const movedRef = useRef(false)

  // نشانی تمیز: بدون کوئری، `?` اضافه نمی‌شود (وگرنه `/news?` یک نشانی دوم
  // برای همان صفحه می‌شد).
  const withQuery = (params: URLSearchParams) => {
    const query = params.toString()
    return query ? `${location.pathname}?${query}` : location.pathname
  }
  const cursorOptions = { defaultLimit: defaultPageSize, sizes: pageSizes, mode: 'cursor' } as const

  // صفحهٔ بعد یک **لینک واقعی** است، نه فقط دکمه: خزنده بدون JS همان
  // `?cursor=` را دنبال می‌کند و صفحهٔ بعد را در SSR می‌گیرد؛ با JS، کلیک
  // preventDefault می‌شود و همان بارگذاری تدریجی (بدون رفرش) اجرا می‌شود.
  // canonical دست‌نخورده می‌ماند: `server/head.mjs` و `pageHead` پارامترهای
  // صفحه‌بندی (`cursor`/`trail`/`limit`) را از canonical حذف می‌کنند.
  const nextHref = nextCursor
    ? withQuery(pushListCursor(new URLSearchParams(location.search), nextCursor, cursorOptions))
    : null

  // «قبلی» هم لنگر واقعی است، نه دکمه: بدون JS مرورگر همان مسیر عقب‌گرد را
  // می‌رود و با JS به بارگذاری درون‌صفحه‌ای تبدیل می‌شود. صفحهٔ اول «قبلی»
  // ندارد، پس هیچ نشانهٔ `rel=prev` هم منتشر نمی‌شود.
  const prevHref = hasPrevious
    ? withQuery(popListCursor(new URLSearchParams(location.search), cursorOptions))
    : null

  // بارگذاری درون‌صفحه‌ای محتوا را جایگزین می‌کند و کاربر کیبورد/صفحه‌خوان
  // وگرنه در پایین فهرست تازه می‌ماند و باید کل فهرست را برعکس طی کند. بعد از
  // رسیدن دادهٔ صفحهٔ تازه، فوکوس به ابتدای نتایج می‌رود و اسکرول همان‌جا
  // می‌ایستد؛ حین بارگذاری هم ناحیهٔ status وضعیت را اعلام می‌کند.
  useEffect(() => {
    if (!movedRef.current || busy) return
    movedRef.current = false
    // ناحیهٔ وضعیت در همین رندر همیشه mount است؛ نبودنش حالت مرده بود.
    const target = (resultsId ? document.getElementById(resultsId) : null) ?? statusRef.current!
    // `preventScroll` تا پرشِ فوکوس با اسکرول عمدی زیر قاطی نشود.
    target.focus({ preventScroll: true })
    if (typeof target.scrollIntoView !== 'function') return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const startY = window.scrollY
    target.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' })
    if (reduceMotion) return
    // `behavior: smooth` در برخی محیط‌ها/تنظیمات بی‌صدا نادیده گرفته می‌شود و
    // کاربر با فوکوسِ درست اما نمای بالا/پایین می‌ماند. اسکرول نرم باید در همان
    // فریم‌های اول شروع شود؛ اگر شروع نشد، بی‌صدا به پرش فوری برمی‌گردیم.
    const fallback = window.setTimeout(() => {
      const stillFar = Math.abs(target.getBoundingClientRect().top) > 8
      if (stillFar && Math.abs(window.scrollY - startY) < 2) {
        target.scrollIntoView({ block: 'start', behavior: 'auto' })
      }
    }, 200)
    return () => window.clearTimeout(fallback)
  }, [page, busy, resultsId])

  // قاعدهٔ مشترک همهٔ فهرست‌ها: اگر انتخابگر اندازهٔ صفحه ارائه شود، نوار همیشه
  // دیده می‌شود — حتی با یک صفحه — تا کاربر بتواند ۲۰/۵۰ را همان‌جا عوض کند و
  // رفتار خبر/کاری/متفرقه/کسب‌وکار یکسان باشد. بدون انتخابگر، نوار فقط با
  // ناوبری واقعی (قبلی/بعدی) رندر می‌شود.
  const showsSizes = Boolean(onPageSizeChange)
  if (!hasPrevious && !hasMore && !showsSizes) return null

  return (
    <nav className="pagination" aria-label="صفحه‌بندی">
      {/* ناحیهٔ زنده: تغییر صفحه و شروع بارگذاری برای صفحه‌خوان اعلام می‌شود
          (role=status خودش aria-live=polite دارد؛ atomic کل متن را می‌خواند). */}
      <span
        ref={statusRef}
        className="pagination__summary muted"
        role="status"
        aria-atomic="true"
        tabIndex={-1}
      >
        {busy ? `در حال بارگذاری صفحهٔ ${page}…` : `صفحه ${page}`}
      </span>

      {/* با یک صفحه، فقط وضعیت و انتخابگر اندازه می‌مانند؛ دو لینک غیرفعال
          چیزی برای ناوبری ندارند و فقط نوار را شلوغ می‌کنند. */}
      {(hasPrevious || hasMore) && (
        <>
          <PaginationLink
            rel="prev"
            href={prevHref}
            label="قبلی"
            onNavigate={() => {
              movedRef.current = true
              onPrevious()
            }}
          />

          <PaginationLink
            rel="next"
            href={nextHref}
            label="بعدی"
            onNavigate={() => {
              // href فقط وقتی ساخته می‌شود که nextCursor مقدار داشته باشد.
              movedRef.current = true
              onNext(nextCursor)
            }}
          />
        </>
      )}

      {onPageSizeChange && (
        <label className="pagination__size" htmlFor={pageSizeId}>
          <span className="muted">در صفحه</span>
          <select
            id={pageSizeId}
            name="pageSize"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {pageSizes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      )}
    </nav>
  )
}
