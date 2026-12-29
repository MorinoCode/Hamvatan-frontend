import { isNativeMobileApp } from '@/lib/hiddenContent'

// بارگذاری تنبل SDKهای رسمی Google Identity Services و Sign in with Apple JS.
// هیچ اسکریپتی تا لحظهٔ نیاز دانلود نمی‌شود تا باندل اولیه و LCP صفحه سبک بماند.
// در اپلیکیشن بومی (Capacitor iOS/Android) به‌جای popup وب (که توسط Google/Apple
// در WebView مسدود یا رد می‌شود)، از SDK بومی `@capgo/capacitor-social-login` استفاده می‌شود.

const ENABLE_NATIVE_SOCIAL_LOGIN =
  import.meta.env.MODE === 'app' || import.meta.env.MODE === 'test'

const GOOGLE_GIS_URL = 'https://accounts.google.com/gsi/client'
const APPLE_JS_URL = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'

const scriptPromises = new Map<string, Promise<void>>()

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string
    callback: (response: { credential?: string }) => void
    nonce?: string
    ux_mode?: 'popup' | 'redirect'
    cancel_on_tap_outside?: boolean
  }) => void
  prompt: (momentListener?: (notification: {
    isNotDisplayed?: () => boolean
    isSkippedMoment?: () => boolean
    isDismissedMoment?: () => boolean
  }) => void) => void
  renderButton?: (
    parent: HTMLElement,
    options: Record<string, unknown>,
  ) => void
}

interface AppleIdAuth {
  init: (config: {
    clientId: string
    scope: string
    redirectURI: string
    state: string
    nonce: string
    usePopup: boolean
  }) => void
  signIn: () => Promise<{
    authorization?: { id_token?: string; code?: string; state?: string }
    user?: { name?: { firstName?: string; lastName?: string }; email?: string }
  }>
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } }
    AppleID?: { auth?: AppleIdAuth }
  }
}

export function loadExternalScript(src: string): Promise<void> {
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('محیط مرورگر در دسترس نیست'))
  }
  const existing = scriptPromises.get(src)
  if (existing) return existing

  const promise = new Promise<void>((resolve, reject) => {
    const found = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
    if (found?.dataset.loaded === 'true') {
      resolve()
      return
    }
    const script = found ?? document.createElement('script')
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => {
      script.dataset.loaded = 'true'
      resolve()
    }
    script.onerror = () => {
      scriptPromises.delete(src)
      reject(new Error('بارگذاری سرویس ورود ممکن نشد؛ اتصال اینترنت را بررسی کنید.'))
    }
    if (!found) document.head.appendChild(script)
  })

  scriptPromises.set(src, promise)
  return promise
}

export function generateNonce(bytes = 24): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * اجرای جریان Sign In with Google:
 * - در اپ بومی (Capacitor): SDK بومی گوگل از طریق `@capgo/capacitor-social-login`
 * - در وب: Google Identity Services (GIS)
 */
export async function requestGoogleIdToken(clientId: string): Promise<{ idToken: string; nonce: string }> {
  const rawNonce = generateNonce()
  const hashedNonce = await sha256Hex(rawNonce)

  if (ENABLE_NATIVE_SOCIAL_LOGIN && isNativeMobileApp()) {
    const { SocialLogin } = await import('@capgo/capacitor-social-login')
    await SocialLogin.initialize({ google: { webClientId: clientId } })
    const res = await SocialLogin.login({
      provider: 'google',
      options: { scopes: ['email', 'profile'], nonce: hashedNonce },
    })
    const idToken = (res?.result as { idToken?: string | null } | undefined)?.idToken
    if (!idToken) {
      throw new Error('تأیید ورود با گوگل تکمیل نشد.')
    }
    return { idToken, nonce: rawNonce }
  }

  await loadExternalScript(GOOGLE_GIS_URL)
  const gis = window.google?.accounts?.id
  if (!gis) {
    throw new Error('سرویس ورود گوگل بارگذاری نشد؛ لطفاً دوباره تلاش کنید.')
  }

  return new Promise((resolve, reject) => {
    let settled = false
    const done = (fn: () => void) => {
      if (settled) return
      settled = true
      fn()
    }

    gis.initialize({
      client_id: clientId,
      nonce: hashedNonce,
      ux_mode: 'popup',
      cancel_on_tap_outside: true,
      callback: (response) => {
        if (response?.credential) {
          done(() => resolve({ idToken: response.credential!, nonce: rawNonce }))
        } else {
          done(() => reject(new Error('تأیید ورود با گوگل تکمیل نشد.')))
        }
      },
    })

    gis.prompt((notification) => {
      if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
        // در برخی مرورگرها One Tap محدود است؛ دکمهٔ استاندارد GIS را در ظرف موقت اجرا می‌کنیم.
        if (gis.renderButton) {
          const host = document.createElement('div')
          host.style.position = 'fixed'
          host.style.opacity = '0'
          host.style.pointerEvents = 'none'
          document.body.appendChild(host)
          gis.renderButton(host, { type: 'standard', theme: 'outline', size: 'large' })
          const btn = host.querySelector<HTMLElement>('[role="button"], button')
          if (btn) {
            btn.click()
            setTimeout(() => host.remove(), 1000)
            return
          }
          host.remove()
        }
        done(() =>
          reject(
            new Error(
              'پنجرهٔ ورود گوگل توسط مرورگر مسدود شد؛ لطفاً popup را مجاز کنید یا با ایمیل وارد شوید.',
            ),
          ),
        )
      }
    })
  })
}

