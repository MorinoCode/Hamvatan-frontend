import type { PushPlatform, PushPreferenceItem, WebPushSubscriptionJson } from '@/services/pushService'

const STORAGE_KEY = 'hamvatan_push_v1'

export interface StoredPushState {
  subscriptionId: string
  manageSecret: string
  platform: PushPlatform
  deviceToken?: string
  preferences: PushPreferenceItem[]
}

interface CapacitorBridge {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

function getCapacitorBridge(): CapacitorBridge | null {
  if (typeof window === 'undefined') return null
  return (window as { Capacitor?: CapacitorBridge }).Capacitor ?? null
}

export function isNativeCapacitor(): boolean {
  return Boolean(getCapacitorBridge()?.isNativePlatform?.())
}

export function getDevicePlatform(): PushPlatform {
  const platform = getCapacitorBridge()?.getPlatform?.()
  if (platform === 'ios' || platform === 'android') return platform
  return 'web'
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

export function needsIosHomeScreenInstall(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  if (isNativeCapacitor()) return false
  const ua = navigator.userAgent || ''
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const isStandalone =
    Boolean((navigator as { standalone?: boolean }).standalone) ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  return isIos && !isStandalone
}

export function isSafeInternalPath(rawUrl: unknown): rawUrl is string {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (!/^\/(?!\/)[A-Za-z0-9_./?&=%#-]*$/.test(value)) return false
  const pathname = value.split(/[?#]/, 1)[0]
  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return false
  }
  if (decoded.startsWith('//') || decoded.includes('\\')) return false
  const segments = decoded.split('/')
  if (segments.some((segment) => segment === '..' || segment === '.')) return false
  return true
}

export function sanitizeInternalPushPath(rawUrl: unknown): string {
  return isSafeInternalPath(rawUrl) ? rawUrl.trim() : '/'
}

export function loadStoredPushState(): StoredPushState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredPushState
    if (!parsed?.subscriptionId || !parsed?.manageSecret) return null
    return parsed
  } catch {
    return null
  }
}

export function saveStoredPushState(state: StoredPushState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // فضای ذخیره خصوصی یا محدودیت مرورگر نباید کاربر را متوقف کند.
  }
}

export function clearStoredPushState(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // بدون خطا
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replaceAll('-', '+').replaceAll('_', '/')
  const raw = window.atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const output = new Uint8Array(buffer)
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i)
  }
  return output
}

async function registerWebPushSubscription(vapidPublicKey: string): Promise<WebPushSubscriptionJson> {
  if (!isWebPushSupported()) {
    throw new Error('مرورگر شما از پوش نوتیفیکیشن وب پشتیبانی نمی‌کند.')
  }
  const permission = await window.Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('اجازهٔ نمایش اعلان در مرورگر داده نشد.')
  }

  await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()
  const sub =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }))

  const json = sub.toJSON()
  const endpoint = json.endpoint ?? sub.endpoint
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!endpoint || !p256dh || !auth) {
    throw new Error('اطلاعات اشتراک مرورگر کامل دریافت نشد.')
  }
  return { endpoint, keys: { p256dh, auth } }
}

interface CapacitorPushModule {
  PushNotifications: {
    checkPermissions: () => Promise<{ receive: string }>
    requestPermissions: () => Promise<{ receive: string }>
    register: () => Promise<void>
    createChannel?: (channel: { id: string; name: string; importance?: number; description?: string }) => Promise<void>
    addListener: (
      event: string,
      cb: (payload: Record<string, unknown>) => void,
    ) => Promise<{ remove: () => Promise<void> }>
  }
}

async function loadCapacitorPush(): Promise<CapacitorPushModule['PushNotifications']> {
  const mod = (await import('@capacitor/push-notifications')) as unknown as CapacitorPushModule
  return mod.PushNotifications
}

