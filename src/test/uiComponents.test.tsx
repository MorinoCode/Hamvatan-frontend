import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useNews', () => ({ useNewsCategories: vi.fn(() => ({ data: [] })) }))
vi.mock('@/hooks/useNewsDetailPrefetch', () => ({
  useNewsDetailPrefetch: vi.fn(() => ({ onHover: vi.fn(), onPress: vi.fn() })),
}))

import EmptyState from '@/components/EmptyState/EmptyState'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import SectionHeading from '@/components/SectionHeading/SectionHeading'
import NewsCard from '@/components/NewsCard/NewsCard'
import ListSearch from '@/components/ListSearch/ListSearch'
import CityLandingHeader from '@/components/CityLandingHeader/CityLandingHeader'

describe('EmptyState', () => {
  it('عنوان و توضیح پیش‌فرض را نشان می‌دهد', () => {
    render(<EmptyState />)
    expect(screen.getByText('فعلاً چیزی اینجا نیست')).toBeInTheDocument()
    expect(screen.getByText('به‌زودی محتوای این بخش اضافه می‌شود.')).toBeInTheDocument()
  })

  it('مقادیر سفارشی را جایگزین می‌کند', () => {
    render(<EmptyState title="خالی" description="هیچ" />)
    expect(screen.getByText('خالی')).toBeInTheDocument()
    expect(screen.getByText('هیچ')).toBeInTheDocument()
  })
})

describe('FormAlert', () => {
  it('بدون فرزند چیزی رندر نمی‌کند', () => {
    const { container } = render(<FormAlert />)
    expect(container).toBeEmptyDOMElement()
  })

  it('خطا را با alert و بقیه را با status نشان می‌دهد', () => {
    const { rerender } = render(<FormAlert>خطا</FormAlert>)
    expect(screen.getByRole('alert')).toHaveClass('form-alert--error')
    rerender(<FormAlert tone="success">ذخیره شد</FormAlert>)
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    rerender(<FormAlert tone="info">اطلاع</FormAlert>)
    expect(screen.getByRole('status')).toHaveClass('form-alert--info')
  })
})

describe('FormField', () => {
  it('برچسب، ستاره، راهنما و adornment را رندر می‌کند', () => {
    render(
      <FormField
        id="f"
        label="ایمیل"
        value="a"
        onChange={() => {}}
        onBlur={() => {}}
        name="email"
        hint="راهنما"
        required
        inputMode="email"
        maxLength={20}
        placeholder="you@example.com"
        dir="ltr"
        autoComplete="email"
        adornment={<span>نمایش</span>}
      />,
    )
    const input = screen.getByLabelText('ایمیل*')
    expect(input).toHaveAttribute('name', 'email')
    expect(input).toHaveAttribute('placeholder', 'you@example.com')
    expect(input).toHaveAttribute('inputmode', 'email')
    expect(input).toHaveAttribute('maxlength', '20')
    expect(input).toHaveAttribute('autocomplete', 'email')
    expect(input).toHaveAttribute('aria-describedby', 'f-hint')
    expect(screen.getByText('نمایش')).toBeInTheDocument()
    expect(document.querySelector('.form-field__control--with-adornment')).not.toBeNull()
  })

  it('خطا جای راهنما را می‌گیرد و فیلد نامعتبر می‌شود', () => {
    render(
      <FormField
        id="f2"
        label="نام"
        value=""
        onChange={() => {}}
        error="الزامی"
        hint="راهنما"
        disabled
      />,
    )
    const input = screen.getByLabelText('نام')
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', 'f2-error')
    expect(screen.queryByText('راهنما')).not.toBeInTheDocument()
    expect(document.querySelector('.form-field--invalid')).not.toBeNull()
  })

  it('بدون name از id و بدون adornment کلاس ساده می‌دهد', () => {
    render(<FormField id="f3" label="x" value="" onChange={() => {}} />)
    expect(screen.getByLabelText('x')).toHaveAttribute('name', 'f3')
    expect(document.querySelector('.form-field__control--with-adornment')).toBeNull()
    expect(document.querySelector('.form-field__hint')).toBeNull()
  })
})

