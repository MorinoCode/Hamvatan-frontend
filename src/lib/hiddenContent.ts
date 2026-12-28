import { useSyncExternalStore } from 'react'

/**
 * فهرست محلی پنهان‌سازی/مسدودسازی آگهی‌ها یا آگهی‌دهندگان (الزام UGC اپل بند 1.2 و گوگل پلی).
 *
 * در مرورگر و اپ بومی روی `localStorage` ذخیره می‌شود و در SSR همیشه خالی است
 * تا hydration بدون اختلاف بماند. کاربر می‌تواند هر زمان از صفحهٔ حساب یا بنر
 * بالای فهرست، موارد پنهان‌شده را دوباره نمایش دهد.
 */

const STORAGE_KEY = 'hamvatan_hidden_ugc_v1'
const MAX_ENTRIES = 200

export type HiddenKind = 'job' | 'classified'

/**
 * آیا اپ داخل پوستهٔ بومی iOS یا Android (Capacitor) اجرا می‌شود؟
 * دکمهٔ پنهان‌سازی آگهی فقط برای الزام استورهای iOS/Android فعال است و در وب نمایش داده نمی‌شود.
 */
export function isNativeMobileApp(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (
    window as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }
  ).Capacitor
  if (!cap?.isNativePlatform?.()) return false
  const platform = cap.getPlatform?.()
  return platform === undefined || platform === 'ios' || platform === 'android'
}

export interface HiddenEntry {
  key: string
  kind: HiddenKind
  id: string
  label: string
  hiddenAt: string
}

const EMPTY_LIST: HiddenEntry[] = []
let cachedRaw: string | null = null
let cachedList: HiddenEntry[] = EMPTY_LIST
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) listener()
}

function readEntries(): HiddenEntry[] {
  if (typeof window === 'undefined') return EMPTY_LIST
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === cachedRaw) return cachedList
    cachedRaw = raw
    if (!raw) {
      cachedList = EMPTY_LIST
      return cachedList
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      cachedList = EMPTY_LIST
      return cachedList
    }
    cachedList = parsed.filter(
      (item): item is HiddenEntry =>
        Boolean(item) &&
        typeof item.key === 'string' &&
        (item.kind === 'job' || item.kind === 'classified') &&
        typeof item.id === 'string' &&
        typeof item.label === 'string',
    )
    return cachedList
  } catch {
    return EMPTY_LIST
  }
}

function writeEntries(next: HiddenEntry[]) {
  if (typeof window === 'undefined') return
  const trimmed = next.slice(0, MAX_ENTRIES)
  try {
    const raw = JSON.stringify(trimmed)
    window.localStorage.setItem(STORAGE_KEY, raw)
    cachedRaw = raw
    cachedList = trimmed
  } catch {
    cachedList = trimmed
  }
  emitChange()
}

export function hiddenEntryKey(kind: HiddenKind, id: string | number): string {
  return `${kind}:${String(id)}`
}

export function hideContentItem(kind: HiddenKind, id: string | number, label: string): void {
  const key = hiddenEntryKey(kind, id)
  const current = readEntries().filter((entry) => entry.key !== key)
  writeEntries([
    {
      key,
      kind,
      id: String(id),
      label: label.trim().slice(0, 120) || 'آگهی',
      hiddenAt: new Date().toISOString(),
    },
    ...current,
  ])
}

export function unhideContentItem(key: string): void {
  const current = readEntries()
  const next = current.filter((entry) => entry.key !== key)
  if (next.length !== current.length) writeEntries(next)
}

export function clearHiddenContent(): void {
  writeEntries([])
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback)
  if (typeof window !== 'undefined') {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) callback()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(callback)
      window.removeEventListener('storage', onStorage)
    }
  }
  return () => {
    listeners.delete(callback)
  }
}

export function useHiddenContent(): HiddenEntry[] {
  return useSyncExternalStore(subscribe, readEntries, () => EMPTY_LIST)
}

export function useIsContentHidden(kind: HiddenKind, id: string | number | undefined): boolean {
  const entries = useHiddenContent()
  if (id === undefined || id === null) return false
  const key = hiddenEntryKey(kind, id)
  return entries.some((entry) => entry.key === key)
}
