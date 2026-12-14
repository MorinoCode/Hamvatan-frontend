import { test, expect } from '../fixtures/auth';
import { 
  clearStorage, 
  loginUser, 
  navigateToPostAd, 
  fillClassifiedAdForm, 
  fillJobAdForm, 
  submitPostAdForm,
  expectPostAdSuccess,
  SELECTORS 
} from '../utils/helpers';

test.describe('Listing Management', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Edit Listing', () => {
    test('should edit classified ad', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("ویرایش"), button:has-text("Edit")');
      await page.waitForLoadState('domcontentloaded');
      
      await page.fill('[name="title"]', 'Updated ' + testClassifiedAd.title);
      await page.fill('[name="description"]', 'Updated description');
      
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/به‌روزرسانی|updated|ذخیره/);
    });

    test('should edit job ad', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/job/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("ویرایش"), button:has-text("Edit")');
      await page.waitForLoadState('domcontentloaded');
      
      await page.fill('[name="title"]', 'Updated ' + testJobAd.title);
      
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/به‌روزرسانی|updated|ذخیره/);
    });
  });

  test.describe('Renew Listing', () => {
    test('should renew classified ad (extend 30 days)', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("تمدید"), button:has-text("Renew")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/تمدید|renewed|۳۰ روز|30 days/);
    });

    test('should renew job ad', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/job/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("تمدید"), button:has-text("Renew")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/تمدید|renewed|۳۰ روز/);
    });

    test('should not allow renew more than once per 24h', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("تمدید"), button:has-text("Renew")');
      await page.waitForLoadState('networkidle');
      
      await page.click('button:has-text("تمدید"), button:has-text("Renew")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/۲۴ ساعت|24 hours|یک بار/);
    });
  });

  test.describe('Close Listing', () => {
    test('should close classified ad', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("بستن"), button:has-text("Close")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/بستن|closed|غیرفعال/);
      
      await expect(page.locator('button:has-text("باز کردن"), button:has-text("Reopen")')).toBeVisible();
    });

    test('should close job ad', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/job/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("بستن"), button:has-text("Close")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/بستن|closed/);
    });
  });

  test.describe('Delete Listing', () => {
    test('should delete classified ad', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("حذف"), button:has-text("Delete")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/حذف|deleted|پاک/);
    });
  });

  test.describe('Reopen Listing', () => {
    test('should reopen closed classified ad', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("بستن"), button:has-text("Close")');
      await page.waitForLoadState('networkidle');
      
      await page.click('button:has-text("باز کردن"), button:has-text("Reopen")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/باز|reopen|فعال/);
    });
  });

  test.describe('Listing Status Page', () => {
    test('should show correct status for active listing', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.postad-status__badge, [data-testid="status"]')).toContainText(/فعال|active/);
    });

    test('should show correct status for closed listing', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await page.click('button:has-text("بستن"), button:has-text("Close")');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.postad-status__badge, [data-testid="status"]')).toContainText(/بسته|closed|غیرفعال/);
    });

    test('should show expiry date', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.postad-status__expiry, [data-testid="expiry"], time')).toBeVisible();
    });

    test('should show view count', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto(`/post-ad/status/classified/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.postad-status__views, [data-testid="views"]')).toBeVisible();
    });
  });

  test.describe('Token-based Access', () => {
    test('should not allow access with invalid token', async ({ page }) => {
      await page.goto('/post-ad/status/classified/invalid-token-12345');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.form-alert, [role="alert"], .not-found')).toContainText(/یافت نشد|not found|نامعتبر/);
    });

    test('should not allow access to other user job ad without auth', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      const token = await tokenElement.textContent();
      
      await page.goto('/logout');
      await page.waitForURL('**/');
      
      await page.goto(`/post-ad/status/job/${token}`);
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/دسترسی|access|مجاز/);
    });
  });
});