describe('SectionHeading', () => {
  it('توضیح و لینک را فقط وقتی داده شوند نشان می‌دهد', () => {
    const { rerender } = render(<SectionHeading title="عنوان" />)
    expect(screen.getByRole('heading', { name: 'عنوان' })).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    rerender(
      <MemoryRouter>
        <SectionHeading title="عنوان" description="توضیح" linkTo="/news" linkLabel="بیشتر" />
      </MemoryRouter>,
    )
    expect(screen.getByText('توضیح')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بیشتر' })).toHaveAttribute('href', '/news')
  })

  it('بدون برچسب لینک، لینک نمی‌سازد', () => {
    render(
      <MemoryRouter>
        <SectionHeading title="t" linkTo="/x" />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('NewsCard', () => {
  const item = {
    slug: 'n1',
    title: 'خبر تازه',
    excerpt: 'خلاصه خبر',
    category: 'iran',
    publishedAt: '2026-01-02',
    readingTime: 3,
    source: 'منبع',
    image: 'https://img/x.jpg',
    imageAlt: 'تصویر خبر',
  }

  it('همهٔ بخش‌های کارت را رندر می‌کند', () => {
    const { container } = render(
      <MemoryRouter>
        <NewsCard item={item as never} highlight="خبر" />
      </MemoryRouter>,
    )
    expect(screen.getByAltText('تصویر خبر')).toBeInTheDocument()
    // ردیف آمار پایین کارت: منبع، تاریخ انتشار و زمان مطالعه
    expect(screen.getByText('3 دقیقه مطالعه')).toBeInTheDocument()
    expect(screen.getByText('مطالعه')).toBeInTheDocument()
    expect(container.querySelector('.news-card__stat--source dd')).toHaveTextContent('منبع')
    expect(container.querySelector('.news-card__stat--reading')).not.toBeNull()
    expect(container.querySelector('.news-card--default')).not.toBeNull()
  })

  it('کارت ویژه کاور را پس‌زمینه می‌کند و alt تزئینی می‌گذارد', () => {
    const { container } = render(
      <MemoryRouter>
        <NewsCard item={item as never} variant="featured" />
      </MemoryRouter>,
    )
    expect(container.querySelector('.news-card--featured')).not.toBeNull()
    expect(container.querySelector('.news-card__cover img')).toHaveAttribute('alt', '')
    expect(screen.queryByAltText('تصویر خبر')).not.toBeInTheDocument()
  })

  it('بدون تصویر/خواندن/منبع بخش‌های اختیاری را حذف می‌کند', () => {
    const { container } = render(
      <MemoryRouter>
        <NewsCard item={{ ...item, image: null, readingTime: null, source: null, category: '' } as never} />
      </MemoryRouter>,
    )
    expect(container.querySelector('.news-card__media')).toBeNull()
    expect(container.querySelector('.news-card__stat--reading')).toBeNull()
    expect(container.querySelector('.news-card__stat--source')).toBeNull()
    expect(container.querySelector('.news-card__meta .badge')).toBeNull()
  })
})

describe('ListSearch', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('تایپ را با تأخیر و فقط از دو نویسه به بعد می‌فرستد', () => {
    const onSearch = vi.fn()
    render(<ListSearch value="" onSearch={onSearch} placeholder="جست‌وجو" />)
    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value: 'a' } })
    act(() => vi.advanceTimersByTime(500))
    expect(onSearch).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: 'ab' } })
    act(() => vi.advanceTimersByTime(400))
    expect(onSearch).toHaveBeenCalledWith('ab')
  })

  it('مقدار URL را هم‌گام می‌کند', () => {
    const { rerender } = render(<ListSearch value="old" onSearch={() => {}} placeholder="p" />)
    expect(screen.getByRole('searchbox')).toHaveValue('old')
    rerender(<ListSearch value="new" onSearch={() => {}} placeholder="p" />)
    expect(screen.getByRole('searchbox')).toHaveValue('new')
  })

  it('ارسال فرم یک‌نویسه‌ای را رد و بقیه را می‌فرستد', () => {
    const onSearch = vi.fn()
    render(<ListSearch value="" onSearch={onSearch} placeholder="p" />)
    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value: 'a' } })
    fireEvent.submit(screen.getByRole('search'))
    expect(onSearch).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: ' ab ' } })
    fireEvent.submit(screen.getByRole('search'))
    expect(onSearch).toHaveBeenCalledWith('ab')
  })

  it('وقتی عبارت با URL یکی است تایمر نمی‌سازد', () => {
    const onSearch = vi.fn()
    render(<ListSearch value="same" onSearch={onSearch} placeholder="p" />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'same' } })
    act(() => vi.advanceTimersByTime(500))
    expect(onSearch).not.toHaveBeenCalled()
  })
})

describe('CityLandingHeader', () => {
  it('برای کار عنوان، مقدمه و لینک‌ها را می‌سازد', () => {
    render(
      <MemoryRouter>
        <CityLandingHeader kind="jobs" citySlug="stockholm" categorySlug="it" total={5} sample="شرکت" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('کاریابی و استخدام')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('استکهلم')
    expect(screen.getByText(/۵ آگهی فعال/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'همهٔ آگهی‌های کاری' })).toBeInTheDocument()
  })

  it('برای کسب‌وکار مسیر و متن متفاوت می‌سازد', () => {
    render(
      <MemoryRouter>
        <CityLandingHeader kind="businesses" citySlug="okand" categorySlug="cafe" total={0} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('کسب‌وکارهای')
    expect(screen.getByText(/هنوز کسب‌وکاری/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /همهٔ cafe/ })).toBeInTheDocument()
  })
})

describe('ErrorBoundary', () => {
  it('فرزند سالم را رندر می‌کند', () => {
    render(
      <ErrorBoundary>
        <span>سالم</span>
      </ErrorBoundary>,
    )
    expect(screen.getByText('سالم')).toBeInTheDocument()
  })

  it('خطای رندر را می‌گیرد و دکمهٔ بارگذاری مجدد می‌دهد', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const original = window.location
    let hrefValue = 'http://localhost/'
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        get href() {
          return hrefValue
        },
        set href(v: string) {
          hrefValue = v
        },
      },
    })
    function Boom(): never {
      throw new Error('boom')
    }
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('مشکلی پیش آمد')
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری بخش' }))
    expect(hrefValue).toContain('_cb=')
    Object.defineProperty(window, 'location', { configurable: true, value: original })
    spy.mockRestore()
  })
})
