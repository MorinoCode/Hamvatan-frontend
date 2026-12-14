import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAdImpression } from '@/hooks/useAdImpression'
import AdRequestForm from '@/components/AdRequestForm/AdRequestForm'
import ChatPanel from '@/components/ChatWidget/ChatPanel'
import ChatWidget from '@/components/ChatWidget/ChatWidget'
import ReportContent from '@/components/ReportContent/ReportContent'
import Header from '@/components/Header/Header'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import { useUiStore } from '@/store/uiStore'
import { ApiError } from '@/services/apiClient'

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }))

const {
  trackAdImpressionMock,
  submitAdRequestMock,
  submitContentReportMock,
  subscribeSavedAlertMock,
  useChatMock,
} = vi.hoisted(() => ({
  trackAdImpressionMock: vi.fn(),
  submitAdRequestMock: vi.fn(),
  submitContentReportMock: vi.fn(),
  subscribeSavedAlertMock: vi.fn(),
  useChatMock: vi.fn(),
}))

vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: trackAdImpressionMock,
}))
vi.mock('@/services/adRequestsService', () => ({
  submitAdRequest: submitAdRequestMock,
  fetchAdRequestStatus: vi.fn(),
}))
vi.mock('@/services/reportsService', () => ({ submitContentReport: submitContentReportMock }))
vi.mock('@/services/alertsService', () => ({ subscribeSavedAlert: subscribeSavedAlertMock }))

// فرم هشدار ایمیل تا فعال شدن سرویس ایمیل در سایت نیست؛ این تست خودِ فرم را می‌سنجد.
vi.mock('@/config/features', () => ({ EMAIL_ALERTS_ENABLED: true }))
vi.mock('@/hooks/useChat', () => ({ useChat: useChatMock }))

class FakeObserver {
  static instances: FakeObserver[] = []
  callback: IntersectionObserverCallback
  disconnect = vi.fn()
  observe = vi.fn()
  unobserve = vi.fn()
  takeRecords = () => []
  root = null
  rootMargin = ''
  thresholds = [0, 0.5]
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    FakeObserver.instances.push(this)
  }
}

const originalObserver = globalThis.IntersectionObserver

afterEach(() => {
  globalThis.IntersectionObserver = originalObserver
  FakeObserver.instances = []
  vi.clearAllMocks()
})

describe('useAdImpression', () => {
  function makeEntry(isIntersecting: boolean, intersectionRatio = 1): IntersectionObserverEntry {
    const size = { width: 300, height: 100 }
    return {
      isIntersecting,
      intersectionRatio,
      boundingClientRect: size,
      intersectionRect: { width: 300, height: 100 * intersectionRatio },
      rootBounds: { width: 1000, height: 800 },
    } as unknown as IntersectionObserverEntry
  }

  beforeEach(() => {
    globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver
  })

  it('نمایش را یک بار و فقط با دیده‌شدن ثبت می‌کند', () => {
    const { result } = renderHook(() => useAdImpression('ad-1'))
    const element = document.createElement('div')
    act(() => result.current(element))
    const observer = FakeObserver.instances.at(-1)!
    expect(observer.observe).toHaveBeenCalledWith(element)

    act(() => observer.callback([makeEntry(false, 0)], observer as never))
    expect(trackAdImpressionMock).not.toHaveBeenCalled()

    act(() => observer.callback([makeEntry(true, 0.6)], observer as never))
    expect(trackAdImpressionMock).toHaveBeenCalledTimes(1)
    expect(trackAdImpressionMock).toHaveBeenCalledWith('ad-1')
    expect(observer.disconnect).toHaveBeenCalled()
  })

  it('بعد از ثبت، دوباره وصل نمی‌شود', () => {
    const { result } = renderHook(() => useAdImpression('ad-1'))
    const first = document.createElement('div')
    act(() => result.current(first))
    act(() => FakeObserver.instances.at(-1)!.callback([makeEntry(true, 0.6)], {} as never))
    act(() => result.current(document.createElement('div')))
    // The hook disconnects the previous observer before creating a new one,
    // so only one observer instance should exist at a time.
    expect(FakeObserver.instances).toHaveLength(1)
  })

  it('بدون شناسه یا بدون المان/API مشاهده‌گر کاری نمی‌کند', () => {
    const { result } = renderHook(() => useAdImpression(''))
    act(() => result.current(document.createElement('div')))
    expect(FakeObserver.instances).toHaveLength(0)

    const withoutApi = renderHook(() => useAdImpression('ad-2'))
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'IntersectionObserver')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).IntersectionObserver
    act(() => withoutApi.result.current(document.createElement('div')))
    expect(FakeObserver.instances).toHaveLength(0)
    if (descriptor) Object.defineProperty(globalThis, 'IntersectionObserver', descriptor)
  })

  it('وصل‌شدن قبلی قطع و در unmount هم قطع می‌شود', () => {
    const { result, unmount } = renderHook(() => useAdImpression('ad-3'))
    act(() => result.current(document.createElement('div')))
    const observer = FakeObserver.instances.at(-1)!
    act(() => result.current(null))
    expect(observer.disconnect).toHaveBeenCalled()
    act(() => result.current(document.createElement('div')))
    const second = FakeObserver.instances.at(-1)!
    unmount()
    expect(second.disconnect).toHaveBeenCalled()
  })
})

