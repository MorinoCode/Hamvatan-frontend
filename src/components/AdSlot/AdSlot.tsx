import AdBanner from '@/components/AdBanner/AdBanner'
import AdPlaceholder from '@/components/AdPlaceholder/AdPlaceholder'
import AdSponsoredCard from '@/components/AdSponsoredCard/AdSponsoredCard'
import AdTextLink from '@/components/AdTextLink/AdTextLink'
import { AD_TYPE, getPlacementMeta, type AdPlacement } from '@/constants/adPlacements'
import { useAdImpression } from '@/hooks/useAdImpression'
import { useAds } from '@/hooks/useAds'
import { useQueryError } from '@/hooks/useQueryError'
import { trackAdClick } from '@/services/adsService'
import type { Ad, AdContentProps } from '@/types'
import './AdSlot.css'

interface AdSlotProps {
  placement: AdPlacement
  limit?: number
  className?: string
  /**
   * فقط برای جایگاه بالای صفحه (اولین بنر صفحه): تصویرش کاندید LCP است و
   * eager/high می‌رود. جایگاه‌های میانی/پایین این prop را نمی‌گیرند.
   */
  priority?: boolean
  /**
   * غیرفعال کردن placeholder "آگهی شما اینجا" برای صفحات خاص.
   * پیش‌فرض: true برای تمام صفحات، false برای /advertise و صفحات status.
   */
  showPlaceholder?: boolean
}

// تنها نقطه‌ای که یک صفحه/کامپوننت باید برای نمایش تبلیغ استفاده کند:
//   <AdSlot placement={PLACEMENT.NEWS_TOP} />
// هیچ آگهی‌ای در کد هاردکد نمی‌شود؛ محتوا همیشه از API می‌آید.
//
export default function AdSlot({ placement, limit, className = '', priority = false, showPlaceholder = true }: AdSlotProps) {
  const query = useAds(placement, { limit })
  const meta = getPlacementMeta(placement)
  const ads = (query.data ?? []).filter((ad: Ad) => ad.id && (!meta || meta.formats.includes(ad.type)))
  const { isError, isPlaceholderData, refetch, isServerError } = useQueryError(query)

  // جایگاهی که مدیر در پنل خاموش کرده: نه تبلیغ، نه جای‌خالی «اینجا جای تبلیغ شماست».
  if (query.isPlacementOff) return null

  if (isError) {
    // در حالت خطا، قاب خالی با امکان تلاش دوباره نمایش می‌دهیم
    // placeholder نمایش نمی‌دهیم چون ممکن است فریب‌دهنده باشد (unsold inventory vs outage)
    return (
      <div className={`ad-slot ${className}`.trim()}>
        <div className="ad-slot__frame ad-slot__frame--error" role="alert" aria-live="polite">
          {!isPlaceholderData && !isServerError && (
            <button
              type="button"
              className="ad-slot__retry"
              onClick={refetch}
              aria-label="تلاش دوباره برای بارگذاری تبلیغ"
            >
              تلاش دوباره
            </button>
          )}
        </div>
      </div>
    )
  }

  // بدون تبلیغ و بدون جای‌خالی، قاب نسبت‌دار بنر فضای خالی بزرگی بالای صفحه
  // می‌گذاشت؛ پس چیزی رندر نمی‌شود.
  if (!query.isLoading && !ads.length && !showPlaceholder) return null

  return (
    <div className={`ad-slot ${className}`.trim()}>
      <div className="ad-slot__frame">
        {query.isLoading ? (
          // قاب خالی و aria-hidden: هیچ محتوایی برای خواندن ندارد.
          <div className="ad-slot__skeleton" aria-hidden="true" />
        ) : ads.length ? (
          ads.map((ad: Ad) => <AdRenderer key={ad.id} ad={ad} priority={priority} />)
        ) : (
          // به اینجا فقط با showPlaceholder می‌رسیم؛ حالت بدون جای‌خالی بالاتر null برگردانده.
          <AdPlaceholder placement={placement} />
        )}
      </div>
    </div>
  )
}

function AdRenderer({ ad, priority }: { ad: Ad; priority: boolean }) {
  const impressionRef = useAdImpression(ad.id, ad.placement as AdPlacement)
  const sharedProps: AdContentProps = {
    ad,
    containerRef: impressionRef,
    onClick: () => void trackAdClick(ad.id, ad.placement as AdPlacement),
  }

  switch (ad.type) {
    case AD_TYPE.BANNER:
      // فقط بنر از priority استفاده می‌کند؛ کارت/لینک تبلیغ تصویر LCP نیست.
      return <AdBanner {...sharedProps} priority={priority} />
    case AD_TYPE.SPONSORED_CARD:
      return <AdSponsoredCard {...sharedProps} />
    case AD_TYPE.TEXT_LINK:
      return <AdTextLink {...sharedProps} />
    default:
      // نوع ناشناخته: به‌جای شکستن صفحه، نادیده گرفته می‌شود
      return null
  }
}