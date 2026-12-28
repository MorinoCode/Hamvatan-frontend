import { Link } from 'react-router-dom'
import FormAlert from '@/components/FormAlert/FormAlert'
import { ROUTES } from '@/config/routes'
import type { ListingKind, ListingReceipt } from '@/types'

interface ListingRequestReceiptProps {
  kind: ListingKind
  prefix: 'classified-request' | 'job-request'
  receipt: ListingReceipt
  onReset: () => void
  onClose: () => void
}

/** پنل رسید مشترک پس از ثبت آگهی کاری یا متفرقه در دیالوگ درخواست. */
export default function ListingRequestReceipt({
  kind,
  prefix,
  receipt,
  onReset,
  onClose,
}: ListingRequestReceiptProps) {
  return (
    <div className={`${prefix}__success`}>
      <span className={`${prefix}__badge`}>در انتظار بررسی</span>
      <h3 className={`${prefix}__success-title`}>آگهی شما ثبت شد</h3>
      <p className={`${prefix}__success-text`}>{receipt.message}</p>

      {receipt.duplicate && (
        <FormAlert tone="info">
          این آگهی شبیه آگهی قبلی شماست و برای بررسی اولویت‌دار علامت خورد.
        </FormAlert>
      )}

      <p className={`${prefix}__hint`}>
        کد پیگیری مخصوص همین آگهی است؛ وضعیت آن بعد از تأیید یا رد به‌روز می‌شود.
      </p>

      <div className={`${prefix}__actions`}>
        <Link className="btn btn--primary" to={`${ROUTES.account}?tab=listings`} onClick={onClose}>
          مدیریت آگهی‌های من
        </Link>
        <Link className="btn btn--ghost" to={ROUTES.listingStatus(kind, receipt.statusToken)}>
          پیگیری وضعیت آگهی
        </Link>
        <button type="button" className="btn btn--ghost" onClick={onReset}>
          ثبت آگهی دیگر
        </button>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          بستن
        </button>
      </div>
    </div>
  )
}
