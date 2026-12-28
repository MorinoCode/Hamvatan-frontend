import { Link, useLocation } from 'react-router-dom'
import CardStats from '@/components/CardStats/CardStats'
import HighlightText from '@/components/HighlightText/HighlightText'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { ROUTES } from '@/config/routes'
import { useNewsCategories } from '@/hooks/useNews'
import { useNewsDetailPrefetch } from '@/hooks/useNewsDetailPrefetch'
import { NEWS_CARD_SIZES, NEWS_FEATURED_SIZES } from '@/lib/responsiveImage'
import type { NewsItem } from '@/types'
import { formatDate } from '@/utils/format'
import './NewsCard.css'

type NewsCardVariant = 'default' | 'featured'

interface NewsCardProps {
  item: NewsItem
  variant?: NewsCardVariant
  highlight?: string
  priority?: boolean
}

export default function NewsCard({ item, variant = 'default', highlight, priority = false }: NewsCardProps) {
  // برچسب از همان فهرست دیتابیسی می‌آید که آرشیو/نقشه را می‌سازد؛ کارتی که
  // دسته‌اش در فهرست نیست بج نمی‌گیرد (نه متن خالی، نه لینک ۴۰۴).
  const categories = useNewsCategories()
  const category = categories.data?.find((entry) => entry.slug === item.category)
  // با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس)، خود خبر پیش‌واکشی می‌شود تا
  // کلیک بدون لودینگ باز شود (کم‌داده/اتصال کند گارد دارد). مسیر فعلی هم داده
  // می‌شود تا کارتِ همان صفحهٔ باز، پیش‌واکشی تکراری نگیرد.
  const { pathname } = useLocation()
  const prefetch = useNewsDetailPrefetch(item.slug, { currentPathname: pathname })
  // در کارت ویژه کاور «پس‌زمینهٔ» کل کارت است، نه تصویر بالای متن؛ بدون کاور
  // همان پس‌زمینهٔ آبی برند می‌ماند. کارت‌های عادی همان کاور ۱۶:۹ بالای متن را
  // دارند، چون در فهرست کنار هم می‌نشینند و پس‌زمینه‌شدن متن را ناخوانا می‌کند.
  const featuredCover = variant === 'featured' ? item.image : undefined

  const meta = category ? (
    <div className="news-card__meta meta">
      <Link className="badge" to={ROUTES.news(category.slug)}>
        {category.name}
      </Link>
    </div>
  ) : null

  const title = (
    <h3 className="news-card__title">
      <Link to={ROUTES.newsDetail(item.slug)}>
        <HighlightText text={item.title} query={highlight} />
      </Link>
    </h3>
  )

  return (
    // هندلرها روی کل کارت‌اند، نه فقط لینک عنوان: «قصد» همان لحظه‌ای است که
    // نشانگر روی کارت می‌رسد. فوکوس هم از لینک داخلی بالا می‌آید (React
    // onFocus مثل focusin حباب می‌کند)، پس ناوبری با کیبورد هم پوشش دارد.
    <article
      className={`news-card news-card--${variant}`}
      onPointerEnter={prefetch.onHover}
      onFocus={prefetch.onHover}
      onPointerDown={prefetch.onPress}
      onTouchStart={prefetch.onPress}
    >
      {/* کاور خبر: همان زیرساخت آپلود/نسخه‌های چنداندازهٔ بقیهٔ تصاویر سایت.
          تنبل و کم‌اولویت است (LCP فهرست نیست)؛ فقط صفحهٔ جزئیات کاور را
          eager + preload می‌کند. ابعاد اسمی ۱۶:۹ همان قابی است که CSS با
          aspect-ratio رزرو می‌کند (CLS صفر)، و alt از فرم پنل می‌آید؛ ردیف‌های
          قدیمی که alt ندارند تزئینی می‌مانند تا تیتر دوبار خوانده نشود.
          لینک تصویر از ترتیب tab بیرون است (tabIndex=-1) چون لینک عنوان
          دقیقاً همین مقصد را دارد و دو توقف صفحه‌کلید لازم نیست. */}
      {featuredCover && (
        // تصویر تزئینی است (تیتر همان خبر را می‌گوید): alt خالی و aria-hidden،
        // تا صفحه‌خوان دو بار محتوا را نخواند. srcset/AVIF همان زیرساخت بقیهٔ
        // تصاویر است، پس کاور پس‌زمینه هم نسخهٔ سبک می‌گیرد.
        <div className="news-card__cover" aria-hidden="true">
          <ResponsiveImage
            src={featuredCover}
            alt=""
            sizes={NEWS_FEATURED_SIZES}
            width={1200}
            height={675}
            priority={priority}
          />
        </div>
      )}

      {/* کارت عادی با تصویر: دسته و تیتر روی تصویر می‌نشینند و خلاصه و آمار
          زیر آن. بدون تصویر (و در کارت ویژه) همان چیدمان ساده. */}
      {item.image && !featuredCover ? (
        <div className="news-card__hero">
          <Link
            className="news-card__media"
            to={ROUTES.newsDetail(item.slug)}
            tabIndex={-1}
          >
            <ResponsiveImage
              src={item.image}
              alt={item.imageAlt ?? ''}
              sizes={NEWS_CARD_SIZES}
              width={1200}
              height={675}
              priority={priority}
            />
          </Link>
          <div className="news-card__overlay">
            {meta}
            {title}
          </div>
        </div>
      ) : (
        <>
          {meta}
          {title}
        </>
      )}

      {item.excerpt && (
        <p className="news-card__excerpt">
          <HighlightText text={item.excerpt} query={highlight} />
        </p>
      )}

      {/* ردیف آمار پایین کارت: منبع (راست)، تاریخ، زمان مطالعه (چپ). مقدار
          درشت و برچسب کوچک زیرش، با خط جداکننده بین ستون‌ها. */}
      <CardStats
        className="news-card__stats"
        items={[
          { label: 'منبع', value: item.source, className: 'news-card__stat--source' },
          { label: 'انتشار', value: formatDate(item.publishedAt) },
          {
            label: 'مطالعه',
            value: item.readingTime ? `${item.readingTime.toLocaleString('fa-IR')} دقیقه مطالعه` : null,
            end: true,
            className: 'news-card__stat--reading',
          },
        ]}
      />

      {/* کل کارت در دسکتاپ کلیک‌پذیر است، نه فقط تیتر/تصویر. این لینک تکراری
          و نامرئی است و از ترتیب tab بیرون (aria-hidden + tabIndex=-1)؛ در
          موبایل CSS پنهانش می‌کند تا لمس کارت با اسکرول تداخل نکند. */}
      <Link
        className="card-hit-area"
        to={ROUTES.newsDetail(item.slug)}
        aria-hidden="true"
        tabIndex={-1}
      />
    </article>
  )
}
