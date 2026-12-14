import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { usePageHead } from '@/hooks/usePageHead'
import { resetPageHead } from '@/lib/pageHead'
import { DEFAULT_OG_IMAGE } from '@/lib/siteCopy'

// این تست دقیقاً درزِ SSR/کلاینت را می‌گیرد: `pageHeadTags` می‌تواند درست
// og:image بسازد ولی اگر هوک فیلد image را پاس ندهد، صفحهٔ خبر در ناوبری SPA
// بدون تصویر می‌ماند (همان چیزی که کارت اشتراک‌گذاری را خالی می‌کند).

function Probe({ image }: { image?: string }) {
  usePageHead({
    title: 'خبر با کاور',
    description: 'توضیح خبر',
    path: '/news/demo-work-permit-processing',
    image,
  })
  return null
}

function content(selector: string) {
  return document.querySelector(selector)?.getAttribute('content') ?? null
}

afterEach(() => {
  resetPageHead()
})

describe('usePageHead', () => {
  it('تصویر را به og:image/twitter:image می‌رساند و با حذف تصویر به پیش‌فرض برمی‌گردد', () => {
    const origin = window.location.origin
    const { rerender } = render(<Probe image="/api/media/news/a.png" />)

    expect(content('meta[property="og:image"]')).toBe(`${origin}/api/media/news/a.png`)
    expect(content('meta[name="twitter:image"]')).toBe(`${origin}/api/media/news/a.png`)
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image')

    rerender(<Probe />)

    // خبر بدون کاور کارت خالی ندارد: تصویر پیش‌فرض برند جایگزین می‌شود.
    expect(content('meta[property="og:image"]')).toBe(`${origin}${DEFAULT_OG_IMAGE}`)
    expect(content('meta[name="twitter:image"]')).toBe(`${origin}${DEFAULT_OG_IMAGE}`)
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image')
  })
})
