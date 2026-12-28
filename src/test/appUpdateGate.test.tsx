import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const capMocks = vi.hoisted(() => ({
  getInfo: vi.fn(),
  addListener: vi.fn(),
  isNativeCapacitor: vi.fn(() => false),
  getDevicePlatform: vi.fn(() => 'web'),
}))

vi.mock('@capacitor/app', () => ({
  App: {
    getInfo: capMocks.getInfo,
    addListener: capMocks.addListener,
  },
}))

vi.mock('@/lib/pushClient', async () => {
  const actual = await vi.importActual<typeof import('@/lib/pushClient')>('@/lib/pushClient')
  return {
    ...actual,
    isNativeCapacitor: capMocks.isNativeCapacitor,
    getDevicePlatform: capMocks.getDevicePlatform,
  }
})

import {
  extractDeepLinkPath,
  fetchAppConfig,
  getNativeAppHeaders,
  isSafeStoreUrl,
  readNativeAppInfo,
  setNativeAppIdentity,
} from '@/lib/appVersion'
import { apiClient, setAppGateHandler, setNativeHeadersProvider } from '@/services/apiClient'
import AppUpdateGate from '@/components/AppUpdateGate/AppUpdateGate'

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="loc">{loc.pathname}{loc.search}</div>
}

const listeners: Record<string, (payload: unknown) => void> = {}

beforeEach(() => {
  window.sessionStorage.clear()
  vi.clearAllMocks()
  setNativeAppIdentity(null, null)
  for (const k of Object.keys(listeners)) delete listeners[k]
  capMocks.isNativeCapacitor.mockReturnValue(true)
  capMocks.getDevicePlatform.mockReturnValue('ios')
  capMocks.getInfo.mockResolvedValue({ version: '1.0.0' })
  capMocks.addListener.mockImplementation(async (event: string, cb: (payload: unknown) => void) => {
    listeners[event] = cb
    return { remove: vi.fn() }
  })
})

afterEach(() => {
  setNativeHeadersProvider(null)
  setAppGateHandler(null)
  vi.restoreAllMocks()
})

describe('appVersion helpers', () => {
  it('فقط نشانی‌های HTTPS بدون credential را برای لینک فروشگاه مجاز می‌داند', () => {
    expect(isSafeStoreUrl(null)).toBe(false)
    expect(isSafeStoreUrl('https://apps.apple.com/app/id123')).toBe(true)
    expect(isSafeStoreUrl('http://apps.apple.com/app/id123')).toBe(false)
    expect(isSafeStoreUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeStoreUrl('https://user:pass@apps.apple.com/app/id123')).toBe(false)
    expect(isSafeStoreUrl('not a url')).toBe(false)
  })

  it('فقط لینک‌های مجاز hamvatan.se و طرح hamvatan:// را با hash به مسیر داخلی تبدیل می‌کند', () => {
    expect(extractDeepLinkPath('https://hamvatan.se/news/test-slug?ref=push')).toBe(
      '/news/test-slug?ref=push',
    )
    expect(extractDeepLinkPath('https://hamvatan.se/news/test-slug?ref=push#summary')).toBe(
      '/news/test-slug?ref=push#summary',
    )
    expect(extractDeepLinkPath('hamvatan://news/test-slug?ref=push#top')).toBe(
      '/news/test-slug?ref=push#top',
    )
    expect(extractDeepLinkPath('hamvatan://hamvatan.se/jobs/stockholm')).toBe('/jobs/stockholm')
    expect(extractDeepLinkPath('https://evil.example.com/news/test')).toBeNull()
    expect(extractDeepLinkPath('custom://hamvatan.se/news/test')).toBeNull()
    expect(extractDeepLinkPath('hamvatan://news/../../admin')).toBeNull()
    expect(extractDeepLinkPath('hamvatan://%2f%2fevil.example')).toBeNull()
    expect(extractDeepLinkPath('https://hamvatan.se/%2e%2e/admin')).toBeNull()
    expect(extractDeepLinkPath('not-a-url')).toBeNull()
  })

  it('هدرهای بومی را بر اساس هویت ثبت‌شده برمی‌گرداند', () => {
    expect(getNativeAppHeaders()).toEqual({})
    setNativeAppIdentity('ios', null)
    expect(getNativeAppHeaders()).toEqual({ 'X-App-Platform': 'ios' })
    setNativeAppIdentity('android', '1.4.2')
    expect(getNativeAppHeaders()).toEqual({
      'X-App-Platform': 'android',
      'X-App-Version': '1.4.2',
    })
  })

  it('readNativeAppInfo حالات وب، پلتفرم نامعتبر، نسخهٔ نامعتبر و خطای پلاگین را مدیریت می‌کند', async () => {
    capMocks.isNativeCapacitor.mockReturnValueOnce(false)
    expect(await readNativeAppInfo()).toBeNull()

    capMocks.getDevicePlatform.mockReturnValueOnce('web')
    expect(await readNativeAppInfo()).toBeNull()

    capMocks.getInfo.mockResolvedValueOnce({ version: 'dev-build' })
    expect(await readNativeAppInfo()).toEqual({ platform: 'ios', version: 'dev-build' })

    capMocks.getInfo.mockResolvedValueOnce({ version: '1.2' })
    expect(await readNativeAppInfo()).toEqual({ platform: 'ios', version: '1.2.0' })

    capMocks.getInfo.mockResolvedValueOnce({ version: '1.2.3-beta.1' })
    expect(await readNativeAppInfo()).toEqual({ platform: 'ios', version: '1.2.3' })

    capMocks.getDevicePlatform.mockReturnValueOnce('android')
    capMocks.getInfo.mockRejectedValueOnce(new Error('no plugin'))
    expect(await readNativeAppInfo()).toEqual({ platform: 'android', version: null })

    capMocks.getDevicePlatform.mockReturnValueOnce('ios')
    capMocks.getInfo.mockResolvedValueOnce({ version: '2.3.4' })
    expect(await readNativeAppInfo()).toEqual({ platform: 'ios', version: '2.3.4' })
  })

  it('fetchAppConfig پارامتر نسخه را فقط در صورت وجود می‌فرستد', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({} as never).mockResolvedValueOnce({} as never)
    await fetchAppConfig('ios', '1.2.3')
    expect(spy).toHaveBeenNthCalledWith(1, '/app-config', { params: { platform: 'ios', version: '1.2.3' } })
    await fetchAppConfig('android', null)
    expect(spy).toHaveBeenNthCalledWith(2, '/app-config', { params: { platform: 'android' } })
  })
})

