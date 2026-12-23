import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X, Bell } from 'lucide-react'
import { CLASSIFIED_CATEGORIES, JOB_CATEGORIES, NEWS_CATEGORIES } from '@/constants/categories'
import {
  clearStoredPushState,
  isNativeCapacitor,
  isWebPushSupported,
  loadStoredPushState,
  needsIosHomeScreenInstall,
  requestDevicePushCredentials,
  saveStoredPushState,
} from '@/lib/pushClient'
import {
  fetchPushConfig,
  subscribePush,
  unsubscribePush,
  updatePushPreferences,
  type PushPreferenceItem,
} from '@/services/pushService'
import { ApiError } from '@/services/apiClient'
import { useUiStore } from '@/store/uiStore'
import './PushSettingsModal.css'

export default function PushSettingsModal() {
  const pushModal = useUiStore((s) => s.pushModal)
  const closePushModal = useUiStore((s) => s.closePushModal)

  if (!pushModal.open) return null
  return (
    <PushSettingsModalContent
      key={`${pushModal.defaultChannel ?? 'all'}:${pushModal.defaultCategory ?? ''}`}
      defaultChannel={pushModal.defaultChannel}
      defaultCategory={pushModal.defaultCategory}
      onClose={closePushModal}
    />
  )
}

function PushSettingsModalContent({
  defaultChannel,
  defaultCategory,
  onClose,
}: {
  defaultChannel?: 'news' | 'job' | 'classified'
  defaultCategory?: string
  onClose: () => void
}) {
  const configQuery = useQuery({
    queryKey: ['push', 'config'],
    queryFn: fetchPushConfig,
    staleTime: 5 * 60 * 1000,
  })

  const [stored, setStored] = useState(() => loadStoredPushState())
  const savedNews = stored?.preferences.find((p) => p.channel === 'news')
  const savedJob = stored?.preferences.find((p) => p.channel === 'job')
  const savedClassified = stored?.preferences.find((p) => p.channel === 'classified')

  const [newsEnabled, setNewsEnabled] = useState(() =>
    defaultChannel === 'news' ? true : stored ? Boolean(savedNews) : true,
  )
  const [newsCategory, setNewsCategory] = useState(() => {
    const valid = NEWS_CATEGORIES.some((c) => c.slug === defaultCategory)
    return defaultChannel === 'news' && valid ? (defaultCategory ?? '') : (savedNews?.categorySlug ?? '')
  })
  const [jobsEnabled, setJobsEnabled] = useState(() =>
    defaultChannel === 'job' ? true : Boolean(savedJob),
  )
  const [jobCategory, setJobCategory] = useState(() => {
    const valid = JOB_CATEGORIES.some((c) => c.slug === defaultCategory)
    return defaultChannel === 'job' && valid ? (defaultCategory ?? '') : (savedJob?.categorySlug ?? '')
  })
  const [jobQuery, setJobQuery] = useState(() => savedJob?.q ?? '')
  const [classifiedsEnabled, setClassifiedsEnabled] = useState(() =>
    defaultChannel === 'classified' ? true : Boolean(savedClassified),
  )
  const [classifiedCategory, setClassifiedCategory] = useState(() => {
    const valid = CLASSIFIED_CATEGORIES.some((c) => c.slug === defaultCategory)
    return defaultChannel === 'classified' && valid
      ? (defaultCategory ?? '')
      : (savedClassified?.categorySlug ?? '')
  })
  const [classifiedQuery, setClassifiedQuery] = useState(() => savedClassified?.q ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [statusNote, setStatusNote] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const native = isNativeCapacitor()
  const webSupported = isWebPushSupported()
  const cfg = configQuery.data
  const serverReady = native ? Boolean(cfg?.mobileEnabled ?? true) : Boolean(cfg?.webEnabled && webSupported)

  function buildPreferences(): PushPreferenceItem[] {
    const prefs: PushPreferenceItem[] = []
    if (newsEnabled) {
      prefs.push({ channel: 'news', categorySlug: newsCategory || null, isEnabled: true })
    }
    if (jobsEnabled) {
      prefs.push({
        channel: 'job',
        categorySlug: jobCategory || null,
        q: jobQuery.trim().length >= 2 ? jobQuery.trim() : null,
        isEnabled: true,
      })
    }
    if (classifiedsEnabled) {
      prefs.push({
        channel: 'classified',
        categorySlug: classifiedCategory || null,
        q: classifiedQuery.trim().length >= 2 ? classifiedQuery.trim() : null,
        isEnabled: true,
      })
    }
    return prefs
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const prefs = buildPreferences()
    if (!prefs.length) {
      setError('حداقل یکی از بخش‌های اخبار، کاریابی یا متفرقه را انتخاب کنید.')
      return
    }

    setBusy(true)
    setError('')
    setStatusNote('')
    try {
      if (stored) {
        const updated = await updatePushPreferences({
          subscriptionId: stored.subscriptionId,
          manageSecret: stored.manageSecret,
          preferences: prefs,
        })
        const nextState = { ...stored, preferences: updated.preferences }
        saveStoredPushState(nextState)
        setStored(nextState)
        setStatusNote('تنظیمات اعلان شما با موفقیت ذخیره شد.')
        return
      }

      const creds = await requestDevicePushCredentials(cfg?.vapidPublicKey ?? null)
      const res = await subscribePush({
        ...creds,
        preferences: prefs,
      })
      const nextState = {
        subscriptionId: res.subscriptionId,
        manageSecret: res.manageSecret,
        platform: creds.platform,
        deviceToken: 'deviceToken' in creds ? creds.deviceToken : undefined,
        preferences: res.preferences,
      }
      saveStoredPushState(nextState)
      setStored(nextState)
      setStatusNote('اعلان‌ها برای این دستگاه فعال شدند.')
    } catch (caught) {
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : 'ذخیره تنظیمات اعلان انجام نشد؛ دوباره تلاش کنید.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleUnsubscribe() {
    if (!stored || busy) return
    setBusy(true)
    setError('')
    setStatusNote('')
    try {
      await unsubscribePush({
        subscriptionId: stored.subscriptionId,
        manageSecret: stored.manageSecret,
      })
      clearStoredPushState()
      setStored(null)
      setStatusNote('اعلان‌ها روی این دستگاه غیرفعال شدند.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'لغو اشتراک انجام نشد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="push-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="push-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="push-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="push-modal__head">
          <div className="push-modal__heading">
            <Bell size={20} aria-hidden="true" />
            <h2 id="push-modal-title">تنظیمات پوش نوتیفیکیشن</h2>
          </div>
          <button
            type="button"
            className="push-modal__close"
            aria-label="بستن پنجره اعلان"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <p className="push-modal__desc">
          بدون نیاز به حساب کاربری، از خبرهای فوری سوئد و آگهی‌های جدید دلخواهتان روی گوشی یا مرورگر باخبر شوید.
        </p>

        {needsIosHomeScreenInstall() && (
          <p className="push-modal__notice push-modal__notice--info">
            در آیفون (سافاری)، برای فعال‌شدن پوش وب ابتدا دکمهٔ <strong>Share</strong> را بزنید و گزینهٔ{' '}
            <strong>Add to Home Screen</strong> را انتخاب کنید.
          </p>
        )}

        {!configQuery.isLoading && !serverReady && !stored && (
          <p className="push-modal__notice push-modal__notice--warn">
            سرویس پوش در این مرورگر/محیط آماده نیست؛ در اپلیکیشن موبایل (iOS/Android) یا پس از تنظیم کلید سرور در دسترس خواهد بود.
          </p>
        )}

        {error && (
          <p className="push-modal__notice push-modal__notice--error" role="alert">
            {error}
          </p>
        )}
        {statusNote && (
          <p className="push-modal__notice push-modal__notice--success" role="status">
            {statusNote}
          </p>
        )}

        <form className="push-modal__form" onSubmit={handleSubmit}>
          <fieldset className="push-channel-card">
            <legend className="sr-only">تنظیمات اعلان بخش اخبار</legend>
            <label className="push-channel-card__toggle">
              <input
                type="checkbox"
                checked={newsEnabled}
                onChange={(e) => setNewsEnabled(e.target.checked)}
              />
              <span>اخبار سوئد و خبرهای فوری</span>
            </label>
            {newsEnabled && (
              <div className="push-channel-card__fields">
                <label className="push-field-label" htmlFor="push-news-cat">
                  دسته‌بندی خبر
                </label>
                <select
                  id="push-news-cat"
                  className="push-field-control"
                  value={newsCategory}
                  onChange={(e) => setNewsCategory(e.target.value)}
                >
                  <option value="">همه دسته‌های خبری</option>
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </fieldset>

          <fieldset className="push-channel-card">
            <legend className="sr-only">تنظیمات اعلان آگهی کاری</legend>
            <label className="push-channel-card__toggle">
              <input
                type="checkbox"
                checked={jobsEnabled}
                onChange={(e) => setJobsEnabled(e.target.checked)}
              />
              <span>آگهی‌های کاری جدید</span>
            </label>
            {jobsEnabled && (
              <div className="push-channel-card__fields">
                <label className="push-field-label" htmlFor="push-job-cat">
                  دستهٔ شغلی
                </label>
                <select
                  id="push-job-cat"
                  className="push-field-control"
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value)}
                >
                  <option value="">همه مشاغل</option>
                  {JOB_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <label className="push-field-label" htmlFor="push-job-q">
                  کلیدواژه (اختیاری)
                </label>
                <input
                  id="push-job-q"
                  className="push-field-control"
                  type="text"
                  maxLength={60}
                  value={jobQuery}
                  onChange={(e) => setJobQuery(e.target.value)}
                  placeholder="مثلاً: برنامه‌نویس، آشپز، پرستار"
                />
              </div>
            )}
          </fieldset>

          <fieldset className="push-channel-card">
            <legend className="sr-only">تنظیمات اعلان آگهی متفرقه</legend>
            <label className="push-channel-card__toggle">
              <input
                type="checkbox"
                checked={classifiedsEnabled}
                onChange={(e) => setClassifiedsEnabled(e.target.checked)}
              />
              <span>آگهی‌های متفرقه جدید</span>
            </label>
            {classifiedsEnabled && (
              <div className="push-channel-card__fields">
                <label className="push-field-label" htmlFor="push-cls-cat">
                  دستهٔ آگهی
                </label>
                <select
                  id="push-cls-cat"
                  className="push-field-control"
                  value={classifiedCategory}
                  onChange={(e) => setClassifiedCategory(e.target.value)}
                >
                  <option value="">همه دسته‌ها</option>
                  {CLASSIFIED_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <label className="push-field-label" htmlFor="push-cls-q">
                  کلیدواژه (اختیاری)
                </label>
                <input
                  id="push-cls-q"
                  className="push-field-control"
                  type="text"
                  maxLength={60}
                  value={classifiedQuery}
                  onChange={(e) => setClassifiedQuery(e.target.value)}
                  placeholder="مثلاً: آپارتمان، خودرو، دوچرخه"
                />
              </div>
            )}
          </fieldset>

          <div className="push-modal__actions">
            <button type="submit" className="btn btn--primary" disabled={busy || (!serverReady && !stored)}>
              {busy ? 'در حال ثبت…' : stored ? 'ذخیره تنظیمات' : 'فعال‌سازی اعلان'}
            </button>
            {stored && (
              <button
                type="button"
                className="btn btn--ghost"
                disabled={busy}
                onClick={handleUnsubscribe}
              >
                لغو اشتراک
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
