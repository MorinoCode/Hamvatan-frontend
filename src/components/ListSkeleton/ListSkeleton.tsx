import './ListSkeleton.css'

type ListSkeletonVariant = 'news' | 'job' | 'classified' | 'business'

interface ListSkeletonProps {
  /** نوع کارت فهرست؛ حداقل ارتفاع قاب کارت را با همان فهرست هم‌اندازه می‌کند. */
  variant: ListSkeletonVariant
  count?: number
  label?: string
}

const VARIANTS: Record<ListSkeletonVariant, { height: string; label: string }> = {
  // ارتفاع‌ها از کارت‌های واقعی همان فهرست اندازه‌گیری شده‌اند (عرض ~۹۹۰px)،
  // تا قاب اسکلتون در همان ردیف‌ها بنشیند و آمدن داده صفحه را جابه‌جا نکند.
  news: { height: '270px', label: 'در حال دریافت اخبار…' },
  job: { height: '218px', label: 'در حال دریافت آگهی‌های کاری…' },
  classified: { height: '197px', label: 'در حال دریافت آگهی‌ها…' },
  business: { height: '212px', label: 'در حال دریافت کسب‌وکارها…' },
}

/**
 * اسکلتون فهرست‌ها: به‌جای لودر کوچک، همان شبکهٔ کارت‌ها با قاب‌های هم‌ارتفاع
 * رندر می‌شود تا آمدن دادهٔ واقعی چیدمان (و فوتر/صفحه‌بندی) را جابه‌جا نکند.
 *
 * عمداً سبک است: فقط چند نوار CSS، بدون تصویر/آیکون و بدون DOM اضافه. قاب
 * `aria-hidden` است و اعلام «در حال دریافت» یک ناحیهٔ `role=status` جدا دارد؛
 * پس صفحه‌خوان متن می‌شنود و صفحه‌بین اسکلتون را به‌عنوان محتوا نمی‌خواند.
 *
 * فقط در فهرست‌هایی استفاده می‌شود که بارگذاری اولیه جای یک شبکهٔ کامل را
 * می‌گیرد؛ بارگذاری درون‌صفحه‌ای (placeholder) کارت‌های قبلی را نگه می‌دارد.
 */
export default function ListSkeleton({ variant, count = 6, label }: ListSkeletonProps) {
  const meta = VARIANTS[variant]

  return (
    <div className="list-skeleton" aria-busy="true">
      <span className="sr-only" role="status">
        {label ?? meta.label}
      </span>
      <div
        className={`card-grid list-skeleton__grid list-skeleton__grid--${variant}`}
        style={{ '--skeleton-card-height': meta.height } as React.CSSProperties}
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="card list-skeleton__card">
            <span className="list-skeleton__bar list-skeleton__bar--short" />
            <span className="list-skeleton__bar list-skeleton__bar--title" />
            <span className="list-skeleton__bar" />
            <span className="list-skeleton__bar list-skeleton__bar--last" />
            <span className="list-skeleton__bar list-skeleton__bar--footer" />
          </div>
        ))}
      </div>
    </div>
  )
}
