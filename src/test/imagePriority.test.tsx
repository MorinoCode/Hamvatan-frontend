import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AdBanner from '@/components/AdBanner/AdBanner'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { AD_TYPE } from '@/constants/adPlacements'
import type { Ad } from '@/types'

// اولین تصویر بالای صفحه (بنر *-top) کاندید LCP است و باید eager + high برود؛
// تصویرهای پایین صفحه نباید این نشانه‌ها را بگیرند. این تست قفل می‌کند که
// prop اختیاری `priority` روی ResponsiveImage و AdBanner دقیقاً همین کار را
// بکند و مقدار صریح مصرف‌کننده را هم زیر پا نگذارد.

const IMAGE = '/api/media/ads/11111111-1111-4111-8111-111111111111.png'

const banner: Ad = {
  id: 'ad-1',
  type: AD_TYPE.BANNER,
  imageUrl: IMAGE,
  imageWidth: 970,
  imageHeight: 250,
  targetUrl: null,
  title: 'بنر آزمایشی',
}

function imgIn(container: HTMLElement): HTMLImageElement {
      const img = container.querySelector('img')
    expect(img).toBeInTheDocument()
    return img as HTMLImageElement
}

describe('راهنمای LCP تصویر', () => {
  it('priority تصویر را eager و با fetchpriority=high می‌فرستد', () => {
    const { container } = render(
      <ResponsiveImage src={IMAGE} sizes="100vw" width={970} height={250} priority />,
    )
    const img = imgIn(container)

    expect(img).toHaveAttribute('loading', 'eager')
    expect(img).toHaveAttribute('fetchpriority', 'high')
    // ابعاد و decoding دست‌نخورده می‌مانند (CLS صفر).
    expect(img).toHaveAttribute('width', '970')
    expect(img).toHaveAttribute('decoding', 'async')
  })

  it('بدون priority، تصویر تنبل و بدون اولویت می‌ماند', () => {
    const { container } = render(
      <ResponsiveImage src={IMAGE} sizes="100vw" width={970} height={250} />,
    )
    const img = imgIn(container)

    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).not.toHaveAttribute('fetchpriority')
  })

  it('مقدار صریح مصرف‌کننده بر priority مقدم است', () => {
    const { container } = render(
      <ResponsiveImage
        src={IMAGE}
        sizes="100vw"
        loading="lazy"
        fetchPriority="low"
        priority
      />,
    )
    const img = imgIn(container)

    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).toHaveAttribute('fetchpriority', 'low')
  })

  it('بنر تبلیغ priority را به تصویرش منتقل می‌کند', () => {
    const { container } = render(
      <AdBanner ad={banner} containerRef={() => {}} onClick={() => {}} priority />,
    )
    const img = imgIn(container)

    expect(img).toHaveAttribute('loading', 'eager')
    expect(img).toHaveAttribute('fetchpriority', 'high')
  })

  it('بنر بدون priority تنبل می‌ماند (جایگاه‌های میانی/پایین)', () => {
    const { container } = render(<AdBanner ad={banner} containerRef={() => {}} onClick={() => {}} />)
    const img = imgIn(container)

    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).not.toHaveAttribute('fetchpriority')
  })
})
