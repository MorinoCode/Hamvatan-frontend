import { Link } from 'react-router-dom'
import { ROUTE_PATTERNS } from '@/config/routes'
import { getPlacementMeta, type AdPlacement } from '@/constants/adPlacements'
import './AdPlaceholder.css'

interface AdPlaceholderProps {
  placement: AdPlacement
}

// وقتی برای جایگاهی آگهی فعالی از API نیامده، جایگاه خالی نمی‌ماند:
// یک کارت تبلیغاتی «جای شما خالی است» با دکمهٔ سفارش تبلیغ نشان داده می‌شود تا
// بازدیدکننده/کسب‌وکار مسیر رزرو را ببیند و پنل هم درخواست را در تب خودش بگیرد.
export default function AdPlaceholder({ placement }: AdPlaceholderProps) {
  const meta = getPlacementMeta(placement)

  return (
    <aside className="ad-placeholder" aria-label="جایگاه تبلیغات">
      <span className="ad-placeholder__label">جایگاه تبلیغ</span>
      <p className="ad-placeholder__title">اینجا جای تبلیغ شماست</p>
      <p className="ad-placeholder__text">
        {meta ? `${meta.label} — ` : ''}
        برای رزرو همین جایگاه با ما تماس بگیرید؛ متن، تصویر و لینک را خودتان انتخاب می‌کنید.
      </p>
      <Link className="btn btn--primary ad-placeholder__cta" to={ROUTE_PATTERNS.advertise}>
        سفارش تبلیغ
      </Link>
    </aside>
  )
}
