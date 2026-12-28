import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Store, X } from 'lucide-react'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import { ROUTES } from '@/config/routes'
import { BUSINESS_CATEGORIES, CITIES } from '@/constants/categories'
import { useAuth } from '@/hooks/useAuth'
import { useBusinessCategories } from '@/hooks/useBusinesses'
import { ApiError } from '@/services/apiClient'
import { submitBusiness } from '@/services/businessesService'
import type { BusinessSubmissionReceipt, FieldErrors } from '@/types'
import './BusinessSubmitForm.css'

export default function BusinessSubmitForm() {
  const { user } = useAuth()
  const taxonomy = useBusinessCategories()
  const categories = taxonomy.data.categories.length ? taxonomy.data.categories : BUSINESS_CATEGORIES
  const cities = taxonomy.data.locations.length ? taxonomy.data.locations : CITIES

  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [categorySlug, setCategorySlug] = useState('')
  const [citySlug, setCitySlug] = useState('')
  const [tagline, setTagline] = useState('')
  const [description, setDescription] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [address, setAddress] = useState('')
  const [mapsUrl, setMapsUrl] = useState('')
  const [openingHours, setOpeningHours] = useState('')
  const [instagramUrl, setInstagramUrl] = useState('')
  const [telegramUrl, setTelegramUrl] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<BusinessSubmissionReceipt | null>(null)

  const handleOpen = () => {
    setOpen(true)
    setReceipt(null)
    setFormError('')
    setFieldErrors({})
    if (!contactEmail && user?.email) setContactEmail(user.email)
    if (!categorySlug && categories[0]) setCategorySlug(categories[0].slug)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: FieldErrors = {}
    if (name.trim().length < 2) nextErrors.name = 'نام کسب‌وکار باید حداقل ۲ نویسه باشد'
    if (!categorySlug) nextErrors.categorySlug = 'دسته‌بندی را انتخاب کنید'
    if (description.trim().length < 10) nextErrors.description = 'توضیحات باید حداقل ۱۰ نویسه باشد'
    if (!contactEmail.trim()) nextErrors.contactEmail = 'ایمیل تماس را وارد کنید'
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    setFormError('')
    try {
      const res = await submitBusiness({
        name: name.trim(),
        categorySlug,
        citySlug: citySlug || null,
        tagline: tagline.trim() || null,
        description: description.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        address: address.trim() || null,
        mapsUrl: mapsUrl.trim() || null,
        openingHours: openingHours.trim() || null,
        instagramUrl: instagramUrl.trim() || null,
        telegramUrl: telegramUrl.trim() || null,
      })
      setReceipt(res)
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) setFieldErrors(caught.fields)
      setFormError(caught instanceof Error ? caught.message : 'ثبت کسب‌وکار انجام نشد؛ دوباره تلاش کنید.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn--primary btn--sm" onClick={handleOpen}>
        <Store size={16} aria-hidden="true" />
        <span>ثبت کسب‌وکار شما</span>
      </button>

      {open && (
        <div
          className="business-submit-backdrop"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            className="business-submit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="business-submit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="business-submit-modal__head">
              <h2 id="business-submit-title">ثبت و معرفی کسب‌وکار شما</h2>
              <button
                type="button"
                className="business-submit-modal__close"
                aria-label="بستن فرم ثبت کسب‌وکار"
                onClick={() => setOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            {!user ? (
              <div className="business-submit-modal__body">
                <p>برای ثبت رایگان کسب‌وکار در دایرکتوری هم‌وطن ابتدا وارد حساب کاربری خود شوید.</p>
                <Link
                  to={ROUTES.login}
                  state={{ from: ROUTES.businesses() }}
                  className="btn btn--primary"
                >
                  ورود به حساب کاربری
                </Link>
              </div>
            ) : receipt ? (
              <div className="business-submit-modal__body">
                <p role="status">{receipt.message}</p>
                <button type="button" className="btn btn--primary" onClick={() => setOpen(false)}>
                  بستن
                </button>
              </div>
            ) : (
              <form className="business-submit-modal__form" onSubmit={handleSubmit} noValidate>
                <FormAlert>{formError}</FormAlert>

                <FormField
                  id="biz-submit-name"
                  label="نام کسب‌وکار"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={fieldErrors.name}
                  maxLength={120}
                  required
                />

                <div className="business-submit-modal__grid">
                  <div className="form-field">
                    <label className="form-field__label" htmlFor="biz-submit-cat">
                      دسته‌بندی *
                    </label>
                    <select
                      id="biz-submit-cat"
                      className="form-field__input"
                      value={categorySlug}
                      onChange={(e) => setCategorySlug(e.target.value)}
                      required
                    >
                      <option value="">انتخاب دسته</option>
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.categorySlug && (
                      <p className="form-field__error">{fieldErrors.categorySlug}</p>
                    )}
                  </div>

                  <div className="form-field">
                    <label className="form-field__label" htmlFor="biz-submit-city">
                      شهر (اختیاری)
                    </label>
                    <select
                      id="biz-submit-city"
                      className="form-field__input"
                      value={citySlug}
                      onChange={(e) => setCitySlug(e.target.value)}
                    >
                      <option value="">بدون شهر مشخص</option>
                      {cities.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <FormField
                  id="biz-submit-tagline"
                  label="معرفی یک‌خطی (اختیاری)"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  maxLength={160}
                />

                <div className="form-field">
                  <label className="form-field__label" htmlFor="biz-submit-desc">
                    توضیحات کسب‌وکار *
                  </label>
                  <textarea
                    id="biz-submit-desc"
                    className="form-field__input"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={5000}
                    required
                  />
                  {fieldErrors.description && (
                    <p className="form-field__error">{fieldErrors.description}</p>
                  )}
                </div>

                <div className="business-submit-modal__grid">
                  <FormField
                    id="biz-submit-email"
                    label="ایمیل تماس"
                    type="email"
                    dir="ltr"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    error={fieldErrors.contactEmail}
                    required
                  />
                  <FormField
                    id="biz-submit-phone"
                    label="شماره تماس (اختیاری)"
                    type="tel"
                    dir="ltr"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    error={fieldErrors.contactPhone}
                    placeholder="+46 70 123 45 67"
                  />
                </div>

                <div className="business-submit-modal__grid">
                  <FormField
                    id="biz-submit-address"
                    label="آدرس (اختیاری)"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    maxLength={240}
                  />
                  <FormField
                    id="biz-submit-hours"
                    label="ساعات کاری (اختیاری)"
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    maxLength={240}
                    placeholder="مثلاً: همه‌روزه ۱۰ تا ۲۱"
                  />
                </div>

                <FormField
                  id="biz-submit-maps"
                  label="لینک Google Maps (اختیاری)"
                  type="url"
                  dir="ltr"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  error={fieldErrors.mapsUrl}
                  placeholder="https://maps.google.com/..."
                />

                <div className="business-submit-modal__grid">
                  <FormField
                    id="biz-submit-web"
                    label="وب‌سایت (اختیاری)"
                    type="url"
                    dir="ltr"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    error={fieldErrors.websiteUrl}
                  />
                  <FormField
                    id="biz-submit-ig"
                    label="لینک اینستاگرام (اختیاری)"
                    type="url"
                    dir="ltr"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    error={fieldErrors.instagramUrl}
                    placeholder="https://instagram.com/..."
                  />
                </div>

                <FormField
                  id="biz-submit-tg"
                  label="لینک تلگرام (اختیاری)"
                  type="url"
                  dir="ltr"
                  value={telegramUrl}
                  onChange={(e) => setTelegramUrl(e.target.value)}
                  error={fieldErrors.telegramUrl}
                  placeholder="https://t.me/..."
                />

                <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
                  {submitting ? 'در حال ثبت…' : 'ارسال برای بررسی و انتشار'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
