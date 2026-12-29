import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown } from 'lucide-react'
import { PLACEMENT } from '@/constants/adPlacements'
import { fetchAdPackages } from '@/services/adRequestsService'
import type { AdPackageItem, AdPackageTier } from '@/types'

const TIER_LABELS: Record<AdPackageTier, string> = {
  premium: 'ویژه صفحه اول',
  featured: 'پربازدید',
  standard: 'استاندارد',
}

interface PageGroupMeta {
  key: string
  title: string
  subtitle: string
  codes: readonly string[]
}

const PAGE_GROUPS: readonly PageGroupMeta[] = [
  {
    key: 'home',
    title: 'صفحهٔ اصلی (خانه)',
    subtitle: 'پربازدیدترین جایگاه در صفحهٔ اول سایت',
    codes: [PLACEMENT.HOME_HERO],
  },
  {
    key: 'news',
    title: 'صفحهٔ اخبار و جزئیات خبر',
    subtitle: 'فهرست اخبار سوئد و صفحهٔ خواندن هر خبر',
    codes: [
      PLACEMENT.NEWS_TOP,
      PLACEMENT.NEWS_INFEED,
      PLACEMENT.NEWS_BOTTOM,
      PLACEMENT.ARTICLE_TOP,
      PLACEMENT.ARTICLE_BOTTOM,
    ],
  },
  {
    key: 'jobs',
    title: 'صفحهٔ کاریابی و استخدام',
    subtitle: 'فهرست فرصت‌های شغلی و صفحهٔ هر آگهی کاری',
    codes: [
      PLACEMENT.JOBS_TOP,
      PLACEMENT.JOBS_BOTTOM,
      PLACEMENT.JOB_TOP,
      PLACEMENT.JOB_BOTTOM,
    ],
  },
  {
    key: 'classifieds',
    title: 'صفحهٔ آگهی‌ها و نیازمندی‌ها',
    subtitle: 'فهرست نیازمندی‌ها و صفحهٔ هر آگهی متفرقه',
    codes: [
      PLACEMENT.CLASSIFIEDS_TOP,
      PLACEMENT.CLASSIFIEDS_INFEED,
      PLACEMENT.CLASSIFIEDS_BOTTOM,
      PLACEMENT.CLASSIFIED_TOP,
      PLACEMENT.CLASSIFIED_BOTTOM,
    ],
  },
  {
    key: 'businesses',
    title: 'صفحهٔ کسب‌وکارها',
    subtitle: 'دایرکتوری و پروفایل کسب‌وکارهای ایرانی در سوئد',
    codes: [
      PLACEMENT.BUSINESSES_TOP,
      PLACEMENT.BUSINESSES_BOTTOM,
      PLACEMENT.BUSINESS_TOP,
    ],
  },
  {
    key: 'other',
    title: 'سایر صفحات سایت',
    subtitle: 'صفحهٔ تبلیغات و صفحات پیگیری وضعیت',
    codes: [
      PLACEMENT.ADVERTISE_TOP,
      PLACEMENT.STATUS_TOP,
      PLACEMENT.LISTING_STATUS_TOP,
    ],
  },
]

interface GroupedPackages {
  key: string
  title: string
  subtitle: string
  items: AdPackageItem[]
  availableCount: number
  totalCapacity: number
  minWeeklyPrice: number | null
}

function minPositivePrice(items: AdPackageItem[]): number | null {
  const prices = items
    .map((item) => item.weeklyPriceSek)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  return prices.length > 0 ? Math.min(...prices) : null
}

function groupPackagesByPage(items: AdPackageItem[]): GroupedPackages[] {
  const byCode = new Map(items.map((item) => [item.code, item]))
  const assigned = new Set<string>()
  const groups: GroupedPackages[] = []

  for (const group of PAGE_GROUPS) {
    const matched: AdPackageItem[] = []
    for (const code of group.codes) {
      const found = byCode.get(code)
      if (found) {
        matched.push(found)
        assigned.add(code)
      }
    }
    if (matched.length > 0) {
      groups.push({
        key: group.key,
        title: group.title,
        subtitle: group.subtitle,
        items: matched,
        availableCount: matched.reduce((sum, item) => sum + (item.isAvailable ? item.availableSlots : 0), 0),
        totalCapacity: matched.reduce((sum, item) => sum + item.maxItems, 0),
        minWeeklyPrice: minPositivePrice(matched),
      })
    }
  }

  const leftovers = items.filter((item) => !assigned.has(item.code))
  if (leftovers.length > 0) {
    const existingOther = groups.find((group) => group.key === 'other')
    if (existingOther) {
      existingOther.items.push(...leftovers)
      existingOther.availableCount += leftovers.reduce(
        (sum, item) => sum + (item.isAvailable ? item.availableSlots : 0),
        0,
      )
      existingOther.totalCapacity += leftovers.reduce((sum, item) => sum + item.maxItems, 0)
      existingOther.minWeeklyPrice = minPositivePrice(existingOther.items)
    } else {
      groups.push({
        key: 'other',
        title: 'سایر صفحات سایت',
        subtitle: 'جایگاه‌های تبلیغاتی در بخش‌های دیگر سایت',
        items: leftovers,
        availableCount: leftovers.reduce((sum, item) => sum + (item.isAvailable ? item.availableSlots : 0), 0),
        totalCapacity: leftovers.reduce((sum, item) => sum + item.maxItems, 0),
        minWeeklyPrice: minPositivePrice(leftovers),
      })
    }
  }

  return groups
}

