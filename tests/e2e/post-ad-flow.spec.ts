import { test, expect } from '../fixtures/auth';
import { TestJobAd, TestClassifiedAd } from '../fixtures/test-data';
import { 
  clearStorage, 
  loginUser, 
  navigateToPostAd, 
  fillJobAdForm, 
  fillClassifiedAdForm, 
  submitPostAdForm,
  expectPostAdSuccess,
  expectPostAdError,
  SELECTORS 
} from '../utils/helpers';

test.describe('Post Ad Flow', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Guest Posting - Classified Ad', () => {
    test('should post classified ad as guest', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      const tokenElement = page.locator('.postad-receipt__token code, [data-testid="token"]');
      await expect(tokenElement).toBeVisible();
      const token = await tokenElement.textContent();
      expect(token).toMatch(/[a-f0-9-]{36}/);
    });

    test('should validate required fields for classified ad', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await submitPostAdForm(page);
      await expectPostAdError(page, /ضروری|required|الزامی/);
    });

    test('should validate email format for classified ad', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, {
        ...testClassifiedAd,
        contactEmail: 'invalid-email',
      } as TestClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdError(page, /ایمیل|email|فرمت/);
    });

    test('should validate phone format for classified ad', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, {
        ...testClassifiedAd,
        contactPhone: 'invalid-phone',
      } as TestClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdError(page, /تلفن|phone|شماره/);
    });

    test('should validate price for fixed price type', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, {
        ...testClassifiedAd,
        priceType: 'fixed',
        priceAmount: '',
      } as TestClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdError(page, /قیمت|price/);
    });
  });

  test.describe('Authenticated Posting - Job Ad', () => {
    test('should post job ad as authenticated user', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
    });

    test('should validate required fields for job ad', async ({ page }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await submitPostAdForm(page);
      await expectPostAdError(page, /ضروری|required|الزامی/);
    });

    test('should validate company name for job ad', async ({ page }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, {
        ...testJobAd,
        companyName: '',
      } as TestJobAd);
      await submitPostAdForm(page);
      await expectPostAdError(page, /شرکت|company/);
    });

    test('should validate apply URL format when provided', async ({ page }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, {
        ...testJobAd,
        applyUrl: 'invalid-url',
      } as TestJobAd);
      await submitPostAdForm(page);
      await expectPostAdError(page, /لینک|url|آدرس/);
    });
  });

  test.describe('Listing Status Page', () => {
    test('should show classified ad status page with token', async ({ page, testClassifiedAd }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillClassifiedAdForm(page, testClassifiedAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      await expect(page.locator('h1, .postad-receipt__title')).toContainText(testClassifiedAd.title);
      await expect(page.locator('.postad-receipt__token code')).toBeVisible();
    });

    test('should show job ad status page with token', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await fillJobAdForm(page, testJobAd);
      await submitPostAdForm(page);
      await expectPostAdSuccess(page);
      
      await expect(page.locator('h1, .postad-receipt__title')).toContainText(testJobAd.title);
      await expect(page.locator('.postad-receipt__token code')).toBeVisible();
    });
  });

  test.describe('Listing Management (Edit, Renew, Close)', () => {
    test('should allow editing classified ad via token', async ({ page, testClassifiedAd }) => {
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
      
      await expect(page.locator('button:has-text("ویرایش"), button:has-text("Edit")')).toBeVisible();
    });

    test('should allow editing job ad via token', async ({ page, testJobAd }) => {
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
      
      await expect(page.locator('button:has-text("ویرایش"), button:has-text("Edit")')).toBeVisible();
    });

    test('should allow renewing ad (extend 30 days)', async ({ page, testClassifiedAd }) => {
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
      
      await expect(page.locator('.form-alert, [role="status"]')).toContainText(/تمدید|renewed|۳۰ روز/);
    });

    test('should allow closing ad', async ({ page, testClassifiedAd }) => {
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
    });
  });

  test.describe('Form Navigation', () => {
    test('should switch between job and classified tabs', async ({ page }) => {
      await navigateToPostAd(page);
      await page.waitForSelector(SELECTORS.jobAdTab);
      
      await page.click(SELECTORS.jobAdTab);
      await expect(page.locator('[name="companyName"]')).toBeVisible();
      
      await page.click(SELECTORS.classifiedAdTab);
      await expect(page.locator('[name="contactName"]')).toBeVisible();
    });

    test('should persist form data when switching tabs', async ({ page, testJobAd }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await page.fill('[name="title"]', testJobAd.title);
      await page.fill('[name="description"]', testJobAd.description);
      
      await page.click(SELECTORS.classifiedAdTab);
      await page.click(SELECTORS.jobAdTab);
      
      await expect(page.locator('[name="title"]')).toHaveValue(testJobAd.title);
    });
  });

  test.describe('Category & City Selection', () => {
    test('should load categories for job ad', async ({ page }) => {
      await loginUser(page, 'test@example.com', 'password123');
      await navigateToPostAd(page);
      await page.click(SELECTORS.jobAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      const categorySelect = page.locator('select[name="categorySlug"]');
      await expect(categorySelect).toBeVisible();
      const options = await categorySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });

    test('should load categories for classified ad', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      const categorySelect = page.locator('select[name="categorySlug"]');
      await expect(categorySelect).toBeVisible();
      const options = await categorySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });

    test('should load cities', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      const citySelect = page.locator('select[name="citySlug"]');
      await expect(citySelect).toBeVisible();
      const options = await citySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });
  });

  test.describe('Price Types', () => {
    test('should show price amount field for fixed price', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await page.selectOption('select[name="priceType"]', 'fixed');
      await expect(page.locator('[name="priceAmount"]')).toBeVisible();
    });

    test('should hide price amount field for free price', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await page.selectOption('select[name="priceType"]', 'free');
      await expect(page.locator('[name="priceAmount"]')).toBeHidden();
    });

    test('should hide price amount field for negotiable price', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await page.selectOption('select[name="priceType"]', 'negotiable');
      await expect(page.locator('[name="priceAmount"]')).toBeHidden();
    });

    test('should hide price amount field for monthly price', async ({ page }) => {
      await navigateToPostAd(page);
      await page.click(SELECTORS.classifiedAdTab);
      await page.waitForSelector('#title, [name="title"]');
      
      await page.selectOption('select[name="priceType"]', 'monthly');
      await expect(page.locator('[name="priceAmount"]')).toBeHidden();
    });
  });
});