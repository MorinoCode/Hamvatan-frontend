import { useState, type FormEvent } from 'react'
import { EMAIL_ALERTS_ENABLED } from '@/config/features'
import { CLASSIFIED_CATEGORIES, JOB_CATEGORIES, findLabel } from '@/constants/categories'
import { subscribeSavedAlert } from '@/services/alertsService'
import { ApiError } from '@/services/apiClient'
import type { SavedAlertKind } from '@/types'
import './SavedSearchAlert.css'

/**
 * ثبت هشدار برای فیلترهای همین فهرست (دسته + عبارت جست‌وجو).
 *
 * چرا اینجا و نه در حساب کاربری: سایت حساب ندارد؛ آگهی‌دهنده/کارجو با ایمیل
 * ثبت می‌کند و لینک مدیریت/لغو (توکن‌دار) را در ایمیل می‌گیرد. هشدار بدون
 * هیچ فیلتری معنا ندارد و سرور هم آن را رد می‌کند؛ پس فرم تا انتخاب دسته یا
 * عبارت غیرفعال است.
 */
export default function SavedSearchAlert({
  kind,
  category,
  query,
}: {
  kind: SavedAlertKind
  category: string
  query: string
}) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  // فرم تا فعال شدن سرویس ایمیل رندر نمی‌شود (کد و API کامل باقی می‌مانند).
  // hookها عمداً قبل از این بازگشت صدا زده می‌شوند تا ترتیبشان در همهٔ
  // مسیرهای رندر یکی بماند؛ بازگشت زودهنگام قبل از آن‌ها rules-of-hooks را می‌شکست.
  if (!EMAIL_ALERTS_ENABLED) return null

  const categories = kind === 'job' ? JOB_CATEGORIES : CLASSIFIED_CATEGORIES
  const categoryLabel = category ? findLabel(categories, category, '') : ''
  const hasFilter = Boolean(categoryLabel || query)
  const summary = [
    categoryLabel ? `دستهٔ «${categoryLabel}»` : '',
    query ? `عبارت «${query}»` : '',
  ]
    .filter(Boolean)
    .join(' و ')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasFilter || state === 'sending') return

    setState('sending')
    setError('')
    try {
      await subscribeSavedAlert({
        email,
        kind,
        categorySlug: category || undefined,
        q: query || undefined,
      })
      setState('sent')
    } catch (caught) {
      setState('idle')
      setError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'ثبت هشدار انجام نشد؛ دوباره تلاش کنید.',
      )
    }
  }

  return (
    <section className="saved-alert" aria-labelledby={`saved-alert-title-${kind}`}>
      <div className="saved-alert__copy">
        <h2 className="saved-alert__title" id={`saved-alert-title-${kind}`}>
          هشدار آگهی تازه
        </h2>
        {hasFilter ? (
          <p className="saved-alert__hint">
            هر آگهی تازه با {summary} را برایتان ایمیل می‌کنیم؛ حداکثر یک ایمیل دوره‌ای،
            بدون اسپم.
          </p>
        ) : (
          <p className="saved-alert__hint">
            اول یک دسته یا عبارت جست‌وجو انتخاب کنید تا هشدار برای همان فیلتر ساخته شود.
          </p>
        )}
      </div>

      {state === 'sent' ? (
        <p className="saved-alert__success" role="status">
          هشدار ثبت شد. لینک مدیریت و لغو به ایمیل شما فرستاده می‌شود.
        </p>
      ) : (
        <form className="saved-alert__form" onSubmit={handleSubmit}>
          <label className="saved-alert__label" htmlFor={`saved-alert-email-${kind}`}>
            ایمیل شما
          </label>
          <div className="saved-alert__row">
            <input
              id={`saved-alert-email-${kind}`}
              className="saved-alert__input"
              type="email"
              name="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.se"
            />
            <button className="btn btn--primary" type="submit" disabled={!hasFilter || state === 'sending'}>
              {state === 'sending' ? 'در حال ثبت…' : 'فعال کردن هشدار'}
            </button>
          </div>
          {error && (
            <p className="saved-alert__error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