async function ensureAndroidChannels(PushNotifications: CapacitorPushModule['PushNotifications']) {
  if (getDevicePlatform() !== 'android' || typeof PushNotifications.createChannel !== 'function') return
  const channels = [
    { id: 'hamvatan_news', name: 'اخبار سوئد', importance: 4, description: 'خبرهای فوری و تازه' },
    { id: 'hamvatan_jobs', name: 'آگهی‌های کاری', importance: 3, description: 'فرصت‌های شغلی جدید' },
    { id: 'hamvatan_classifieds', name: 'آگهی‌های متفرقه', importance: 3, description: 'آگهی‌های جدید ثبت‌شده' },
  ]
  for (const ch of channels) {
    await PushNotifications.createChannel(ch).catch(() => {})
  }
}

async function registerNativePushToken(): Promise<{ platform: 'ios' | 'android'; deviceToken: string }> {
  const PushNotifications = await loadCapacitorPush()
  const platform = getDevicePlatform() === 'ios' ? 'ios' : 'android'

  let perm = await PushNotifications.checkPermissions()
  if (perm.receive === 'prompt') {
    perm = await PushNotifications.requestPermissions()
  }
  if (perm.receive !== 'granted') {
    throw new Error('دسترسی اعلان در تنظیمات گوشی اجازه داده نشد.')
  }

  await ensureAndroidChannels(PushNotifications)

  return new Promise((resolve, reject) => {
    let settled = false
    const cleanups: Array<{ remove: () => Promise<void> }> = []
    const finish = () => {
      for (const h of cleanups) void h.remove().catch(() => {})
    }
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      finish()
      reject(new Error('دریافت توکن دستگاه زمان‌بر شد؛ دوباره تلاش کنید.'))
    }, 15_000)

    void (async () => {
      cleanups.push(
        await PushNotifications.addListener('registration', (tokenEvent) => {
          if (settled) return
          settled = true
          window.clearTimeout(timer)
          finish()
          resolve({ platform, deviceToken: String(tokenEvent.value ?? '') })
        }),
      )
      cleanups.push(
        await PushNotifications.addListener('registrationError', () => {
          if (settled) return
          settled = true
          window.clearTimeout(timer)
          finish()
          reject(new Error('ثبت توکن پوش در دستگاه ناموفق بود.'))
        }),
      )
      await PushNotifications.register()
    })().catch((err) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      finish()
      reject(err instanceof Error ? err : new Error('خطا در اتصال به سرویس اعلان گوشی'))
    })
  })
}

export async function requestDevicePushCredentials(vapidPublicKey: string | null): Promise<
  | { platform: 'web'; webSubscription: WebPushSubscriptionJson }
  | { platform: 'ios' | 'android'; deviceToken: string }
> {
  if (isNativeCapacitor()) {
    return registerNativePushToken()
  }
  if (!vapidPublicKey) {
    throw new Error('سرویس پوش مرورگر هنوز روی سرور پیکربندی نشده است.')
  }
  const webSubscription = await registerWebPushSubscription(vapidPublicKey)
  return { platform: 'web', webSubscription }
}

export interface ForegroundNotice {
  title: string
  body: string
  url: string
}

/**
 * اتصال لیسنرهای اپ موبایل Capacitor برای باز کردن مسیر خبر/آگهی هنگام لمس نوتیفیکیشن.
 */
export async function setupNativePushListeners(
  onNavigate: (path: string) => void,
  onForegroundNotice?: (notice: ForegroundNotice) => void,
): Promise<() => void> {
  if (!isNativeCapacitor()) return () => {}

  try {
    const PushNotifications = await loadCapacitorPush()
    const handles: Array<{ remove: () => Promise<void> }> = []

    handles.push(
      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const notification = action.notification as { data?: Record<string, unknown> } | undefined
        const path = sanitizeInternalPushPath(notification?.data?.url)
        onNavigate(path)
      }),
    )

    if (onForegroundNotice) {
      handles.push(
        await PushNotifications.addListener('pushNotificationReceived', (notification) => {
          const data = notification.data as Record<string, unknown> | undefined
          onForegroundNotice({
            title: typeof notification.title === 'string' ? notification.title : 'اعلان هم‌وطن',
            body: typeof notification.body === 'string' ? notification.body : '',
            url: sanitizeInternalPushPath(data?.url),
          })
        }),
      )
    }

    return () => {
      for (const h of handles) void h.remove().catch(() => {})
    }
  } catch {
    return () => {}
  }
}
