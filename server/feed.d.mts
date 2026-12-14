export interface FeedNewsItem {
  slug: string
  title: string
  excerpt?: string
  publishedAt?: string
  category?: string
  /** نسخهٔ سوئدی فقط وقتی API عمومی هر سه فیلد را می‌فرستد (ترجمهٔ کامل). */
  titleSv?: string
  excerptSv?: string
  bodySv?: string[]
}

export interface AtomFeedInput {
  origin: string
  items: FeedNewsItem[]
  limit?: number
  title: string
  subtitle: string
  newsPath?: string
  now?: Date
}

/** فید Atom کامل (XML) برای فهرست اخبار؛ هر خبر یک ورودی fa و اختیاری یک sv. */
export function renderAtomFeed(input: AtomFeedInput): string
