import AdRequestForm from '@/components/AdRequestForm/AdRequestForm'
import AdSlot from '@/components/AdSlot/AdSlot'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import StepsCard from '@/components/StepsCard/StepsCard'
import { ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'

/**
 * صفحه عمومی درخواست تبلیغ. فرم فقط اطلاعات تماس می‌گیرد؛ جایگاه و جزئیات نمایش
 * بعد از تماس در پنل تعیین می‌شود. درخواست در تب «درخواست‌های آگهی» دیده می‌شود.
 * چیدمان همان صفحهٔ ثبت آگهی است: سربرگ مشترک، فرم در کارت و مراحل در ستون کناری.
 */
export default function AdvertisePage() {
  useDocumentTitle('درخواست تبلیغات')
  usePageHead({
    title: 'درخواست تبلیغات',
    description:
      'شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی جایگاه و جزئیات تبلیغ با شما تماس بگیریم.',
    path: ROUTE_PATTERNS.advertise,
    type: 'website',
  })

  return (
    <div className="container page advertise">
      <AdSlot placement={PLACEMENT.ADVERTISE_TOP} priority showPlaceholder={false} />

      <ArticleHeader
        title="درخواست تبلیغات"
        lead="شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی جایگاه و جزئیات تبلیغ با شما تماس بگیریم. درخواست شما در پنل مدیریت ثبت می‌شود."
      />

      <DetailLayout
        className="advertise__layout"
        aside={
          <StepsCard
            title="بعد از ارسال چه می‌شود؟"
            steps={[
              { title: 'ثبت درخواست', text: 'کد پیگیری می‌گیرید تا وضعیت درخواست را ببینید.' },
              { title: 'تماس با شما', text: 'تیم تبلیغات با تلفن یا ایمیلی که داده‌اید تماس می‌گیرد.' },
              { title: 'انتشار تبلیغ', text: 'جایگاه و زمان نمایش را با هم نهایی می‌کنیم و تبلیغ منتشر می‌شود.' },
            ]}
          />
        }
      >
        <AdRequestForm />
      </DetailLayout>
    </div>
  )
}