interface AdPackagesGridProps {
  selectedCode: string | null
  onSelect: (pkg: AdPackageItem) => void
}

/**
 * نمایش شفاف جایگاه‌های فعال تبلیغات، دسته‌بندی‌شده بر اساس صفحهٔ نمایش در قالب
 * کشویی (dropdown) تا کاربر دقیقاً بداند هر جایگاه در کدام صفحه است و صفحه شلوغ نشود.
 */
export default function AdPackagesGrid({ selectedCode, onSelect }: AdPackagesGridProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['ads', 'packages'],
    queryFn: ({ signal }) => fetchAdPackages({ signal }),
    staleTime: 0,
  })

  const groups = useMemo(() => groupPackagesByPage(data?.items ?? []), [data?.items])
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [hasInteracted, setHasInteracted] = useState(false)

  if (isError) return null

  const activeOpenKey = hasInteracted ? openKey : (groups[0]?.key ?? null)

  function toggleGroup(key: string) {
    setHasInteracted(true)
    setOpenKey((current) => {
      const effective = hasInteracted ? current : (groups[0]?.key ?? null)
      return effective === key ? null : key
    })
  }

  return (
    <section className="ad-packages" aria-labelledby="ad-packages-heading">
      <div className="ad-packages__header">
        <div>
          <h2 id="ad-packages-heading" className="ad-packages__title">
            جایگاه‌ها و تعرفهٔ تبلیغات
          </h2>
          <p className="ad-packages__lead">
            هر بخش را باز کنید تا جایگاه‌های همان صفحه، ظرفیت زنده و تعرفه (کرون سوئد) را ببینید.
          </p>
        </div>
      </div>

      {isPending ? (
        <div className="ad-packages__loading" role="status">
          در حال دریافت جایگاه‌های فعال…
        </div>
      ) : groups.length === 0 ? null : (
        <div className="ad-packages__groups">
          {groups.map((group) => {
            const isOpen = activeOpenKey === group.key
            const hasSelected = group.items.some((pkg) => pkg.code === selectedCode)
            const panelId = `ad-packages-group-${group.key}`

            return (
              <div
                key={group.key}
                className={`ad-packages__group${isOpen ? ' is-open' : ''}${hasSelected ? ' has-selected' : ''}`}
              >
                <button
                  type="button"
                  className="ad-packages__group-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleGroup(group.key)}
                >
                  <span className="ad-packages__group-info">
                    <span className="ad-packages__group-title">
                      {group.title}
                      {hasSelected && <span className="ad-packages__group-picked">انتخاب‌شده</span>}
                    </span>
                    <span className="ad-packages__group-subtitle">{group.subtitle}</span>
                  </span>

                  <span className="ad-packages__group-meta">
                    <span className="ad-packages__group-count">
                      {group.items.length.toLocaleString('fa-IR')} جایگاه
                      {group.availableCount > 0
                        ? ` · ${group.availableCount.toLocaleString('fa-IR')} از ${group.totalCapacity.toLocaleString('fa-IR')} ظرفیت آزاد`
                        : ` · تکمیل ظرفیت (${group.totalCapacity.toLocaleString('fa-IR')} پر)`}
                    </span>
                    <span className="ad-packages__group-price">
                      {group.minWeeklyPrice !== null
                        ? `از ${group.minWeeklyPrice.toLocaleString('fa-IR')} کرون/هفته`
                        : 'قیمت توافقی'}
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className="ad-packages__group-chevron"
                    />
                  </span>
                </button>

                <div
                  id={panelId}
                  className="ad-packages__group-panel"
                  hidden={!isOpen}
                >
                  <div className="ad-packages__grid">
                    {group.items.map((pkg) => {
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
                                ? `${pkg.availableSlots.toLocaleString('fa-IR')} از ${pkg.maxItems.toLocaleString('fa-IR')} جایگاه آزاد`
                                : `تکمیل ظرفیت (${pkg.liveAds.toLocaleString('fa-IR')} از ${pkg.maxItems.toLocaleString('fa-IR')} پر)`}
                            </span>
                          </div>

                          <h3 className="ad-package-card__label">{pkg.label}</h3>

                          <dl className="ad-package-card__prices">
                            <div>
                              <dt>هفتگی</dt>
                              <dd>
                                {pkg.weeklyPriceSek !== null
                                  ? `${pkg.weeklyPriceSek.toLocaleString('fa-IR')} کرون`
                                  : 'توافقی'}
                              </dd>
                            </div>
                            <div>
                              <dt>ماهانه</dt>
                              <dd>
                                {pkg.monthlyPriceSek !== null
                                  ? `${pkg.monthlyPriceSek.toLocaleString('fa-IR')} کرون`
                                  : 'توافقی'}
                              </dd>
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
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
