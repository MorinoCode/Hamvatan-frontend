import { useState } from 'react'
import AdRequestForm from '@/components/AdRequestForm/AdRequestForm'
import AdSlot from '@/components/AdSlot/AdSlot'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import StepsCard from '@/components/StepsCard/StepsCard'
import { ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import type { AdPackageItem } from '@/types'
import AdPackagesGrid from './AdPackagesGrid'
import './AdvertisePage.css'

/**
 * صفحه عمومی درخواست تبلیغ. ابتدا جایگاه‌های فعال همراه با تعرفه و ظرفیت زنده
 * نمایش داده می‌شوند و سپس فرم تماس قرار دارد تا تیم تبلیغات با آگهی‌دهنده تماس بگیرد.
 */
export default function AdvertisePage() {
  const [selectedPackage, setSelectedPackage] = useState<AdPackageItem | null>(null)

  useDocumentTitle('درخواست تبلیغات')
  usePageHead({
    title: 'درخواست تبلیغات',
    description:
      'جایگاه‌ها و تعرفه‌های شفاف تبلیغات هم‌وطن را ببینید و شماره تماس یا ایمیل خود را برای هماهنگی بگذارید.',
    path: ROUTE_PATTERNS.advertise,
    type: 'website',
  })

  function handleSelectPackage(pkg: AdPackageItem) {
    setSelectedPackage((current) => (current?.code === pkg.code ? null : pkg))
    const target = document.getElementById('ad-request-contact-name')
    if (target) {
      target.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      target.focus()
    }
  }

  return (
    <div className="container page advertise">
      <AdSlot placement={PLACEMENT.ADVERTISE_TOP} priority />

      <ArticleHeader
        title="درخواست تبلیغات"
        lead="جایگاه‌های پربازدید و ظرفیت خالی را بررسی کنید و شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی نهایی با شما تماس بگیریم."
      />

      <AdPackagesGrid
        selectedCode={selectedPackage?.code ?? null}
        onSelect={handleSelectPackage}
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
        <AdRequestForm
          selectedPackage={selectedPackage}
          onClearPackage={() => setSelectedPackage(null)}
        />
      </DetailLayout>
    </div>
  )
}
