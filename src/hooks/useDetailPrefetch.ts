import { useRef } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { preloadRoute } from '@/config/pages'
import {
  canPrefetchOnHover,
  canPrefetchOnPress,
  pathnameMatches,
  shouldPrefetch,
  staleTimeOf,
} from '@/lib/prefetchGuards'

export interface DetailPrefetchOptions {
  /** همان کلیدی که صفحهٔ جزئیات با آن داده را می‌خواند (`*Keys.item`). */
  queryKey: QueryKey
  /** همان تابع fetch سرویس همان بخش؛ پیش‌واکشی فقط آن را زودتر می‌فرستد. */
  queryFn: (context: { signal: AbortSignal }) => Promise<unknown>
  /** مسیر(های) همین صفحهٔ جزئیات؛ خبر نسخهٔ فارسی و سوئدی دارد. */
  paths: string[]
  /** مسیر فعلی؛ کارتی که همین صفحه را نشان می‌دهد پیش‌واکشی لازم ندارد. */
  currentPathname?: string
  /** خاموش‌کردن از سمت والد (مثلاً وقتی پیش‌واکشی با قصد نمی‌خواهیم). */
  enabled?: boolean
}

/** دو ژست «قصد»، با گاردهای متفاوت (شرح در `lib/prefetchGuards.ts`). */
export interface DetailPrefetchHandlers {
  /** `onPointerEnter`/`onFocus`؛ فقط دستگاه اشاره‌گر-دقیق. */
  onHover: () => void
  /** `onPointerDown`/`onTouchStart`؛ همهٔ دستگاه‌ها (لمس = کلیک حتمی). */
  onPress: () => void
}

/**
 * پیش‌واکشی صفحهٔ جزئیات یک آیتم با «قصد» کاربر: هاور/فوکوس روی کارت، و روی
 * دستگاه‌های لمسی/بی‌هاور فشردن کارت (`pointerdown`/`touchstart`).
 *
 * همان ایدهٔ `useNextPagePrefetch` برای فهرست‌ها است، ولی اینجا هر کارت یک
 * آیتم است: کلید `*Keys.item(slug)`، تابع fetch همان سرویس و `staleTime` همان
 * تنظیم کلاینت استفاده می‌شوند — دقیقاً همان چیزی که `use*Item` صفحهٔ جزئیات
 * می‌خواند؛ پس کلید/درخواست موازی ساخته نمی‌شود و کلیک بعدی از کش می‌خواند.
 *
 * - گاردها همه در `lib/prefetchGuards.ts` هستند: `saveData`، `effectiveType`
 *   `slow-2g`/`2g` و `prefers-reduced-data` برای هر دو ژست، و شرط اشاره‌گر
 *   دقیق (`pointer: coarse`/`hover: none`/نبودِ `pointer: fine`) فقط برای هاور.
 *   به‌علاوهٔ `enabled` و «همین مسیر الان باز است».
 * - چانک کد صفحه هم با `preloadRoute` در همان ژست گرم می‌شود (یک‌بار برای هر
 *   کارت) تا کلیک منتظر Suspense/PageLoader نماند.
 * - هر کلید حداکثر یک بار در هر پنجرهٔ `staleTime` تلاش می‌شود؛ هاور دوباره یا
 *   فوکوس بعد از هاور درخواست تازه نمی‌فرستد.
 * - خطا بلعیده می‌شود: پیش‌واکشی یک بهینه‌سازی است، نه درخواست کاربر.
 * - هندلر به‌صورت prop روی خود کارت می‌نشیند؛ با unmount کارت برداشته می‌شود
 *   و نشتی/تایمری باقی نمی‌ماند.
 */
export function useDetailPrefetch({
  queryKey,
  queryFn,
  paths,
  currentPathname,
  enabled = true,
}: DetailPrefetchOptions): DetailPrefetchHandlers {
  const queryClient = useQueryClient()
  // چانک/تلاش قبلی این کارت: کلید پنجرهٔ staleTime، نه ثبت ابدی.
  const attemptedRef = useRef<{ hash: string; at: number } | null>(null)
  const chunkRef = useRef<string | null>(null)

  const keyHash = JSON.stringify(queryKey)
  const chunkPath = paths[0] ?? ''

  const run = (gesture: 'hover' | 'press') => {
    if (!enabled || !chunkPath) return
    if (paths.some((path) => pathnameMatches(currentPathname, path))) return
    if (gesture === 'hover' ? !canPrefetchOnHover() : !canPrefetchOnPress()) return

    // چانک کد، مستقل از تازگی داده: حتی اگر داده گرم باشد، دانلود JS باید انجام
    // شده باشد. `lazyPage` هم promise را memoize می‌کند؛ شکستش بی‌صداست.
    if (chunkRef.current !== chunkPath) {
      chunkRef.current = chunkPath
      void preloadRoute(chunkPath).catch(() => {})
    }

    const staleTime = staleTimeOf(queryClient)
    const attempted = attemptedRef.current
    if (attempted && attempted.hash === keyHash && Date.now() - attempted.at < staleTime) return
    if (!shouldPrefetch(queryClient, queryKey)) return
    attemptedRef.current = { hash: keyHash, at: Date.now() }

    // `prefetchQuery` خطا را خودش در کش نگه می‌دارد و reject نمی‌کند؛
    // زنجیرهٔ `.catch` مرده بود.
    void queryClient.prefetchQuery({
      queryKey,
      queryFn,
      staleTime,
      // شکست پیش‌واکشی نباید retry کند: صفحهٔ جزئیات اگر واقعاً باز شود،
      // خودش با سیاست عادی تلاش می‌کند.
      retry: false,
    })
  }

  return {
    onHover: () => run('hover'),
    onPress: () => run('press'),
  }
}
