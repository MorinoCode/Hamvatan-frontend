import type { HTMLAttributes, ReactNode } from 'react'
import './ArticleHeader.css'

export interface ArticleMetaItem {
  key: string
  icon?: ReactNode
  text: ReactNode
}

type TextAttrs = Pick<HTMLAttributes<HTMLElement>, 'lang' | 'dir'>

interface ArticleHeaderProps {
  title: ReactNode
  lead?: ReactNode
  /** برچسب بالای تیتر؛ مثلاً لینک دسته. */
  eyebrow?: ReactNode
  meta?: ArticleMetaItem[]
  /** کنار تیتر (سمت شروع)؛ مثلاً لوگوی کسب‌وکار. */
  media?: ReactNode
  /** روبه‌روی متا (سمت چپ)؛ مثلاً دکمهٔ بازگشت به فهرست یا لینک زبان دیگر. */
  aside?: ReactNode
  titleAttrs?: TextAttrs
  leadAttrs?: TextAttrs
  /** lang/dir ردیف متا (در صفحهٔ سوئدی متا فارسی است). */
  metaAttrs?: TextAttrs
  className?: string
}

/**
 * سرصفحهٔ مشترک صفحه‌های جزئیات (خبر و…): برچسب، ردیف متا با آیکون، تیتر
 * بزرگ با خط آبی/زرد و لید. فقط چیدمان است و داده‌ای نمی‌خواند.
 */
export default function ArticleHeader({
  title,
  lead,
  eyebrow,
  meta = [],
  aside,
  media,
  titleAttrs,
  leadAttrs,
  metaAttrs,
  className,
}: ArticleHeaderProps) {
  const hasTopRow = Boolean(eyebrow) || meta.length > 0 || Boolean(aside)
  const lastMeta = meta.length > 0 ? meta[meta.length - 1] : null
  const splitLastMeta = Boolean(aside) && lastMeta?.key === 'date'
  const useEyebrowAsideRow = Boolean(aside) && !splitLastMeta && Boolean(eyebrow)
  const primaryMeta = splitLastMeta ? meta.slice(0, -1) : meta
  const trailingMeta = splitLastMeta ? lastMeta : null
  const hasPrimaryMeta = Boolean(eyebrow) || primaryMeta.length > 0
  return (
    <header className={['article-header', className].filter(Boolean).join(' ')}>
      {hasTopRow && (
        <div
          className={[
            'article-header__top',
            useEyebrowAsideRow ? 'article-header__top--eyebrow-row' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {useEyebrowAsideRow ? (
            <>
              <div className="article-header__eyebrow" {...metaAttrs}>
                {eyebrow}
              </div>
              {primaryMeta.length > 0 && (
                <div className="article-header__meta" {...metaAttrs}>
                  {primaryMeta.map((item) => (
                    <span key={item.key} className="article-header__meta-item">
                      {item.icon}
                      <span>{item.text}</span>
                    </span>
                  ))}
                </div>
              )}
              <div className="article-header__aside">{aside}</div>
            </>
          ) : (
            <>
              {hasPrimaryMeta && (
                <div className="article-header__meta" {...metaAttrs}>
                  {eyebrow}
                  {primaryMeta.map((item) => (
                    <span key={item.key} className="article-header__meta-item">
                      {item.icon}
                      <span>{item.text}</span>
                    </span>
                  ))}
                </div>
              )}
              {(trailingMeta || aside) && (
                <div className="article-header__action-row">
                  {trailingMeta && (
                    <span
                      className="article-header__meta-item article-header__meta-item--trailing"
                      {...metaAttrs}
                    >
                      {trailingMeta.icon}
                      <span>{trailingMeta.text}</span>
                    </span>
                  )}
                  {aside && <div className="article-header__aside">{aside}</div>}
                </div>
              )}
            </>
          )}
        </div>
      )}
      {media ? (
        <div className="article-header__title-row">
          <span className="article-header__media">{media}</span>
          <h1 className="article-header__title" {...titleAttrs}>
            {title}
          </h1>
        </div>
      ) : (
        <h1 className="article-header__title" {...titleAttrs}>
          {title}
        </h1>
      )}
      {lead && (
        <p className="article-header__lead" {...leadAttrs}>
          {lead}
        </p>
      )}
    </header>
  )
}