describe('AdRequestForm', () => {
  const receipt = { id: 7, statusToken: 'ad-tok', message: 'ثبت شد', duplicate: false }

  beforeEach(() => {
    submitAdRequestMock.mockResolvedValue(receipt)
  })

  function fill() {
    fireEvent.change(screen.getByLabelText(/^نام\*/), { target: { value: 'علی' } })
    fireEvent.change(screen.getByLabelText(/نام شرکت/), { target: { value: 'شرکت' } })
    fireEvent.change(screen.getByLabelText(/تلفن/), { target: { value: '0701234567' } })
  }

  it('فرم خالی را با خطا برمی‌گرداند', async () => {
    render(<AdRequestForm />)
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('نام را وارد کنید')).toBeInTheDocument()
    expect(submitAdRequestMock).not.toHaveBeenCalled()
  })

  it('ثبت موفق رسید، کد پیگیری و لینک را نشان می‌دهد', async () => {
    render(<MemoryRouter><AdRequestForm /></MemoryRouter>)
    fill()
    fireEvent.change(screen.getByLabelText(/ایمیل/), { target: { value: 'a@b.se' } })
    fireEvent.change(screen.getByLabelText(/پیام/), { target: { value: 'سلام' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('درخواست تبلیغ شما ثبت شد')).toBeInTheDocument()
    expect(screen.getByText('#7')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'پیگیری وضعیت درخواست' })).toHaveAttribute(
      'href',
      '/advertise/status/ad-tok',
    )
  })

  it('رسید تکراری هشدار دارد و «ثبت دیگر» فرم را پاک می‌کند', async () => {
    submitAdRequestMock.mockResolvedValue({ ...receipt, duplicate: true })
    render(<MemoryRouter><AdRequestForm /></MemoryRouter>)
    fill()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/شبیه درخواست قبلی/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست دیگر' }))
    expect(screen.getByLabelText(/^نام\*/)).toHaveValue('')
  })

  it('خطای ۴۲۹ و فیلدهای سرور و خطای ناشناخته را نشان می‌دهد', async () => {
    submitAdRequestMock.mockRejectedValueOnce(
      new ApiError('زیاد', { status: 429, fields: { contactName: 'نادرست', message: 'پیام بد' } }),
    )
    render(<AdRequestForm />)
    fill()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/تعداد درخواست‌های شما زیاد/)).toBeInTheDocument()
    expect(screen.getByText('نادرست')).toBeInTheDocument()
    expect(screen.getByText('پیام بد')).toBeInTheDocument()

    submitAdRequestMock.mockRejectedValueOnce(new Error('boom'))
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/ثبت درخواست ممکن نشد/)).toBeInTheDocument()
  })

  it('خطای ApiError بدون فیلد و بدون ۴۲۹ پیام خودش را نشان می‌دهد', async () => {
    submitAdRequestMock.mockRejectedValueOnce(new ApiError('خطای سرویس'))
    render(<AdRequestForm />)
    fill()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('خطای سرویس')).toBeInTheDocument()
  })

  it('حین ارسال دکمه غیرفعال است', async () => {
    submitAdRequestMock.mockReturnValue(new Promise((res) => setTimeout(() => res(receipt), 10)))
    render(<MemoryRouter><AdRequestForm /></MemoryRouter>)
    fill()
    fireEvent.submit(document.querySelector('form')!)
    expect(screen.getByRole('button', { name: 'در حال ارسال…' })).toBeDisabled()
    expect(await screen.findByText('درخواست تبلیغ شما ثبت شد')).toBeInTheDocument()
  })
})

