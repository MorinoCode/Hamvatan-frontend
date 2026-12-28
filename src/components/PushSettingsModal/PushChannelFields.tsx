import { CITIES, CLASSIFIED_CATEGORIES, JOB_CATEGORIES, NEWS_CATEGORIES } from '@/constants/categories'

interface PushChannelFieldsProps {
  newsEnabled: boolean
  newsCategory: string
  jobsEnabled: boolean
  jobCategory: string
  jobCity: string
  jobQuery: string
  classifiedsEnabled: boolean
  classifiedCategory: string
  classifiedCity: string
  classifiedQuery: string
  onNewsEnabledChange: (value: boolean) => void
  onNewsCategoryChange: (value: string) => void
  onJobsEnabledChange: (value: boolean) => void
  onJobCategoryChange: (value: string) => void
  onJobCityChange: (value: string) => void
  onJobQueryChange: (value: string) => void
  onClassifiedsEnabledChange: (value: boolean) => void
  onClassifiedCategoryChange: (value: string) => void
  onClassifiedCityChange: (value: string) => void
  onClassifiedQueryChange: (value: string) => void
}

export default function PushChannelFields({
  newsEnabled,
  newsCategory,
  jobsEnabled,
  jobCategory,
  jobCity,
  jobQuery,
  classifiedsEnabled,
  classifiedCategory,
  classifiedCity,
  classifiedQuery,
  onNewsEnabledChange,
  onNewsCategoryChange,
  onJobsEnabledChange,
  onJobCategoryChange,
  onJobCityChange,
  onJobQueryChange,
  onClassifiedsEnabledChange,
  onClassifiedCategoryChange,
  onClassifiedCityChange,
  onClassifiedQueryChange,
}: PushChannelFieldsProps) {
  return (
    <>
      <fieldset className="push-channel-card">
        <legend className="sr-only">تنظیمات اعلان بخش اخبار</legend>
        <label className="push-channel-card__toggle">
          <input
            type="checkbox"
            checked={newsEnabled}
            onChange={(e) => onNewsEnabledChange(e.target.checked)}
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
              onChange={(e) => onNewsCategoryChange(e.target.value)}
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
            onChange={(e) => onJobsEnabledChange(e.target.checked)}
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
              onChange={(e) => onJobCategoryChange(e.target.value)}
            >
              <option value="">همه مشاغل</option>
              {JOB_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
            <label className="push-field-label" htmlFor="push-job-city">
              شهر (اختیاری)
            </label>
            <select
              id="push-job-city"
              className="push-field-control"
              value={jobCity}
              onChange={(e) => onJobCityChange(e.target.value)}
            >
              <option value="">همه شهرهای سوئد</option>
              {CITIES.map((city) => (
                <option key={city.slug} value={city.slug}>
                  {city.label}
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
              onChange={(e) => onJobQueryChange(e.target.value)}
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
            onChange={(e) => onClassifiedsEnabledChange(e.target.checked)}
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
              onChange={(e) => onClassifiedCategoryChange(e.target.value)}
            >
              <option value="">همه دسته‌ها</option>
              {CLASSIFIED_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
            <label className="push-field-label" htmlFor="push-cls-city">
              شهر (اختیاری)
            </label>
            <select
              id="push-cls-city"
              className="push-field-control"
              value={classifiedCity}
              onChange={(e) => onClassifiedCityChange(e.target.value)}
            >
              <option value="">همه شهرهای سوئد</option>
              {CITIES.map((city) => (
                <option key={city.slug} value={city.slug}>
                  {city.label}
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
              onChange={(e) => onClassifiedQueryChange(e.target.value)}
              placeholder="مثلاً: آپارتمان، خودرو، دوچرخه"
            />
          </div>
        )}
      </fieldset>
    </>
  )
}
