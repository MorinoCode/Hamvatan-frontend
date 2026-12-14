import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  PUBLIC_DEFAULT_PAGE_SIZE,
  PUBLIC_PAGE_SIZES,
  popListCursor,
  pushListCursor,
  readListUrlState,
  resetListPaging,
  writeListLimit,
} from '@/lib/listUrlState'
import type { ListUrlOptions } from '@/lib/listUrlState'

/**
 * وضعیت صفحه‌بندی cursor فهرست‌های عمومی.
 *
 * API عمومی از keyset استفاده می‌کند (بدون total/offset)، پس URL هم فقط
 * `cursor` و مسیر صفحه‌های قبلی (`trail`) را نگه می‌دارد:
 *   ?category=it&cursor=abc&trail=xyz
 * رفرش، Back/Forward و لینک اشتراکی همان صفحه را برمی‌گرداند و «قبلی» از
 * مسیر URL کار می‌کند، نه از شماره صفحه.
 */
export function useListUrlState(
  defaultLimit = PUBLIC_DEFAULT_PAGE_SIZE,
  sizes: number[] = PUBLIC_PAGE_SIZES,
) {
  const [searchParams, setSearchParams] = useSearchParams()
  const options = useMemo<ListUrlOptions>(
    () => ({ defaultLimit, sizes, mode: 'cursor' }),
    [defaultLimit, sizes],
  )
  const state = readListUrlState(searchParams, options)

  // صفحهٔ بعد: cursor فعلی به مسیر اضافه می‌شود.
  const setNext = useCallback(
    (nextCursor: string | null) => setSearchParams(pushListCursor(searchParams, nextCursor, options)),
    [searchParams, setSearchParams, options],
  )

  // صفحهٔ قبل: آخرین cursor از مسیر برمی‌گردد.
  const setPrevious = useCallback(
    () => setSearchParams(popListCursor(searchParams, options)),
    [searchParams, setSearchParams, options],
  )

  // تغییر اندازهٔ صفحه به صفحهٔ اول برمی‌گردد.
  const setLimit = useCallback(
    (next: number) => setSearchParams(writeListLimit(searchParams, next, options)),
    [searchParams, setSearchParams, options],
  )

  // تغییر فیلتر، مسیر صفحه را پاک می‌کند اما اندازهٔ صفحه را نگه می‌دارد.
  const setFilter = useCallback(
    (key: string, value: string) => {
      const params = resetListPaging(searchParams, options)
      if (value) params.set(key, value)
      else params.delete(key)
      setSearchParams(params)
    },
    [searchParams, setSearchParams, options],
  )

  return { ...state, setNext, setPrevious, setLimit, setFilter }
}