describe('ChatPanel', () => {
  const baseChat = {
    messages: [
      { id: 'm1', role: 'assistant', text: 'سلام', links: [] },
      {
        id: 'm2',
        role: 'user',
        text: 'سؤال',
        links: [{ label: 'صفحهٔ کار', to: '/jobs' }],
      },
    ],
    language: 'fa',
    suggestions: [{ label: 'پیشنهاد', message: 'متن پیشنهاد' }],
    pending: false,
    failed: false,
    send: vi.fn(),
  }

  beforeEach(() => {
    useChatMock.mockReturnValue(baseChat)
  })

  function renderPanel(props: Partial<{ open: boolean; onClose: () => void }> = {}) {
    const onClose = props.onClose ?? vi.fn()
    render(
      <MemoryRouter>
        <ChatPanel open={props.open ?? true} onClose={onClose} />
      </MemoryRouter>,
    )
    return onClose
  }

  it('پیام‌ها، لینک‌ها و پیشنهادها را نشان می‌دهد', () => {
    renderPanel()
    expect(screen.getByText('سلام')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'صفحهٔ کار' })).toHaveAttribute('href', '/jobs')
    fireEvent.click(screen.getByRole('button', { name: 'پیشنهاد' }))
    expect(baseChat.send).toHaveBeenCalledWith('متن پیشنهاد')
  })

  it('ارسال فرم و Enter بدون Shift و IME', () => {
    renderPanel()
    const input = screen.getByLabelText(/پیام|بنویسید|سؤال/) as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: '  متن  ' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(baseChat.send).toHaveBeenCalledWith('  متن  ')

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(baseChat.send).toHaveBeenCalledTimes(1)

    fireEvent.change(input, { target: { value: 'خط' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(baseChat.send).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(baseChat.send).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(input, { key: 'a' })
    expect(baseChat.send).toHaveBeenCalledTimes(1)
  })

  it('ارسال خالی نادیده گرفته می‌شود و Enter مقدار textarea را می‌فرستد', () => {
    renderPanel()
    fireEvent.submit(document.querySelector('form')!)
    expect(baseChat.send).not.toHaveBeenCalled()

    const input = screen.getByLabelText(/پیام|بنویسید|سؤال/) as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: 'متن تازه' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(baseChat.send).toHaveBeenCalledWith('متن تازه')
    expect(input.value).toBe('')
  })

  it('Escape و دکمهٔ بستن پنل را می‌بندند', () => {
    const onClose = renderPanel()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /بستن/ }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('حالت در انتظار و خطا را نشان می‌دهد', () => {
    useChatMock.mockReturnValue({ ...baseChat, pending: true, failed: true })
    renderPanel()
    expect(screen.getByText(/در حال/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'پیشنهاد' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ارسال/ })).toBeDisabled()
  })
})

describe('ChatWidget', () => {
  beforeEach(() => {
    useChatMock.mockReturnValue({
      messages: [],
      language: 'fa',
      suggestions: [],
      pending: false,
      failed: false,
      send: vi.fn(),
    })
  })

  it('پنل را با کلیک باز می‌کند و با هاور/فوکوس از پیش بارگذاری می‌کند', async () => {
    render(
      <MemoryRouter>
        <ChatWidget />
      </MemoryRouter>,
    )
    const launcher = screen.getByRole('button', { name: 'گفتگو با دستیار هوش مصنوعی' })
    fireEvent.pointerEnter(launcher)
    fireEvent.focus(launcher)
    fireEvent.click(launcher)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'گفتگو با دستیار هوش مصنوعی' })).not.toBeInTheDocument()
  })
})

