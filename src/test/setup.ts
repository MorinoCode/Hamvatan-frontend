import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// ResizeObserver polyfill for jsdom (missing in test environment)
if (typeof global.ResizeObserver === 'undefined') {
  global.ResizeObserver = class ResizeObserver {
    callback: ResizeObserverCallback
    targets: Set<Element>
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
      this.targets = new Set()
    }
    observe(target: Element) {
      this.targets.add(target)
    }
    unobserve(target: Element) {
      this.targets.delete(target)
    }
    disconnect() {
      this.targets.clear()
    }
  }
}

// globals روشن نیست، پس پاک‌سازی DOM بین تست‌ها دستی انجام می‌شود.
afterEach(cleanup)

// matcherهای jest-dom (toBeInTheDocument، toHaveAttribute، toBeVisible…) در همین
// فایل روی `expect` ویتیست ثبت می‌شوند؛ تست‌ها خودشان import جدا لازم ندارند.