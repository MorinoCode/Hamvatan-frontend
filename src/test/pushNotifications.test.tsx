import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from './a11y'
import { createQueryClient } from '@/lib/queryClient'
import PushSettingsModal from '@/components/PushSettingsModal/PushSettingsModal'
import {
  clearStoredPushState,
  loadStoredPushState,
  sanitizeInternalPushPath,
  setupNativePushListeners,
  urlBase64ToUint8Array,
} from '@/lib/pushClient'
import { useUiStore } from '@/store/uiStore'

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}))

vi.mock('@/services/apiClient', () => ({
  ApiError: class extends Error {},
  apiClient: mockApi,
}))

function renderModal() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <PushSettingsModal />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  clearStoredPushState()
  useUiStore.setState({ isMobileMenuOpen: false, pushModal: { open: false } })
  mockApi.get.mockResolvedValue({
    enabled: true,
    webEnabled: true,
    mobileEnabled: true,
    vapidPublicKey: 'BFakeVapidKey000000000000000000000000000000000000000000000000000000000000000000000000000',
  })
  mockApi.post.mockResolvedValue({
    subscriptionId: '77',
    manageSecret: 'secret-token-for-device-77',
    preferences: [{ channel: 'news', categorySlug: null, citySlug: null, q: null, isEnabled: true }],
  })
  mockApi.patch.mockResolvedValue({
    subscriptionId: '77',
    preferences: [
      { channel: 'news', categorySlug: null, citySlug: null, q: null, isEnabled: true },
      { channel: 'job', categorySlug: 'it', citySlug: null, q: 'React', isEnabled: true },
    ],
  })
})

describe('PushSettingsModal و منطق کلاینت پوش', () => {
  it('sanitizeInternalPushPath فقط مسیرهای نسبی امن سایت را مجاز می‌داند', () => {
    expect(sanitizeInternalPushPath('/news/demo-article')).toBe('/news/demo-article')
    expect(sanitizeInternalPushPath('/jobs/dev?city=stockholm')).toBe('/jobs/dev?city=stockholm')
    expect(sanitizeInternalPushPath('https://evil.test/phish')).toBe('/')
    expect(sanitizeInternalPushPath('//evil.test/phish')).toBe('/')
    expect(sanitizeInternalPushPath(null)).toBe('/')
  })

  it('urlBase64ToUint8Array کلید VAPID را به بایت تبدیل می‌کند', () => {
    const bytes = urlBase64ToUint8Array('AQAB')
    expect(Array.from(bytes)).toEqual([1, 0, 1])
  })

  it('اشتراک وب‌پوش را ثبت می‌کند، تنظیمات کاریابی اضافه می‌کند و دسترسی‌پذیری axe را پاس می‌کند', async () => {
    const origNotification = window.Notification
    const origSw = navigator.serviceWorker
    const origPushMgr = (window as { PushManager?: unknown }).PushManager

    Object.defineProperty(window, 'PushManager', { value: function PushManager() {}, configurable: true })
    Object.defineProperty(window, 'Notification', {
      value: { requestPermission: vi.fn().mockResolvedValue('granted') },
      configurable: true,
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        register: vi.fn().mockResolvedValue({}),
        ready: Promise.resolve({
          pushManager: {
            getSubscription: vi.fn().mockResolvedValue(null),
            subscribe: vi.fn().mockResolvedValue({
              endpoint: 'https://push.example.test/sub-1',
              toJSON: () => ({
                endpoint: 'https://push.example.test/sub-1',
                keys: { p256dh: 'p256dhKeySample12345', auth: 'authKeySample123' },
              }),
            }),
          },
        }),
      },
      configurable: true,
    })

    try {
      useUiStore.getState().openPushModal({ channel: 'job', category: 'it' })
      const { container } = renderModal()

      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      expect(await axe(container)).toHaveNoViolations()

      fireEvent.change(screen.getByLabelText('کلیدواژه (اختیاری)', { selector: '#push-job-q' }), {
        target: { value: 'React' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'فعال‌سازی اعلان' }))

      await waitFor(() => expect(mockApi.post).toHaveBeenCalledWith('/push/subscribe', expect.objectContaining({
        platform: 'web',
        webSubscription: {
          endpoint: 'https://push.example.test/sub-1',
          keys: { p256dh: 'p256dhKeySample12345', auth: 'authKeySample123' },
        },
      })))
      expect(await screen.findByText('اعلان‌ها برای این دستگاه فعال شدند.')).toBeInTheDocument()
      expect(loadStoredPushState()?.subscriptionId).toBe('77')

      // ذخیرهٔ تغییر تنظیمات دستگاه فعلی (PATCH)
      fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیمات' }))
      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledWith('/push/preferences', expect.objectContaining({
        subscriptionId: '77',
        manageSecret: 'secret-token-for-device-77',
      })))

      // لغو اشتراک
      mockApi.post.mockResolvedValueOnce({ deactivated: true })
      fireEvent.click(screen.getByRole('button', { name: 'لغو اشتراک' }))
      await waitFor(() => expect(loadStoredPushState()).toBeNull())
    } finally {
      Object.defineProperty(window, 'Notification', { value: origNotification, configurable: true })
      Object.defineProperty(navigator, 'serviceWorker', { value: origSw, configurable: true })
      Object.defineProperty(window, 'PushManager', { value: origPushMgr, configurable: true })
    }
  })

  it('در محیط غیربومی Capacitor هیچ لیسنر بومی بارگذاری نمی‌کند', async () => {
    const nav = vi.fn()
    const cleanup = await setupNativePushListeners(nav)
    expect(typeof cleanup).toBe('function')
    cleanup()
    expect(nav).not.toHaveBeenCalled()
  })
})