/**
 * اجرای جریان Sign in with Apple:
 * - در اپ بومی (Capacitor): ASAuthorizationController بومی از طریق `@capgo/capacitor-social-login`
 * - در وب: Apple JS popup + SHA-256 nonce
 */
export async function requestAppleIdToken(
  clientId: string,
  redirectUri: string,
): Promise<{
  idToken: string
  nonce: string
  user?: { firstName?: string; lastName?: string }
}> {
  const rawNonce = generateNonce()
  const hashedNonce = await sha256Hex(rawNonce)

  if (ENABLE_NATIVE_SOCIAL_LOGIN && isNativeMobileApp()) {
    const { SocialLogin } = await import('@capgo/capacitor-social-login')
    await SocialLogin.initialize({
      apple: {
        clientId,
        redirectUrl: redirectUri || 'https://hamvatan.se/login',
      },
    })
    const res = await SocialLogin.login({
      provider: 'apple',
      options: { scopes: ['email', 'name'], nonce: hashedNonce },
    })
    const payload = res?.result as
      | {
          idToken?: string | null
          profile?: { givenName?: string | null; familyName?: string | null }
        }
      | undefined
    const idToken = payload?.idToken
    if (!idToken) {
      throw new Error('نشانهٔ ورود اپل دریافت نشد؛ لطفاً دوباره تلاش کنید.')
    }
    const firstName = payload?.profile?.givenName?.trim()
    const lastName = payload?.profile?.familyName?.trim()
    return {
      idToken,
      nonce: rawNonce,
      ...(firstName || lastName ? { user: { firstName, lastName } } : {}),
    }
  }

  await loadExternalScript(APPLE_JS_URL)
  const appleAuth = window.AppleID?.auth
  if (!appleAuth) {
    throw new Error('سرویس ورود اپل بارگذاری نشد؛ لطفاً دوباره تلاش کنید.')
  }

  const state = generateNonce(16)

  appleAuth.init({
    clientId,
    scope: 'name email',
    redirectURI: redirectUri || `${window.location.origin}/login`,
    state,
    nonce: hashedNonce,
    usePopup: true,
  })

  try {
    const response = await appleAuth.signIn()
    const idToken = response?.authorization?.id_token
    if (!idToken) {
      throw new Error('نشانهٔ ورود اپل دریافت نشد؛ لطفاً دوباره تلاش کنید.')
    }
    if (response?.authorization?.state && response.authorization.state !== state) {
      throw new Error('وضعیت امنیتی ورود اپل معتبر نیست؛ دوباره تلاش کنید.')
    }
    const firstName = response?.user?.name?.firstName?.trim()
    const lastName = response?.user?.name?.lastName?.trim()
    return {
      idToken,
      nonce: rawNonce,
      ...(firstName || lastName ? { user: { firstName, lastName } } : {}),
    }
  } catch (err) {
    const code = (err as { error?: string })?.error
    if (code === 'popup_closed_by_user' || code === 'user_cancelled_authorize') {
      throw new Error('ورود با اپل لغو شد.')
    }
    throw err instanceof Error ? err : new Error('ورود با اپل انجام نشد؛ دوباره تلاش کنید.')
  }
}
