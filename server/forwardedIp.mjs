/**
 * تعیین امن IP کلاینت برای فوروارد به بک‌اند از origin.mjs.
 *
 * - وقتی TRUST_PROXY غیرفعال است، هدر X-Forwarded-For هرگز پذیرفته نمی‌شود (حتی از لوپ‌بک)
 *   و فقط remoteAddress سوکت ارسال می‌شود.
 * - وقتی TRUST_PROXY=loopback است، تنها اتصالات لوپ‌بک مورد اعتمادند.
 * - وقتی TRUST_PROXY=true/1/yes/on یا فهرست IPهای صریح است، peer بررسی می‌شود.
 * - از هدر X-Forwarded-For، به‌جای چپ‌ترین مقدار (قابل جعل توسط کلاینت)، مقدار
 *   متناظر با تعداد هاپ‌های پروکسی مورد اعتماد از سمت راست (پیش‌فرض ۱) خوانده می‌شود.
 */

const DISABLED_VALUES = new Set(['', '0', 'false', 'no', 'off'])
const ENABLED_ALL_VALUES = new Set(['1', 'true', 'yes', 'on'])

export function isLoopbackAddress(address) {
  if (!address) return false
  const normalized = String(address).trim().toLowerCase()
  return (
    normalized === '::1' ||
    normalized === '127.0.0.1' ||
    normalized === '::ffff:127.0.0.1' ||
    normalized.startsWith('127.') ||
    normalized.startsWith('::ffff:127.')
  )
}

export function parseOriginTrustProxy(raw) {
  const value = String(raw ?? '').trim()
  const lower = value.toLowerCase()
  if (DISABLED_VALUES.has(lower)) return { mode: 'none', peers: new Set() }
  if (lower === 'loopback') return { mode: 'loopback', peers: new Set() }
  if (ENABLED_ALL_VALUES.has(lower)) return { mode: 'all', peers: new Set() }
  const peers = new Set(
    value
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  )
  return peers.size > 0 ? { mode: 'list', peers } : { mode: 'none', peers: new Set() }
}

export function parseTrustProxyHops(raw) {
  const parsed = Number.parseInt(String(raw ?? '1'), 10)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
}

export function isTrustedProxyPeer(peer, trustConfig) {
  if (!trustConfig || trustConfig.mode === 'none') return false
  if (trustConfig.mode === 'all') return true
  if (trustConfig.mode === 'loopback') return isLoopbackAddress(peer)
  if (trustConfig.mode === 'list') {
    const normalized = String(peer ?? '').trim().toLowerCase()
    const stripped = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized
    return trustConfig.peers.has(normalized) || trustConfig.peers.has(stripped)
  }
  return false
}

export function resolveForwardedClientIp({ peer, forwardedFor, trustConfig, hops = 1 }) {
  if (!isTrustedProxyPeer(peer, trustConfig)) {
    return peer || undefined
  }
  const raw = Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor
  if (typeof raw !== 'string' || !raw.trim()) {
    return peer || undefined
  }
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) {
    return peer || undefined
  }
  const safeHops = Number.isInteger(hops) && hops >= 1 ? hops : 1
  const index = Math.max(0, parts.length - safeHops)
  return parts[index] || peer || undefined
}
