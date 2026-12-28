import { getDevicePlatform, isNativeCapacitor, isSafeInternalPath } from '@/lib/pushClient'
import { apiClient } from '@/services/apiClient'

export type NativePlatform = 'ios' | 'android'
export type AppUpdateStatus = 'ok' | 'soft' | 'force' | 'maintenance'

export interface AppConfigResponse {
  platform: NativePlatform
  clientVersion: string | null
  minSupportedVersion: string
  latestVersion: string
  updateStatus: AppUpdateStatus
  storeUrl: string | null
  updateMessage: string | null
  maintenance: boolean
  maintenanceMessage: string | null
  updatedAt: string | null
}

let cachedPlatform: NativePlatform | null = null
let cachedVersion: string | null = null

export function setNativeAppIdentity(platform: NativePlatform | null, version: string | null) {
  cachedPlatform = platform
  cachedVersion = version
}

export function getNativeAppHeaders(): Record<string, string> {
  if (!cachedPlatform) return {}
  return {
    'X-App-Platform': cachedPlatform,
    ...(cachedVersion ? { 'X-App-Version': cachedVersion } : {}),
  }
}

export function isSafeStoreUrl(rawUrl: string | null | undefined): rawUrl is string {
  if (!rawUrl) return false
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

/**
 * استخراج مسیر داخلی امن از لینک Deep Link (Universal Link / App Link / hamvatan://).
 */
export function extractDeepLinkPath(rawUrl: string): string | null {
  try {
    // رد کردن سگمنت‌های پیمایش مسیر پیش از نرمال‌سازی توسط URL parser
    const rawPathPart = String(rawUrl ?? '').split(/[?#]/, 1)[0]
    if (/(?:^|\/)(?:\.\.|%2e%2e|%2e\.|\.%2e)(?:\/|$)/i.test(rawPathPart)) return null
    const parsed = new URL(rawUrl)
    if (parsed.username || parsed.password) return null
    const allowedHosts = new Set(['hamvatan.se', 'www.hamvatan.se', 'localhost'])
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null
      const combined = `${parsed.pathname}${parsed.search}${parsed.hash}`
      return isSafeInternalPath(combined) ? combined : null
    }
    if (parsed.protocol === 'hamvatan:') {
      const host = parsed.hostname.toLowerCase()
      const rawPath =
        host && !allowedHosts.has(host)
          ? `/${parsed.hostname}${parsed.pathname}`
          : parsed.pathname || '/'
      const combined = `${rawPath}${parsed.search}${parsed.hash}`
      return isSafeInternalPath(combined) ? combined : null
    }
    return null
  } catch {
    return null
  }
}

export async function readNativeAppInfo(): Promise<{
  platform: NativePlatform
  version: string | null
} | null> {
  if (!isNativeCapacitor()) return null
  const platform = getDevicePlatform()
  if (platform !== 'ios' && platform !== 'android') return null

  let version: string | null = null
  try {
    const { App } = await import('@capacitor/app')
    const info = await App.getInfo()
    const raw = String(info.version ?? '').trim()
    const fullMatch = raw.match(/^(\d{1,5}\.\d{1,5}\.\d{1,5})(?:[-+].*)?$/)
    const shortMatch = !fullMatch ? raw.match(/^(\d{1,5}\.\d{1,5})$/) : null
    if (fullMatch) {
      version = fullMatch[1]
    } else if (shortMatch) {
      version = `${shortMatch[1]}.0`
    } else if (raw) {
      version = raw
    }
  } catch {
    // در محیط مرورگر یا شبیه‌ساز بدون پلاگین native، نسخه اختیاری است.
  }

  setNativeAppIdentity(platform, version)
  return { platform, version }
}

export async function fetchAppConfig(
  platform: NativePlatform,
  version: string | null,
): Promise<AppConfigResponse> {
  return apiClient.get<AppConfigResponse>('/app-config', {
    params: { platform, ...(version ? { version } : {}) },
  })
}