describe('AppUpdateGate', () => {
  it('در حالت force صفحهٔ مسدودکننده با لینک فروشگاه نشان می‌دهد', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      platform: 'ios',
      clientVersion: '1.0.0',
      minSupportedVersion: '1.2.0',
      latestVersion: '1.5.0',
      updateStatus: 'force',
      storeUrl: 'https://apps.apple.com/app/hamvatan/id123',
      updateMessage: 'لطفاً آپدیت کنید.',
      maintenance: false,
      maintenanceMessage: null,
      updatedAt: null,
    })

    render(
      <MemoryRouter>
        <AppUpdateGate />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText('به‌روزرسانی اپلیکیشن لازم است')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'دریافت نسخهٔ جدید' })).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/hamvatan/id123',
    )
  })

  it('در حالت maintenance پیام نگهداری و دکمهٔ تلاش دوباره نشان می‌دهد و روی appStateChange/deep link واکنش می‌دهد', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        platform: 'ios',
        clientVersion: '1.0.0',
        minSupportedVersion: '1.0.0',
        latestVersion: '1.0.0',
        updateStatus: 'maintenance',
        storeUrl: null,
        updateMessage: null,
        maintenance: true,
        maintenanceMessage: null,
        updatedAt: null,
      })
      .mockResolvedValueOnce({
        platform: 'ios',
        clientVersion: '1.0.0',
        minSupportedVersion: '1.0.0',
        latestVersion: '1.0.0',
        updateStatus: 'ok',
        storeUrl: null,
        updateMessage: null,
        maintenance: false,
        maintenanceMessage: null,
        updatedAt: null,
      })

    render(
      <MemoryRouter>
        <LocationProbe />
        <AppUpdateGate />
      </MemoryRouter>,
    )

    expect(await screen.findByText('موقتاً در حال به‌روزرسانی')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(getSpy).toHaveBeenCalledTimes(2)

    await waitFor(() => expect(listeners.appStateChange).toBeDefined())
    act(() => {
      listeners.appStateChange({ isActive: false })
      listeners.appStateChange({ isActive: true })
    })
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(3))

    act(() => {
      listeners.appUrlOpen({ url: 'https://hamvatan.se/news/hello?x=1' })
    })
    expect(screen.getByTestId('loc')).toHaveTextContent('/news/hello?x=1')

    act(() => {
      listeners.appUrlOpen({ url: 'https://evil.example/steal' })
    })
    expect(screen.getByTestId('loc')).toHaveTextContent('/news/hello?x=1')
  })

  it('در حالت soft بنر قابل بستن نشان می‌دهد و خطای شبکه کاربر را قفل نمی‌کند', async () => {
    capMocks.getDevicePlatform.mockReturnValue('android')
    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        platform: 'android',
        clientVersion: '1.3.0',
        minSupportedVersion: '1.2.0',
        latestVersion: '1.5.0',
        updateStatus: 'soft',
        storeUrl: 'https://play.google.com/store/apps/details?id=se.hamvatan.app',
        updateMessage: 'امکانات جدید اضافه شده است.',
        maintenance: false,
        maintenanceMessage: null,
        updatedAt: null,
      })
      .mockRejectedValueOnce(new Error('offline'))

    const { unmount } = render(
      <MemoryRouter>
        <AppUpdateGate />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('status')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'بستن پیام آپدیت' }))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(window.sessionStorage.getItem('hamvatan_dismissed_update_v')).toBe('1.5.0')
    unmount()

    capMocks.isNativeCapacitor.mockReturnValue(false)
    const r2 = render(
      <MemoryRouter>
        <AppUpdateGate />
      </MemoryRouter>,
    )
    expect(r2.container).toBeEmptyDOMElement()
  })
})
