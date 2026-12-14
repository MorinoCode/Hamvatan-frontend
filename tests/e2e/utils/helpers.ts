import { Page, expect } from '@playwright/test';

export async function waitForPageLoad(page: Page, timeout = 30000) {
  await page.waitForLoadState('networkidle', { timeout });
}

export async function waitForURL(page: Page, urlPattern: string | RegExp, timeout = 30000) {
  await page.waitForURL(urlPattern, { timeout });
}

export async function fillForm(page: Page, data: Record<string, string>) {
  for (const [name, value] of Object.entries(data)) {
    const input = page.locator(`[name="${name}"]`);
    if (await input.count() > 0) {
      await input.fill(value);
    }
  }
}

export async function selectOption(page: Page, selectName: string, value: string) {
  const select = page.locator(`select[name="${selectName}"]`);
  if (await select.count() > 0) {
    await select.selectOption(value);
  }
}

export async function clickAndWait(page: Page, selector: string, options?: { waitForURL?: string }) {
  await page.click(selector);
  if (options?.waitForURL) {
    await page.waitForURL(options.waitForURL);
  } else {
    await page.waitForLoadState('networkidle');
  }
}

export async function expectToast(page: Page, message: string, type: 'success' | 'error' = 'success') {
  const selector = type === 'success' ? '.toast--success, [role="status"]' : '.toast--error, [role="alert"]';
  await expect(page.locator(selector)).toContainText(message, { timeout: 10000 });
}

export async function expectFormError(page: Page, fieldName: string, message: string) {
  const field = page.locator(`[name="${fieldName}"]`);
  const error = field.locator('xpath=following-sibling::*[contains(@class, "error")]');
  await expect(error).toContainText(message);
}

export async function waitForElement(page: Page, selector: string, timeout = 10000) {
  await page.waitForSelector(selector, { state: 'visible', timeout });
}

export async function scrollToElement(page: Page, selector: string) {
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
}

export async function takeScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `tests/e2e/screenshots/${name}.png`, fullPage: true });
}

export function getUniqueEmail(prefix = 'test'): string {
  return `${prefix}${Date.now()}@example.com`;
}

export function getUniqueTitle(prefix = 'Test'): string {
  return `${prefix} ${Date.now()}`;
}

export async function loginUser(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.fill('[name="email"]', email);
  await page.fill('[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/');
}

export async function signupUser(page: Page, displayName: string, email: string, password: string) {
  await page.goto('/signup');
  await page.waitForLoadState('domcontentloaded');
  await page.fill('[name="displayName"]', displayName);
  await page.fill('[name="email"]', email);
  await page.fill('[name="password"]', password);
  await page.fill('[name="confirmPassword"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/');
}

export async function logoutUser(page: Page) {
  await page.click('[data-testid="user-menu"], button:has-text("منو"), button:has-text("Menu")');
  await page.click('button:has-text("خروج"), button:has-text("Logout")');
  await page.waitForURL('**/');
}

export async function navigateToPostAd(page: Page) {
  await page.goto('/post-ad');
  await page.waitForLoadState('domcontentloaded');
}

export async function fillJobAdForm(page: Page, data: {
  title: string;
  description: string;
  categorySlug: string;
  citySlug: string;
  companyName: string;
  employmentType: string;
  contactEmail: string;
  applyUrl?: string;
  salaryMin?: string;
  salaryMax?: string;
}) {
  await page.click('button:has-text("آگهی شغلی"), button:has-text("Job Ad")');
  await page.fill('#title, [name="title"]', data.title);
  await page.fill('#description, [name="description"]', data.description);
  await selectOption(page, 'categorySlug', data.categorySlug);
  await selectOption(page, 'citySlug', data.citySlug);
  await page.fill('[name="companyName"]', data.companyName);
  await selectOption(page, 'employmentType', data.employmentType);
  await page.fill('[name="contactEmail"]', data.contactEmail);
  if (data.applyUrl) {
    await page.fill('[name="applyUrl"]', data.applyUrl);
  }
  if (data.salaryMin) {
    await page.fill('[name="salaryMin"]', data.salaryMin);
  }
  if (data.salaryMax) {
    await page.fill('[name="salaryMax"]', data.salaryMax);
  }
}

export async function fillClassifiedAdForm(page: Page, data: {
  title: string;
  description: string;
  categorySlug: string;
  citySlug: string;
  priceType: 'fixed' | 'negotiable' | 'free' | 'monthly';
  priceAmount?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
}) {
  await page.click('button:has-text("آگهی متفرقه"), button:has-text("Classified Ad")');
  await page.fill('#title, [name="title"]', data.title);
  await page.fill('#description, [name="description"]', data.description);
  await selectOption(page, 'categorySlug', data.categorySlug);
  await selectOption(page, 'citySlug', data.citySlug);
  await selectOption(page, 'priceType', data.priceType);
  if (data.priceAmount && data.priceType === 'fixed') {
    await page.fill('[name="priceAmount"]', data.priceAmount);
  }
  await page.fill('[name="contactName"]', data.contactName);
  await page.fill('[name="contactEmail"]', data.contactEmail);
  await page.fill('[name="contactPhone"]', data.contactPhone);
}

