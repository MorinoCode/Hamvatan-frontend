// یک منبع واحد برای مسیرها: هم برای <Route> و هم برای ساخت لینک
// اگر مسیری تغییر کرد، فقط همین فایل عوض می‌شود.

export const ROUTE_PATTERNS = {
  home: '/',
  search: '/search',
  news: '/news',
  newsCategory: '/news/category/:category',
  newsDetail: '/news/:slug',
  newsDetailSv: '/news/:slug/sv',
  jobs: '/jobs',
  jobCity: '/jobs/:city/:category',
  jobDetail: '/jobs/:slug',
  classifieds: '/classifieds',
  classifiedDetail: '/classifieds/:slug',
  businesses: '/businesses',
  businessCity: '/businesses/:city/:category',
  businessDetail: '/businesses/:slug',
  postAd: '/post-ad',
  listingStatus: '/post-ad/status/:kind/:token',
  // بعد از پاک‌سازی توکن از URL (history.replaceState) رفرش صفحه به همین مسیر می‌رسد؛ توکن از sessionStorage خوانده می‌شود.
  listingStatusScrubbed: '/post-ad/status/:kind',
  alertManage: '/alerts/:token',
  advertise: '/advertise',
  advertiseStatus: '/advertise/status/:token',
  // بعد از پاک‌سازی توکن از URL رفرش به همین مسیر می‌رسد؛ توکن از sessionStorage خوانده می‌شود.
  advertiseStatusScrubbed: '/advertise/status',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  resetPasswordQuery: '/reset-password',
  resetPassword: '/reset-password/:token',
  verifyEmailQuery: '/verify-email',
  verifyEmail: '/verify-email/:token',
  account: '/account',
  privacy: '/privacy',
  terms: '/terms',
  about: '/about',
  support: '/support',
  deleteAccount: '/delete-account',
} as const

export const ROUTES = {
  home: ROUTE_PATTERNS.home,
  search: (q?: string) =>
    q ? `${ROUTE_PATTERNS.search}?q=${encodeURIComponent(q)}` : ROUTE_PATTERNS.search,
  news: (category?: string) =>
    category
      ? `${ROUTE_PATTERNS.news}/category/${encodeURIComponent(category)}`
      : ROUTE_PATTERNS.news,
  newsDetail: (slug = '') => `/news/${encodeURIComponent(slug)}`,
  newsDetailSv: (slug = '') => `/news/${encodeURIComponent(slug)}/sv`,
  jobs: (category?: string) =>
    category ? `${ROUTE_PATTERNS.jobs}?category=${category}` : ROUTE_PATTERNS.jobs,
  jobCity: (city = '', category = '') =>
    `/jobs/${encodeURIComponent(city)}/${encodeURIComponent(category)}`,
  jobDetail: (slug = '') => `/jobs/${encodeURIComponent(slug)}`,
  classifieds: (category?: string) =>
    category ? `${ROUTE_PATTERNS.classifieds}?category=${category}` : ROUTE_PATTERNS.classifieds,
  classifiedDetail: (slug = '') => `/classifieds/${encodeURIComponent(slug)}`,
  businesses: (category?: string) =>
    category ? `${ROUTE_PATTERNS.businesses}?category=${category}` : ROUTE_PATTERNS.businesses,
  businessCity: (city = '', category = '') =>
    `/businesses/${encodeURIComponent(city)}/${encodeURIComponent(category)}`,
  businessDetail: (slug = '') => `/businesses/${encodeURIComponent(slug)}`,
  postAd: ROUTE_PATTERNS.postAd,
  listingStatus: (kind: string, token = '') =>
    `/post-ad/status/${encodeURIComponent(kind)}/${encodeURIComponent(token)}`,
  alertManage: (token = '') => `/alerts/${encodeURIComponent(token)}`,
  advertise: ROUTE_PATTERNS.advertise,
  advertiseStatus: (token = '') => `/advertise/status/${encodeURIComponent(token)}`,
  login: ROUTE_PATTERNS.login,
  signup: ROUTE_PATTERNS.signup,
  forgotPassword: ROUTE_PATTERNS.forgotPassword,
  resetPassword: (token = '') => `/reset-password/${encodeURIComponent(token)}`,
  verifyEmail: (token = '') => `/verify-email/${encodeURIComponent(token)}`,
  account: ROUTE_PATTERNS.account,
  privacy: ROUTE_PATTERNS.privacy,
  terms: ROUTE_PATTERNS.terms,
  about: ROUTE_PATTERNS.about,
  support: ROUTE_PATTERNS.support,
  deleteAccount: ROUTE_PATTERNS.deleteAccount,
}
