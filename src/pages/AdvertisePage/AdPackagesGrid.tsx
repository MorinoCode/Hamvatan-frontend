import { useQuery } from '@tanstack/react-query'
import { Check, Sparkles } from 'lucide-react'
import { fetchAdPackages } from '@/services/adRequestsService'
import type { AdPackageItem, AdPackageTier } from '@/types'

const TIER_LABELS: Record<AdPackageTier, string> = {
  premium: 'ویژه صفحه اول',
  featured: 'پربازدید',
  standard: 'استاندارد',
}

interface AdPackagesGridProps {
  selectedCode: string | null
  onSelect: (pkg: AdPackageItem) => void
}

/**
 * نمایش شفاف جایگاه‌های فعال تبلیغات، تعرفهٔ تقریبی و ظرفیت آزاد هر جایگاه.
 * انتخاب هر کارت، فرم درخواست تبلیغ زیر آن را برای همان جایگاه آماده می‌کند.
 */
export default function AdPackagesGrid({ selectedCode, onSelect }: AdPackagesGridProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['ads', 'packages'],
    queryFn: ({ signal }) => fetchAdPackages({ signal }),
    staleTime: 2 * 60 * 1000,
  })

  if (isError) return null

  const items = data?.items ?? []

  return (
    <section className="ad-packages" aria-labelledby="ad-packages-heading">
      <div className="ad-packages__header">
        <div>
          <h2 id="ad-packages-heading" className="ad-packages__title">
            <Sparkles size={18} aria-hidden="true" />
            جایگاه‌ها و تعرفهٔ تبلیغات
          </h2>
          <p className="ad-packages__lead">
            ظرفیت خالی جایگاه‌ها به‌صورت زنده نمایش داده می‌شود. تعرفه‌ها به کرون سوئد (SEK) و برای راهنمایی اولیه هستند.
          </p>
        </div>
      </div>

      {isPending ? (
        <div className="ad-packages__loading" role="status">
          در حال دریافت جایگاه‌های فعال…
        </div>
      ) : items.length === 0 ? null : (
        <div className="ad-packages__grid">
          {items.map((pkg) => {
            const isSelected = selectedCode === pkg.code
            return (
              <article
                key={pkg.code}
                className={`ad-package-card ad-package-card--${pkg.tier}${isSelected ? ' is-selected' : ''}`}
              >
                <div className="ad-package-card__top">
                  <span className={`ad-package-card__tier ad-package-card__tier--${pkg.tier}`}>
                    {TIER_LABELS[pkg.tier]}
                  </span>
                  <span
                    className={`ad-package-card__availability${
                      pkg.isAvailable
                        ? ' ad-package-card__availability--open'
                        : ' ad-package-card__availability--full'
                    }`}
                  >
                    {pkg.isAvailable
                      ? `${pkg.availableSlots.toLocaleString('fa-IR')} جایگاه آزاد`
                      : 'تکمیل ظرفیت'}
                  </span>
                </div>

                <h3 className="ad-package-card__label">{pkg.label}</h3>

                <dl className="ad-package-card__prices">
                  <div>
                    <dt>هفتگی</dt>
                    <dd>{pkg.weeklyPriceSek.toLocaleString('fa-IR')} کرون</dd>
                  </div>
                  <div>
                    <dt>ماهانه</dt>
                    <dd>{pkg.monthlyPriceSek.toLocaleString('fa-IR')} کرون</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  className={`btn ${isSelected ? 'btn--primary' : 'btn--ghost'} btn--block ad-package-card__btn`}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(pkg)}
                >
                  {isSelected ? (
                    <>
                      <Check size={15} aria-hidden="true" />
                      انتخاب شد
                    </>
                  ) : pkg.isAvailable ? (
                    'انتخاب این جایگاه'
                  ) : (
                    'ثبت در لیست انتظار'
                  )}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
