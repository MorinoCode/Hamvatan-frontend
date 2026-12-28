import { Eye, EyeOff } from 'lucide-react'
import {
  hiddenEntryKey,
  hideContentItem,
  isNativeMobileApp,
  unhideContentItem,
  useIsContentHidden,
  type HiddenKind,
} from '@/lib/hiddenContent'

interface HideContentButtonProps {
  kind: HiddenKind
  id: string | number
  label: string
}

/**
 * دکمهٔ پنهان‌سازی/مسدودسازی محلی آگهی برای کاربر (الزام UGC اپل بند 1.2 و گوگل پلی).
 * فقط در اپلیکیشن بومی iOS و Android نمایش داده می‌شود و در نسخهٔ وب رندر نمی‌شود.
 */
export default function HideContentButton({ kind, id, label }: HideContentButtonProps) {
  const hidden = useIsContentHidden(kind, id)
  if (!isNativeMobileApp()) return null
  const key = hiddenEntryKey(kind, id)

  return (
    <button
      type="button"
      className="btn btn--ghost btn--block"
      aria-pressed={hidden}
      onClick={() => {
        if (hidden) unhideContentItem(key)
        else hideContentItem(kind, id, label)
      }}
    >
      {hidden ? (
        <>
          <Eye size={16} aria-hidden="true" />
          نمایش دوبارهٔ این آگهی
        </>
      ) : (
        <>
          <EyeOff size={16} aria-hidden="true" />
          پنهان کردن این آگهی
        </>
      )}
    </button>
  )
}
