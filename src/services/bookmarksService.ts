import { apiClient, type RequestOptions } from '@/services/apiClient'
import type { BookmarkTargetType, BookmarksResponse } from '@/types'

export const BOOKMARKS_QUERY_KEY = ['bookmarks'] as const

export function fetchBookmarks(
  { signal }: RequestOptions = {},
): Promise<BookmarksResponse> {
  return apiClient.get<BookmarksResponse>('/bookmarks', { signal })
}

export function addBookmark(payload: {
  targetType: BookmarkTargetType
  targetId: string | number
}): Promise<{ id: string; targetType: BookmarkTargetType; targetId: string; createdAt: string }> {
  return apiClient.post('/bookmarks', {
    targetType: payload.targetType,
    targetId: String(payload.targetId),
  })
}

export function removeBookmark(
  targetType: BookmarkTargetType,
  targetId: string | number,
): Promise<{ ok: boolean; removed: boolean }> {
  return apiClient.delete(
    `/bookmarks/${encodeURIComponent(targetType)}/${encodeURIComponent(String(targetId))}`,
  )
}
