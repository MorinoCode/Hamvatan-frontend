import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import HighlightText from '@/components/HighlightText/HighlightText'

describe('برجسته‌سازی عبارت جست‌وجو', () => {
  it('واژهٔ کامل و پیشوندی را داخل متن mark می‌کند', () => {
    const { container } = render(<HighlightText text="راننده توزیع در استکهلم" query="رانند" />)
    const marks = Array.from(container.querySelectorAll('mark'))
    expect(marks.map((mark) => mark.textContent)).toEqual(['رانند'])
    expect(container.textContent).toBe('راننده توزیع در استکهلم')
  })

  it('بدون عبارت یا با عبارت یک‌نویسه، متن دست‌نخورده می‌ماند', () => {
    const plain = render(<HighlightText text="آگهی کاری" />)
    expect(plain.container.querySelector('mark')).not.toBeInTheDocument()

    const single = render(<HighlightText text="آگهی کاری" query="آ" />)
    expect(single.container.querySelector('mark')).not.toBeInTheDocument()
  })

  it('کاراکترهای رجکس را literal می‌گیرد و مثل سرور توکن می‌کند', () => {
    // نقطه جداکنندهٔ توکن است، نه wildcard رجکس؛ «100» برجسته می‌شود.
    const { container } = render(<HighlightText text="قیمت 100.000 kr" query="100.0" />)
    expect(container.querySelectorAll('mark')).toHaveLength(1)
    expect(container.querySelector('mark')?.textContent).toBe('100')
  })

  it('پرانتز و متن لاتین/فارسی مخلوط را بدون شکستن مارک می‌کند', () => {
    const { container } = render(
      <HighlightText text="برنامه‌نویس فرانت‌اند (React)" query="(React)" />,
    )
    expect(container.querySelectorAll('mark')).toHaveLength(1)
    expect(container.querySelector('mark')?.textContent).toBe('React')
    expect(container.textContent).toBe('برنامه‌نویس فرانت‌اند (React)')
  })
})
