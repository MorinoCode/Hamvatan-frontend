import { useContext, useState } from 'react'
import { QueryClientContext, useQuery, type QueryClient } from '@tanstack/react-query'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'
import {
  BOOKMARKS_QUERY_KEY,
  addBookmark,
  fetchBookmarks,
  removeBookmark,
} from '@/services/bookmarksService'
import type { BookmarkTargetType } from '@/types'

interface BookmarkButtonProps {
  targetType: BookmarkTargetType
  targetId: string | number
  className?: string
}

/**
 * دکمهٔ ذخیره / نشان‌کردن محتوا برای کاربران واردشده.
 * در صورت مهمان بودن، کاربر را به صفحهٔ ورود با لینک بازگشت هدایت می‌کند.
 */
export default function BookmarkButton(props: BookmarkButtonProps) {
  const inRouter = useInRouterContext()
  const queryClient = useContext(QueryClientContext)

  if (!inRouter || !queryClient) {
    return (
      <button
        type="button"
        className={['btn', 'btn--ghost', 'btn--sm', props.className].filter(Boolean).join(' ')}
        aria-pressed={false}
        onClick={() => {
          if (typeof window !== 'undefined') window.location.assign(ROUTES.login)
        }}
      >
        <Bookmark size={16} aria-hidden="true" />
        <span>ذخیره برای بعد</span>
      </button>
    )
  }

  return <BookmarkButtonConnected {...props} queryClient={queryClient} />
}

function BookmarkButtonConnected({
  targetType,
  targetId,
  className,
  queryClient,
}: BookmarkButtonProps & { queryClient: QueryClient }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [busy, setBusy] = useState(false)

  const bookmarks = useQuery({
    queryKey: BOOKMARKS_QUERY_KEY,
    queryFn: ({ signal }) => fetchBookmarks({ signal }),
    enabled: Boolean(user),
    staleTime: 60_000,
  })

  const idText = String(targetId)
  const isSaved = Boolean(
    bookmarks.data?.items.some(
      (item) => item.targetType === targetType && item.targetId === idText,
    ),
  )

  const handleClick = async () => {
    if (!user) {
      navigate(ROUTES.login, { state: { from: `${pathname}${search}` } })
      return
    }
    if (busy) return
    setBusy(true)
    try {
      if (isSaved) {
        await removeBookmark(targetType, idText)
      } else {
        await addBookmark({ targetType, targetId: idText })
      }
      await queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={['btn', isSaved ? 'btn--primary' : 'btn--ghost', 'btn--sm', className]
        .filter(Boolean)
        .join(' ')}
      aria-pressed={isSaved}
      disabled={busy}
      onClick={() => void handleClick()}
    >
      {isSaved ? (
        <BookmarkCheck size={16} aria-hidden="true" />
      ) : (
        <Bookmark size={16} aria-hidden="true" />
      )}
      <span>{isSaved ? 'ذخیره‌شده' : 'ذخیره برای بعد'}</span>
    </button>
  )
}
