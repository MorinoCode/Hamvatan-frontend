import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'
import { PLACEMENT, type AdPlacement } from '@/constants/adPlacements'
import { adKeys } from '@/hooks/useAds'
import { newsKeys } from '@/hooks/useNews'
import {
  PUBLIC_DEFAULT_PAGE_SIZE,
  PUBLIC_PAGE_SIZES,
  readListUrlState,
} from '@/lib/listUrlState'
import type { NewsLocale } from '@/lib/newsLocale'
import type { PreloadImage } from '@/lib/responsiveImage'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import {
  absoluteUrl,
  itemListNode,
  type ItemListEntry,
  type JsonLdNode,
} from '@/lib/structuredData'
import { fetchAdsBoard } from '@/services/adsService'
import { fetchNewsCategories, type NewsCategory } from '@/services/newsService'
import type { CursorPage, ListQuery, NewsItem } from '@/types'

export interface SsrMeta {
  title: string
  description: string
  type: 'website' | 'article' | 'profile'
  image?: string
  preloadImage?: PreloadImage
}

export interface SsrResult {
  meta: SsrMeta
  jsonLd: JsonLdNode[]
  status?: number
  canonicalPath?: string | null
  locale?: NewsLocale
  alternates?: Array<{ hreflang: string; path: string }>
  noindex?: boolean
  redirect?: string
  redirectStatus?: 301 | 302
}

export const DEFAULT_DESCRIPTION = SITE_DESCRIPTION
const PREFETCH_TIMEOUT_MS = 1500
export const NUMERIC_ID_PATTERN = /^\d+$/

export function withinTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('ssr prefetch timeout')), PREFETCH_TIMEOUT_MS)
    timer.unref?.()
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function prefetch(
  queryClient: QueryClient,
  queryKey: readonly unknown[] | (() => readonly unknown[]),
  queryFn: () => Promise<unknown>,
) {
  try {
    const resolvedKey = typeof queryKey === 'function' ? queryKey() : queryKey
    await queryClient.prefetchQuery({
      queryKey: resolvedKey,
      queryFn: () => withinTimeout(queryFn()),
      retry: false,
    })
  } catch {
    // عمداً بی‌صدا: صفحه با اسکلت/حالت خالی رندر می‌شود و کلاینت دوباره می‌گیرد.
  }
}

export function cachedNewsCategories(queryClient: QueryClient): NewsCategory[] {
  return queryClient.getQueryData<NewsCategory[]>(newsKeys.categories()) ?? []
}

export async function prefetchNewsCategories(queryClient: QueryClient): Promise<NewsCategory[]> {
  await prefetch(queryClient, newsKeys.categories(), () => fetchNewsCategories())
  return cachedNewsCategories(queryClient)
}

export async function prefetchAds(queryClient: QueryClient) {
  const allPlacements = Object.values(PLACEMENT) as AdPlacement[]
  try {
    const board = await withinTimeout(fetchAdsBoard())
    queryClient.setQueryData(adKeys.board(allPlacements), board)
    for (const placement of allPlacements) {
      queryClient.setQueryData(adKeys.board(placement), {
        [placement]: board?.[placement] ?? null,
      })
    }
  } catch {
    // عمداً بی‌صدا؛ کلاینت خودش دوباره تلاش می‌کند.
  }
}

export function listQuery(
  search: URLSearchParams,
  defaultLimit = PUBLIC_DEFAULT_PAGE_SIZE,
  sizes: number[] = PUBLIC_PAGE_SIZES,
): ListQuery {
  const state = readListUrlState(search, { defaultLimit, sizes, mode: 'cursor' })
  const category = search.get('category') ?? ''
  const q = (search.get('q') ?? '').trim()
  return {
    category: category || undefined,
    limit: state.limit,
    cursor: state.cursor ?? undefined,
    q: q.length >= 2 ? q : undefined,
  }
}

export function landingQuery(
  search: URLSearchParams,
  city: string,
  category: string,
  defaultLimit = PUBLIC_DEFAULT_PAGE_SIZE,
  sizes: number[] = PUBLIC_PAGE_SIZES,
): ListQuery {
  const state = readListUrlState(search, { defaultLimit, sizes, mode: 'cursor' })
  return {
    city,
    category,
    limit: state.limit,
    cursor: state.cursor ?? undefined,
    includeTotal: true,
  }
}

export function listJsonLd(
  origin: string,
  pathname: string,
  name: string,
  entries: ItemListEntry[],
): JsonLdNode[] {
  const node = itemListNode(name, absoluteUrl(origin, pathname), entries)
  return node ? [node] : []
}

export function newsEntries(origin: string, page: CursorPage<NewsItem> | undefined): ItemListEntry[] {
  return (page?.items ?? []).map((item) => ({
    url: absoluteUrl(origin, ROUTES.newsDetail(item.slug)),
    name: item.title,
  }))
}

export function genericMeta(title: string, description?: string): SsrMeta {
  return {
    title,
    description: description ?? DEFAULT_DESCRIPTION,
    type: 'website',
  }
}

export function normalize(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

export function isApiNotFound(error: unknown): boolean {
  return Boolean(error) && typeof error === 'object' && (error as { status?: unknown }).status === 404
}

export function missingDetailResult(title: string): SsrResult {
  return {
    meta: genericMeta(title),
    jsonLd: [],
    status: 404,
    canonicalPath: null,
    noindex: true,
  }
}

export function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
