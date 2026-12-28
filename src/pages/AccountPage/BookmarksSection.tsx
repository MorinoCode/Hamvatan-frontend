import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import FormAlert from '@/components/FormAlert/FormAlert'
import {
  BOOKMARKS_QUERY_KEY,
  fetchBookmarks,
  removeBookmark,
} from '@/services/bookmarksService'
import type { BookmarkTargetType } from '@/types'

const TYPE_LABELS: Record<BookmarkTargetType, string> = {
  news: 'خبر',
  job: 'آگهی کاری',
  classified: 'آگهی متفرقه',
  business: 'کسب‌وکار',
}

export default function BookmarksSection() {
  const queryClient = useQueryClient()
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const bookmarks = useQuery({
    queryKey: BOOKMARKS_QUERY_KEY,
    queryFn: ({ signal }) => fetchBookmarks({ signal }),
  })

  const items = bookmarks.data?.items ?? []

  const handleRemove = async (targetType: BookmarkTargetType, targetId: string, id: string) => {
    setRemovingId(id)
    setError('')
    try {
      await removeBookmark(targetType, targetId)
      await queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY })
    } catch {
      setError('حذف مورد ذخیره‌شده انجام نشد؛ دوباره تلاش کنید.')
    } finally {
      setRemovingId(null)
    }
  }

  if (bookmarks.isLoading) {
    return <p className="muted">در حال دریافت موارد ذخیره‌شده…</p>
  }

  if (bookmarks.isError) {
    return <FormAlert>دریافت موارد ذخیره‌شده ممکن نشد؛ صفحه را تازه کنید.</FormAlert>
  }

  return (
    <div className="account-section">
      <h2 className="account-section__title">موارد ذخیره‌شده ({items.length})</h2>
      <FormAlert>{error}</FormAlert>
      {items.length === 0 ? (
        <p className="muted">
          هنوز خبر، آگهی یا کسب‌وکاری ذخیره نکرده‌اید. روی دکمهٔ «ذخیره برای بعد» در صفحات جزئیات بزنید.
        </p>
      ) : (
        <ul className="recovery-codes">
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <span className="badge">{TYPE_LABELS[item.targetType]}</span>{' '}
                <Link to={item.url} className="link">
                  {item.title}
                </Link>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                disabled={removingId === item.id}
                onClick={() => void handleRemove(item.targetType, item.targetId, item.id)}
              >
                {removingId === item.id ? 'در حال حذف…' : 'حذف'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