describe('ReportContent', () => {
  const receipt = { message: 'گزارش ثبت شد' }

  beforeEach(() => {
    submitContentReportMock.mockResolvedValue(receipt)
  })

  function open() {
    render(<ReportContent targetType="classified" targetId={12} targetTitle="آگهی تست" />)
    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
  }

  it('فرم را باز و در صورت نیاز اعتبارسنجی می‌کند', async () => {
    open()
    expect(screen.getByText(/اگر این آگهی/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('دلیل گزارش'), { target: { value: 'other' } })
    fireEvent.change(screen.getByLabelText(/ایمیل برای پیگیری/), { target: { value: 'bad' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/برای «سایر»/)).toBeInTheDocument()
    expect(screen.getByText('ایمیل معتبر نیست')).toBeInTheDocument()
    expect(submitContentReportMock).not.toHaveBeenCalled()
  })

  it('گزارش موفق پیام و بستن فرم را نشان می‌دهد', async () => {
    open()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('گزارش ثبت شد')).toBeInTheDocument()
    expect(submitContentReportMock).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'classified', targetId: '12', reason: 'scam' }),
    )
  })

  it('دکمهٔ بستن فرم را جمع می‌کند و مقادیر را پاک می‌کند', () => {
    open()
    fireEvent.change(screen.getByLabelText(/ایمیل برای پیگیری/), { target: { value: 'a@b.se' } })
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }))
    expect(screen.getByRole('button', { name: 'گزارش این محتوا' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
    expect(screen.getByLabelText(/ایمیل برای پیگیری/)).toHaveValue('')
  })

  it('خطای ApiError بدون فیلد پیام خودش را نشان می‌دهد', async () => {
    submitContentReportMock.mockRejectedValueOnce(new ApiError('گزارش تکراری است'))
    open()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('گزارش تکراری است')).toBeInTheDocument()
  })

  it('خطای ۴۲۹ و خطای عمومی را نشان می‌دهد', async () => {
    submitContentReportMock.mockRejectedValueOnce(
      new ApiError('زیاد', { status: 429, fields: {} }),
    )
    open()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/تعداد گزارش‌های شما زیاد/)).toBeInTheDocument()

    submitContentReportMock.mockRejectedValueOnce(new Error('boom'))
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/ثبت گزارش ممکن نشد/)).toBeInTheDocument()
  })
})

describe('Header', () => {
  afterEach(() => useUiStore.setState({ isMobileMenuOpen: false }))

  it('منو را باز/بسته می‌کند و با کلیک لینک موبایل می‌بندد', () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('navigation', { name: 'ناوبری موبایل' })).not.toBeInTheDocument()
    const burger = screen.getByRole('button', { name: 'باز و بسته کردن منو' })
    fireEvent.click(burger)
    expect(screen.getByRole('navigation', { name: 'ناوبری موبایل' })).toBeInTheDocument()
    expect(burger).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getAllByRole('link', { name: 'کاریابی' })[1]!)
    expect(screen.queryByRole('navigation', { name: 'ناوبری موبایل' })).not.toBeInTheDocument()
    fireEvent.click(burger)
    fireEvent.click(screen.getByRole('link', { name: /اخبار سوئد به فارسی/ }))
    expect(screen.queryByRole('navigation', { name: 'ناوبری موبایل' })).not.toBeInTheDocument()
  })
})

describe('SavedSearchAlert', () => {
  it('بدون فیلتر دکمه غیرفعال و راهنما متفاوت است', () => {
    render(<SavedSearchAlert kind="job" category="" query="" />)
    expect(screen.getByText(/اول یک دسته یا عبارت/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'فعال کردن هشدار' })).toBeDisabled()
  })

  it('با فیلتر هشدار را ثبت می‌کند', async () => {
    subscribeSavedAlertMock.mockResolvedValue(undefined)
    render(<SavedSearchAlert kind="classified" category="market" query="دوچرخه" />)
    expect(screen.getByText(/دستهٔ «/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('ایمیل شما'), { target: { value: 'a@b.se' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/هشدار ثبت شد/)).toBeInTheDocument()
    expect(subscribeSavedAlertMock).toHaveBeenCalledWith({
      email: 'a@b.se',
      kind: 'classified',
      categorySlug: 'market',
      q: 'دوچرخه',
    })
  })

  it('خطای سرور و خطای عمومی را نشان می‌دهد', async () => {
    subscribeSavedAlertMock.mockRejectedValueOnce(new ApiError('ایمیل مسدود است'))
    render(<SavedSearchAlert kind="job" category="it" query="" />)
    fireEvent.change(screen.getByLabelText('ایمیل شما'), { target: { value: 'a@b.se' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('ایمیل مسدود است')).toBeInTheDocument()

    subscribeSavedAlertMock.mockRejectedValueOnce(new ApiError(''))
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/ثبت هشدار انجام نشد/)).toBeInTheDocument()
  })
})
