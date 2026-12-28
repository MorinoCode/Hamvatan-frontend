import { CheckCircle2 } from 'lucide-react'
import { ROUTES } from '@/config/routes'
import type { ListingReceipt } from '@/types'

interface PostAdReceiptProps {
  receipt: ListingReceipt
  onManageListings: () => void
  onReset: () => void
  onGoHome: () => void
}

export default function PostAdReceipt({
  receipt,
  onManageListings,
  onReset,
  onGoHome,
}: PostAdReceiptProps) {
  return (
    <div className="postad-receipt">
      <div className="postad-receipt__card">
        <div className="postad-receipt__icon" aria-hidden="true">
          <CheckCircle2 size={40} />
        </div>
        <h2>آگهی شما ثبت شد</h2>
        <p className="postad-receipt__status">
          وضعیت: {receipt.status === 'pending_review' ? 'در انتظار بررسی' : receipt.status}
        </p>
        <p className="postad-receipt__note">
          این آگهی به حساب کاربری شما متصل شد. هر زمان می‌توانید از بخش «آگهی‌های من» در پروفایل خود آن را ویرایش، تمدید یا حذف کنید.
        </p>
        <div className="postad-receipt__actions">
          <button type="button" className="btn btn--primary btn--block" onClick={onManageListings}>
            مدیریت آگهی‌های من
          </button>
          <button type="button" className="btn btn--ghost btn--block" onClick={onReset}>
            ثبت آگهی جدید
          </button>
          <button type="button" className="btn btn--ghost btn--block" onClick={onGoHome}>
            بازگشت به صفحه اصلی
          </button>
        </div>
      </div>
    </div>
  )
}

export { ROUTES }
