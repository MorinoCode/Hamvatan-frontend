import type { HTMLAttributes } from 'react'
import { ExternalLink, Newspaper } from 'lucide-react'
import { safeTargetUrl } from '@/lib/url'
import './SourceNote.css'

interface SourceNoteProps {
  /** «منبع» یا «Källa» */
  label: string
  name: string
  /** نشانی خبر اصلی؛ اگر باشد کل دکمه لینک بیرونی به آن است. */
  url?: string
  className?: string
  textAttrs?: Pick<HTMLAttributes<HTMLElement>, 'lang' | 'dir'>
}

/**
 * انتساب منبع خبر یا محتوا به شکل دکمهٔ سایت (هم‌قد «گزارش این محتوا»).
 * با نشانی، دکمه به نسخهٔ اصلی در تب تازه می‌رود؛ بدون نشانی فقط برچسب است.
 */
export default function SourceNote({ label, name, url, className, textAttrs }: SourceNoteProps) {
  const safeUrl = safeTargetUrl(url)
  const classes = ['btn', 'btn--ghost', 'source-note', !safeUrl && 'source-note--static', className]
    .filter(Boolean)
    .join(' ')
  const content = (
    <>
      <Newspaper className="source-note__icon" size={17} aria-hidden="true" />
      <span className="source-note__text">
        {label}: <strong>{name}</strong>
      </span>
      {safeUrl && <ExternalLink className="source-note__ext" size={14} aria-hidden="true" />}
    </>
  )

  return safeUrl ? (
    <a className={classes} href={safeUrl} target="_blank" rel="noopener noreferrer nofollow" {...textAttrs}>
      {content}
    </a>
  ) : (
    <span className={classes} {...textAttrs}>
      {content}
    </span>
  )
}
