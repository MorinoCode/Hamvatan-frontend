import { test, expect } from '../fixtures/auth';
import { clearStorage } from '../utils/helpers';

test.describe('Authentication Flows', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Login', () => {
    test('should login with valid credentials', async ({ loginPage }) => {
      await loginPage.login('test@example.com', 'password123');
      await expect(loginPage.page).toHaveURL('/');
      await expect(loginPage.page.locator('header')).toBeVisible();
    });

    test('should show error for invalid credentials', async ({ loginPage }) => {
      await loginPage.login('wrong@example.com', 'wrongpassword');
      await loginPage.expectError(/نامعتبر|invalid|اشتباه/);
    });

    test('should show error for empty email', async ({ loginPage }) => {
      await loginPage.login('', 'password123');
      await loginPage.expectError(/ایمیل|email|ضروری/);
    });

    test('should show error for empty password', async ({ loginPage }) => {
      await loginPage.login('test@example.com', '');
      await loginPage.expectError(/رمز|password|ضروری/);
    });

    test('should redirect to intended page after login', async ({ page }) => {
      await page.goto('/post-ad');
      await page.waitForURL('**/login**');
      await page.fill('[name="email"]', 'test@example.com');
      await page.fill('[name="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('**/post-ad**');
    });
  });

  test.describe('Signup', () => {
    test('should signup with valid data', async ({ signupPage }) => {
      const timestamp = Date.now();
      const email = `test${timestamp}@example.com`;
      await signupPage.signup('Test User', email, 'TestPass123!');
      await expect(signupPage.page).toHaveURL('/');
    });

    test('should validate password strength', async ({ signupPage }) => {
      await signupPage.signup('Test User', 'test@example.com', 'weak');
      await signupPage.expectError(/حداقل|at least|۱۰/);
    });

    test('should validate email format', async ({ signupPage }) => {
      await signupPage.signup('Test User', 'invalid-email', 'TestPass123!');
      await signupPage.expectError(/ایمیل|email|فرمت|format/);
    });

    test('should validate confirm password match', async ({ signupPage }) => {
      await signupPage.signup('Test User', 'test@example.com', 'TestPass123!');
      await signupPage.page.fill('[name="confirmPassword"]', 'DifferentPass123!');
      await signupPage.page.click('button[type="submit"]');
      await signupPage.expectError(/تطابق|match|یکسان/);
    });

    test('should require display name', async ({ signupPage }) => {
      await signupPage.signup('', 'test@example.com', 'TestPass123!');
      await signupPage.expectError(/نام|display|ضروری/);
    });
  });

  test.describe('Password Reset', () => {
    test('should request password reset', async ({ page }) => {
      await page.goto('/forgot-password');
      await page.waitForLoadState('domcontentloaded');
      await page.fill('[name="email"]', 'test@example.com');
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/ارسال|sent|ایمیل/);
    });

    test('should show error for non-existent email', async ({ page }) => {
      await page.goto('/forgot-password');
      await page.waitForLoadState('domcontentloaded');
      await page.fill('[name="email"]', 'nonexistent@example.com');
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/یافت نشد|not found|موجود نیست/);
    });
  });

  test.describe('2FA Flow', () => {
    test('should navigate to 2FA setup from account page', async ({ authenticatedPage }) => {
      await authenticatedPage.goto('/account');
      await authenticatedPage.waitForLoadState('domcontentloaded');
      const setupButton = authenticatedPage.locator('button:has-text("تنظیم 2FA"), button:has-text("Setup 2FA")');
      if (await setupButton.count() > 0) {
        await setupButton.click();
        await authenticatedPage.waitForSelector('[data-qr-code], img[alt*="QR"], canvas');
      }
    });

    test('should show 2FA verification page after login with 2FA enabled', async ({ page }) => {
      await page.goto('/login');
      await page.waitForLoadState('domcontentloaded');
      await page.fill('[name="email"]', '2fa@example.com');
      await page.fill('[name="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('**/2fa/verify**');
      await expect(page.locator('[name="code"]')).toBeVisible();
    });
  });

  test.describe('Logout', () => {
    test('should logout successfully', async ({ authenticatedPage }) => {
      await authenticatedPage.click('[data-testid="user-menu"], button:has-text("منو"), button:has-text("Menu")');
      await authenticatedPage.click('button:has-text("خروج"), button:has-text("Logout")');
      await authenticatedPage.waitForURL('**/');
      await expect(authenticatedPage.locator('a[href="/login"]')).toBeVisible();
    });
  });

  test.describe('Protected Routes', () => {
    test('should redirect to login for /post-ad', async ({ page }) => {
      await page.goto('/post-ad');
      await page.waitForURL('**/login**');
    });

    test('should redirect to login for /account', async ({ page }) => {
      await page.goto('/account');
      await page.waitForURL('**/login**');
    });

    test('should redirect to login for /saved-searches', async ({ page }) => {
      await page.goto('/saved-searches');
      await page.waitForURL('**/login**');
    });
  });

  test.describe('Public Routes Accessible', () => {
    const publicRoutes = ['/', '/news', '/jobs', '/classifieds', '/businesses', '/login', '/signup', '/forgot-password'];

    for (const route of publicRoutes) {
      test(`should access ${route} without login`, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        await expect(page.locator('main, body')).toBeVisible();
      });
    }
  });
});

test.describe('Auth State Persistence', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test('should persist login after page reload', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/');
    
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    
    await expect(page.locator('[data-testid="user-menu"], button:has-text("منو"), button:has-text("Menu")')).toBeVisible();
  });

  test('should clear auth on logout', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/');
    
    await page.click('[data-testid="user-menu"], button:has-text("منو"), button:has-text("Menu")');
    await page.click('button:has-text("خروج"), button:has-text("Logout")');
    await page.waitForURL('**/');
    
    await page.goto('/account');
    await page.waitForURL('**/login**');
  });
});