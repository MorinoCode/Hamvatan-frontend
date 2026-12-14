// jest-axe تایپ همراه package ندارد؛ همین قرارداد کوچک لازم است.
declare module 'jest-axe' {
  export interface AxeNodeResult {
    target: string[]
    html: string
    failureSummary?: string
  }

  export interface AxeViolation {
    id: string
    impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null
    help: string
    helpUrl: string
    nodes: AxeNodeResult[]
  }

  export interface AxeResults {
    violations: AxeViolation[]
    incomplete: AxeViolation[]
    passes: AxeViolation[]
  }

  export function axe(
    element: Element | string,
    options?: Record<string, unknown>,
  ): Promise<AxeResults>

  /** map آماده برای `expect.extend` */
  export const toHaveNoViolations: Record<
    'toHaveNoViolations',
    (results: AxeResults) => { pass: boolean; message: () => string }
  >
}
