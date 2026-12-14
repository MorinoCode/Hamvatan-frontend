import { useEffect, useRef, useCallback, Fragment } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

interface ListingDialogProps {
  /** Whether the dialog is open */
  open: boolean
  /** Called when user requests close (click backdrop, press Escape, click close button) */
  onClose: () => void
  /** Called when form is submitted successfully */
  onSubmit?: () => void
  /** Dialog title */
  title: string
  /** Dialog content */
  children: ReactNode
  /** Whether a submission is in progress */
  submitting?: boolean
  /** Additional class name */
  className?: string
  /** Element to focus when dialog opens */
  initialFocusRef?: React.RefObject<HTMLElement>
  /** Element to return focus to when dialog closes */
  returnFocusRef?: React.RefObject<HTMLElement>
}

/**
 * اشتراکیِ دیالوگ برای فرم‌های آگهی (Job/Classified Request).
 * ویژگی‌ها:
 * - جلوی بستن در حین `submitting` را می‌گیرد (باید confirm کند)
 * - Focus trap داخل دیالوگ
 * - بازگرداندن فوکوس به `returnFocusRef` هنگام بستن
 * - جلوگیری از بسته‌شدن با Escape/backdrop در حین `submitting`
 * - دسترسی‌پذیر: role="dialog"، aria-modal، aria-labelledby
 */
export default function ListingDialog({
  open,
  onClose,
  onSubmit,
  title,
  children,
  submitting = false,
  className = '',
  initialFocusRef,
  returnFocusRef,
}: ListingDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousActiveElement = useRef<HTMLElement | null>(null)
  const focusableElementsRef = useRef<HTMLElement[]>([])

  // Trap focus inside dialog
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!dialogRef.current) return

      if (event.key === 'Escape') {
        if (submitting) {
          // در حین ارسال، Escape غیرفعال است؛ می‌توان confirm اضافه کرد
          event.preventDefault()
          event.stopPropagation()
          return
        }
        onClose()
        return
      }

      if (event.key === 'Tab') {
        const focusable = focusableElementsRef.current
        if (focusable.length === 0) return

        const first = focusable[0]
        const last = focusable[focusable.length - 1]

        if (event.shiftKey) {
          if (document.activeElement === first) {
            event.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
      }
    },
    [submitting, onClose],
  )

  // Setup/cleanup when dialog opens/closes
  useEffect(() => {
    if (!open) return

    previousActiveElement.current = document.activeElement as HTMLElement
    document.body.style.overflow = 'hidden'

    // Find focusable elements
    const dialog = dialogRef.current
    if (dialog) {
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      focusableElementsRef.current = Array.from(focusable)
    }

    // Focus initial element
    if (initialFocusRef?.current) {
      initialFocusRef.current.focus()
    } else if (dialogRef.current) {
      const firstFocusable = dialogRef.current.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      firstFocusable?.focus()
    }

    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleKeyDown, true)
      // Return focus to trigger element
      if (returnFocusRef?.current) {
        returnFocusRef.current.focus()
      } else if (previousActiveElement.current) {
        previousActiveElement.current.focus()
      }
    }
  }, [open, handleKeyDown, initialFocusRef, returnFocusRef])

  // Handle backdrop click
  const handleBackdropClick = useCallback(
    (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) {
        if (submitting) {
          event.preventDefault()
          event.stopPropagation()
          // Optional: show toast "Please wait for submission to complete"
          return
        }
        onClose()
      }
    },
    [submitting, onClose],
  )

  // Handle submit success - close dialog
  useEffect(() => {
    if (onSubmit && !submitting) {
      // Check if we just submitted (could use a separate state for this)
      // For now, parent should call onClose after successful submission
    }
  }, [submitting, onSubmit])

  if (!open) return null

  const dialogContent = (
    <Fragment>
      <div
        className={`listing-dialog__backdrop ${className}`}
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        className={`listing-dialog listing-dialog--open ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-dialog-title"
      >
        <header className="listing-dialog__header">
          <h2 id="listing-dialog-title" className="listing-dialog__title">
            {title}
          </h2>
          {!submitting && (
            <button
              type="button"
              className="listing-dialog__close"
              onClick={onClose}
              aria-label="بستن دیالوگ"
            >
              ×
            </button>
          )}
        </header>
        <div className="listing-dialog__content">{children}</div>
        {submitting && (
          <div className="listing-dialog__submitting" aria-live="polite">
            در حال پردازش... لطفاً صبر کنید.
          </div>
        )}
      </div>
    </Fragment>
  )

  return createPortal(dialogContent, document.body)
}