import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CardStats from '@/components/CardStats/CardStats'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import DetailContactAside from '@/components/DetailContactAside/DetailContactAside'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import PasswordField from '@/components/PasswordField/PasswordField'
import SourceNote from '@/components/SourceNote/SourceNote'
import type { Classified } from '@/types'

const prefetch = vi.hoisted(() => ({ onHover: vi.fn(), onPress: vi.fn(), args: [] as unknown[][] }))
vi.mock('@/hooks/useClassifiedDetailPrefetch', () => ({
  useClassifiedDetailPrefetch: (...args: unknown[]) => {
    prefetch.args.push(args)
    return { onHover: prefetch.onHover, onPress: prefetch.onPress }
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  prefetch.args = []
})

describe('CardStats', () => {
  it('ستون‌های بدون مقدار را حذف و ستون انتهایی و کلاس‌ها را اعمال می‌کند', () => {
    const { container } = render(
      <CardStats
        className="extra"
        items={[
          { label: 'شهر', value: 'استکهلم', className: 'city' },
          { label: 'قیمت', value: '' },
          { label: 'منبع', value: null },
          { label: 'حقوق', value: undefined },
          { label: 'انتشار', value: '۱ مهر', end: true },
        ]}
      />,
    )
    const list = container.querySelector('dl')!
    expect(list).toHaveClass('card-stats', 'extra')
    expect(screen.queryByText('قیمت')).not.toBeInTheDocument()
    expect(screen.queryByText('منبع')).not.toBeInTheDocument()
    expect(screen.queryByText('حقوق')).not.toBeInTheDocument()
    expect(screen.getByText('شهر').closest('div')).toHaveClass('card-stats__item', 'city')
    expect(screen.getByText('شهر').closest('div')).not.toHaveClass('card-stats__item--end')
    expect(screen.getByText('انتشار').closest('div')).toHaveClass('card-stats__item--end')
    expect(screen.getByText('استکهلم').tagName).toBe('DD')
  })

  it('مقدار ۰ را حذف نمی‌کند ولی وقتی همه خالی‌اند چیزی رندر نمی‌کند', () => {
    const { container, rerender } = render(<CardStats items={[{ label: 'بازدید', value: 0 }]} />)
    expect(screen.getByText('بازدید')).toBeInTheDocument()
    expect(container.querySelector('dl')).not.toHaveClass('undefined')
    rerender(<CardStats items={[{ label: 'بازدید', value: '' }]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('DetailLayout', () => {
  it('بدون ستون کناری حالت تک‌ستونه می‌گیرد', () => {
    const { container } = render(<DetailLayout>متن اصلی</DetailLayout>)
    expect(container.firstElementChild).toHaveClass('detail-layout', 'detail-layout--single')
    expect(screen.getByText('متن اصلی')).toHaveClass('detail-layout__main')
    expect(container.querySelector('aside')).toBeNull()
  })

  it('با ستون کناری آن را با کلاس و lang/dir داده‌شده رندر می‌کند', () => {
    const { container } = render(
      <DetailLayout aside={<button>ذخیره</button>} asideClassName="side" asideAttrs={{ lang: 'sv', dir: 'ltr' }} className="page">
        متن
      </DetailLayout>,
    )
    expect(container.firstElementChild).toHaveClass('detail-layout', 'page')
    expect(container.firstElementChild).not.toHaveClass('detail-layout--single')
    const aside = container.querySelector('aside')!
    expect(aside).toHaveClass('detail-layout__aside', 'side')
    expect(aside).toHaveAttribute('lang', 'sv')
    expect(aside).toHaveAttribute('dir', 'ltr')
    expect(within(aside).getByRole('button', { name: 'ذخیره' })).toBeInTheDocument()
  })
})

describe('SourceNote', () => {
  it('با نشانی، لینک بیرونی امن با برچسب و نام منبع می‌سازد', () => {
    render(<SourceNote label="منبع" name="SVT" url="https://svt.se/a" className="x" textAttrs={{ lang: 'sv', dir: 'ltr' }} />)
    const link = screen.getByRole('link', { name: /منبع: SVT/ })
    expect(link).toHaveAttribute('href', 'https://svt.se/a')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow')
    expect(link).toHaveAttribute('lang', 'sv')
    expect(link).toHaveClass('x')
    expect(link).not.toHaveClass('source-note--static')
    expect(link.querySelector('svg')).toBeNull()
  })

  it('بدون نشانی فقط برچسب ایستا است و لینک نیست', () => {
    const { container } = render(<SourceNote label="Källa" name="TT" />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    const note = container.querySelector('span.source-note')!
    expect(note).toHaveClass('source-note--static')
    expect(note).toHaveTextContent('Källa: TT')
    expect(note.querySelector('svg')).toBeNull()
  })
})

describe('PasswordField', () => {
  const setup = (props: Partial<React.ComponentProps<typeof PasswordField>> = {}) => {
    const onChange = vi.fn()
    render(<PasswordField id="pw" label="رمز عبور" value="secret" onChange={onChange} {...props} />)
    return { onChange, input: screen.getByLabelText(/رمز عبور/) as HTMLInputElement }
  }

  it('رمز را پیش‌فرض پنهان و با دکمه آشکار و دوباره پنهان می‌کند', async () => {
    const user = userEvent.setup()
    const { input } = setup()
    expect(input).toHaveAttribute('type', 'password')
    expect(input).toHaveAttribute('dir', 'ltr')
    await user.click(screen.getByRole('button', { name: 'نمایش رمز' }))
    expect(input).toHaveAttribute('type', 'text')
    const hide = screen.getByRole('button', { name: 'پنهان کردن رمز' })
    expect(hide).toHaveAttribute('aria-pressed', 'true')
    await user.click(hide)
    expect(input).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'نمایش رمز' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('تغییر و blur را به والد می‌رساند و autoComplete و dir را اعمال می‌کند', async () => {
    const user = userEvent.setup()
    const onBlur = vi.fn()
    const { input, onChange } = setup({ onBlur, autoComplete: 'new-password', dir: 'rtl' })
    expect(input).toHaveAttribute('autocomplete', 'new-password')
    expect(input).toHaveAttribute('dir', 'rtl')
    await user.type(input, 'x')
    expect(onChange).toHaveBeenCalled()
    input.blur()
    await user.click(input)
    await user.tab()
    expect(onBlur).toHaveBeenCalled()
  })

  it('خطا را نشان می‌دهد و در حالت غیرفعال/اجباری ویژگی‌ها را می‌گذارد', () => {
    const { input } = setup({ error: 'رمز کوتاه است', required: true, disabled: true })
    expect(screen.getByText('رمز کوتاه است')).toBeInTheDocument()
    expect(input).toBeRequired()
    expect(input).toBeDisabled()
  })
})

describe('ClassifiedCard', () => {
  const base: Classified = {
    id: 1,
    slug: 'old-sofa',
    title: 'مبل دست دوم',
    category: 'market',
    city: 'Stockholm',
    price: '۲۰۰۰ کرون',
    summary: 'خلاصهٔ آگهی',
    description: 'متن کامل',
    publishedAt: '2026-10-01T08:00:00.000Z',
  }
  const renderCard = (item: Classified, highlight?: string, path = '/classifieds') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <ClassifiedCard item={item} highlight={highlight} />
      </MemoryRouter>,
    )

  it('تیتر لینک جزئیات، برچسب دسته، شهر فارسی، قیمت و خلاصه را نشان می‌دهد', () => {
    const { container } = renderCard(base)
    expect(screen.getByRole('link', { name: 'مبل دست دوم' })).toHaveAttribute('href', '/classifieds/old-sofa')
    expect(container.querySelector('.badge')).toHaveTextContent('خرید و فروش')
    expect(screen.getByText('شهر').nextElementSibling).toHaveTextContent('استکهلم')
    expect(screen.getByText('۲۰۰۰ کرون')).toBeInTheDocument()
    expect(screen.getByText('خلاصهٔ آگهی')).toBeInTheDocument()
    expect(screen.queryByText('متن کامل')).not.toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a.card-hit-area')).toHaveAttribute('aria-hidden', 'true')
  })

  it('بدون summary به description برمی‌گردد و عبارت جست‌وجو را هایلایت می‌کند', () => {
    const { container } = renderCard({ ...base, summary: undefined }, 'کامل')
    expect(container.querySelector('.classified-card__description')).toHaveTextContent('متن کامل')
    expect(container.querySelector('.classified-card__description mark')).toHaveTextContent('کامل')
  })

  it('شهر ناشناخته را همان‌طور و دستهٔ ناشناخته را بدون برچسب نشان می‌دهد و ستون قیمت/شهر خالی حذف می‌شود', () => {
    const { container } = renderCard({ ...base, category: 'nope', city: 'Atlantis', price: undefined })
    expect(container.querySelector('.badge')).toBeNull()
    expect(screen.getByText('شهر').nextElementSibling).toHaveTextContent('Atlantis')
    expect(screen.queryByText('قیمت')).not.toBeInTheDocument()
  })

  it('آگهی بدون شهر ستون شهر ندارد', () => {
    const { container } = renderCard({ ...base, city: undefined })
    expect(container.querySelector('.classified-card__city')).toBeNull()
    expect(screen.queryByText('شهر')).not.toBeInTheDocument()
  })

  it('تصویر با ابعاد داده‌شده یا پیش‌فرض ۴۰۰×۳۰۰ رندر می‌شود', () => {
    const { container, unmount } = renderCard({ ...base, image: { url: 'https://cdn.se/a.jpg', width: 800, height: 600 } })
    let img = container.querySelector('img')!
    expect(img).toHaveAttribute('width', '800')
    expect(img).toHaveAttribute('height', '600')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).toHaveAttribute('alt', 'مبل دست دوم')
    unmount()
    img = renderCard({ ...base, image: { url: 'https://cdn.se/a.jpg', width: null, height: null } }).container.querySelector('img')!
    expect(img).toHaveAttribute('width', '400')
    expect(img).toHaveAttribute('height', '300')
  })

  it('هاور/فوکوس و فشردن کارت پیش‌واکشی را با slug و مسیر فعلی راه می‌اندازد', async () => {
    const user = userEvent.setup()
    const { container } = renderCard(base, undefined, '/classifieds?page=2')
    expect(prefetch.args[0]).toEqual(['old-sofa', { currentPathname: '/classifieds' }])
    const card = container.querySelector('article')!
    await user.hover(card)
    expect(prefetch.onHover).toHaveBeenCalled()
    prefetch.onHover.mockClear()
    await user.tab()
    expect(prefetch.onHover).toHaveBeenCalled()
    expect(prefetch.onPress).not.toHaveBeenCalled()
    await user.pointer({ keys: '[MouseLeft>]', target: card })
    expect(prefetch.onPress).toHaveBeenCalled()
    prefetch.onPress.mockClear()
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.touchStart(card)
    expect(prefetch.onPress).toHaveBeenCalledTimes(1)
  })
})

describe('DetailContactAside', () => {
  it('اطلاعات تماس را بدون آیکون نمایش می‌دهد و دکمهٔ اصلی و گزارش را زیر آن می‌چیند', () => {
    const { container } = render(
      <DetailContactAside
        factsTitle="ارتباط با این کسب‌وکار"
        contactName="سارا"
        contactPhone="+46 70 123 45 67"
        contactEmail="info@example.se"
        primaryAction={{
          href: 'https://example.se',
          label: 'وب‌سایت کسب‌وکار',
          external: true,
        }}
        report={{ targetType: 'business', targetId: '10', targetTitle: 'کسب‌وکار نمونه' }}
      />,
    )

    const facts = container.querySelector('section.detail-facts')!
    const websiteBtn = screen.getByRole('link', { name: 'وب‌سایت کسب‌وکار' })
    const reportSection = container.querySelector('section.report-content')!

    // هر دو دکمه (وب‌سایت و گزارش) زیر بخش نمایش ایمیل/تماس هستند
    expect(facts.compareDocumentPosition(websiteBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(websiteBtn.compareDocumentPosition(reportSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // نه ایمیل/تلفن و نه دکمهٔ وب‌سایت آیکون ندارند
    expect(facts.querySelector('svg')).toBeNull()
    expect(websiteBtn.querySelector('svg')).toBeNull()
    expect(screen.getByRole('link', { name: 'info@example.se' })).toHaveAttribute(
      'href',
      'mailto:info%40example.se',
    )
    expect(screen.getByRole('link', { name: '+46 70 123 45 67' })).toHaveAttribute(
      'href',
      'tel:+46 70 123 45 67',
    )
  })
})