export async function submitPostAdForm(page: Page) {
  await page.click('button[type="submit"]:has-text("ارسال"), button[type="submit"]:has-text("Submit")');
  await page.waitForLoadState('networkidle');
}

export async function expectPostAdSuccess(page: Page) {
  await expect(page).toHaveURL(/\/post-ad\/status\/(classified|job)\/[a-f0-9-]+/);
  await expect(page.locator('.postad-receipt__token code, [data-testid="token"]')).toBeVisible();
}

export async function expectPostAdError(page: Page, message: string) {
  await expect(page.locator('.form-alert, [role="alert"]')).toContainText(message);
}

export async function searchListings(page: Page, query: string) {
  await page.fill('[role="search"] input[name="q"], input[name="q"]', query);
  await page.press('[role="search"] input[name="q"], input[name="q"]', 'Enter');
  await page.waitForLoadState('networkidle');
}

export async function filterByCategory(page: Page, categorySlug: string) {
  await selectOption(page, 'categorySlug', categorySlug);
  await page.waitForLoadState('networkidle');
}

export async function filterByCity(page: Page, citySlug: string) {
  await selectOption(page, 'citySlug', citySlug);
  await page.waitForLoadState('networkidle');
}

export async function sortListings(page: Page, sortBy: 'newest' | 'price_asc' | 'price_desc' | 'relevance') {
  await selectOption(page, 'sort', sortBy);
  await page.waitForLoadState('networkidle');
}

export async function paginate(page: Page, pageNumber: number) {
  await page.click(`nav[aria-label="صفحه‌بندی"] a:has-text("${pageNumber}"), nav[aria-label="Pagination"] a:has-text("${pageNumber}")`);
  await page.waitForLoadState('networkidle');
}

export async function expectListingCount(page: Page, expectedCount: number) {
  const cards = page.locator('.listing-card, [data-testid="listing-card"], article.listing');
  await expect(cards).toHaveCount(expectedCount);
}

export async function clickListingCard(page: Page, index: number = 0) {
  const cards = page.locator('.listing-card, [data-testid="listing-card"], article.listing');
  await cards.nth(index).click();
  await page.waitForLoadState('networkidle');
}

export async function expectDetailPage(page: Page, title: string) {
  await expect(page.locator('h1, .detail-title')).toContainText(title);
}

export async function clearStorage(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

export const SELECTORS = {
  // Navigation
  nav: 'nav[role="navigation"]',
  header: 'header',
  main: 'main',
  footer: 'footer',
  
  // Auth
  loginLink: 'a[href="/login"]',
  signupLink: 'a[href="/signup"]',
  userMenu: '[data-testid="user-menu"]',
  logoutButton: 'button:has-text("خروج"), button:has-text("Logout")',
  
  // Forms
  submitButton: 'button[type="submit"]',
  cancelButton: 'button[type="button"]:has-text("لغو"), button[type="button"]:has-text("Cancel")',
  
  // Listings
  listingCard: '.listing-card, [data-testid="listing-card"], article.listing',
  listingTitle: '.listing-card__title, [data-testid="listing-title"]',
  listingPrice: '.listing-card__price, [data-testid="listing-price"]',
  listingLocation: '.listing-card__location, [data-testid="listing-location"]',
  
  // Search & Filter
  searchInput: 'input[name="q"]',
  searchForm: 'form[role="search"]',
  categorySelect: 'select[name="categorySlug"]',
  citySelect: 'select[name="citySlug"]',
  sortSelect: 'select[name="sort"]',
  pagination: 'nav[aria-label="صفحه‌بندی"], nav[aria-label="Pagination"]',
  
  // Post Ad
  postAdButton: 'a[href="/post-ad"], button:has-text("لغو آگهی"), button:has-text("Post Ad")',
  jobAdTab: 'button:has-text("آگهی شغلی"), button:has-text("Job Ad")',
  classifiedAdTab: 'button:has-text("آگهی متفرقه"), button:has-text("Classified Ad")',
  
  // News
  newsLink: 'a[href="/news"]',
  newsCard: '.news-card, [data-testid="news-card"]',
  newsTitle: '.news-card__title, [data-testid="news-title"]',
  
  // Admin
  adminLink: 'a[href="/admin"]',
  adminLoginLink: 'a[href="/admin/login"]',
  
  // Alerts/Toasts
  toast: '.toast, [role="status"], [role="alert"]',
  formAlert: '.form-alert, [role="alert"]',
  
  // Buttons
  primaryButton: 'button.btn--primary, button[type="submit"]',
  secondaryButton: 'button.btn--secondary',
  ghostButton: 'button.btn--ghost',
};