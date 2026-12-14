import AdRequestForm from '@/components/AdRequestForm/AdRequestForm'
import AdSlot from '@/components/AdSlot/AdSlot'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/**
 * صفحه عمومی درخواست تبلیغ. فرم فقط اطلاعات تماس می‌گیرد؛ جایگاه و جزئیات نمایش
 * بعد از تماس در پنل تعیین می‌شود. درخواست در تب «درخواست‌های آگهی» دیده می‌شود.
 */
export default function AdvertisePage() {
  useDocumentTitle('درخواست تبلیغات')

  return (
    <div className="container page advertise">
      <AdSlot placement={PLACEMENT.ADVERTISE_TOP} priority showPlaceholder={false} />

      <header className="page-header">
        <h1 className="page-title">درخواست تبلیغات</h1>
        <p className="page-description">
          شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی جایگاه و جزئیات تبلیغ با شما
          تماس بگیریم. درخواست شما در پنل مدیریت ثبت می‌شود.
        </p>
      </header>

      <AdRequestForm />
    </div>
  )
}
