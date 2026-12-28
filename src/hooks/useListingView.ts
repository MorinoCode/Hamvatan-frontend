import { useEffect } from 'react'
import { recordListingView } from '@/services/listingsService'
import type { ListingKind } from '@/types'

const STORAGE_PREFIX = 'hv_viewed_'

/**
 * شمارش غیرمسدودکنندهٔ بازدید آگهی در سمت کلاینت؛ در هر نشست مرورگر برای هر
 * آگهی حداکثر یک درخواست سبک می‌فرستد تا بازخوانی صفحه شمارنده را مصنوعی بالا نبرد.
 */
export function useListingView(kind: ListingKind, slug: string | undefined, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !slug || typeof window === 'undefined') return
    const storageKey = `${STORAGE_PREFIX}${kind}_${slug}`
    try {
      if (window.sessionStorage.getItem(storageKey)) return
      window.sessionStorage.setItem(storageKey, '1')
    } catch {
      // حالت خصوصی یا محدودیت storage نباید جلوی اجرای صفحه را بگیرد.
    }
    void recordListingView(kind, slug).catch(() => {
      // خطای آمار بازدید نباید تجربهٔ خواندن آگهی را مختل کند.
    })
  }, [enabled, kind, slug])
}
