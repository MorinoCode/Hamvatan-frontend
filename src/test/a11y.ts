// نگهبان دسترسی‌پذیری در vitest: axe-core روی DOM همین تست اجرا می‌شود.
//
// چرا jsdom کافی است؟ این لایه برچسب/نقش/نام قابل‌دسترس/ترتیب heading و
// aria-* را می‌سنجد؛ همان چیزهایی که رگرسیون فوکوس/برچسب می‌سازند. بررسی‌هایی
// که به چیدمان واقعی نیاز دارند (مثل color-contrast) در مرورگر با
// `ui/scenarios/a11y.mjs` سنجیده می‌شوند، نه این‌جا.
//
// هر تست فقط لازم است `import { axe } from './a11y'` کند؛ matcher همین‌جا روی
// `expect` ویتیست ثبت می‌شود.

import { axe, toHaveNoViolations } from 'jest-axe'
import { expect } from 'vitest'

// خودِ `toHaveNoViolations` یک map از matcherهاست (`{ toHaveNoViolations() }`).
expect.extend(toHaveNoViolations)

export { axe }

declare module 'vitest' {
  interface Assertion {
    /** خروجی axe هیچ violation ندارد. */
    toHaveNoViolations(): void
  }

  interface AsymmetricMatchersContaining {
    toHaveNoViolations(): void
  }
}
