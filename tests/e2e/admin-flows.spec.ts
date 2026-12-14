import { test, expect } from '../fixtures/auth';
import { clearStorage } from '../utils/helpers';

test.describe('Admin Flows', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Admin Login', () => {
    test('should access admin login page', async ({ page }) => {
      await page.goto('/admin/login');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/ورود|Login/);
      await expect(page.locator('[name="email"]')).toBeVisible();
      await expect(page.locator('[name="password"]')).toBeVisible();
    });

    test('should login as admin', async ({ page }) => {
      await page.goto('/admin/login');
      await page.waitForLoadState('domcontentloaded');
      
      await page.fill('[name="email"]', 'admin@example.com');
      await page.fill('[name="password"]', 'adminpassword123');
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/\/admin/);
      await expect(page.locator('header, nav')).toBeVisible();
    });

    test('should reject non-admin user', async ({ page }) => {
      await page.goto('/admin/login');
      await page.waitForLoadState('domcontentloaded');
      
      await page.fill('[name="email"]', 'test@example.com');
      await page.fill('[name="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/دسترسی|access|مجاز|admin/);
    });
  });

  test.describe('Admin Dashboard', () => {
    test('should show admin dashboard after login', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/داشبورد|Dashboard/);
      await expect(page.locator('[data-testid="stats"], .admin-stats')).toBeVisible();
    });

    test('should show navigation menu', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('nav[aria-label="admin"], .admin-nav')).toBeVisible();
      await expect(page.locator('a[href="/admin/users"]')).toBeVisible();
      await expect(page.locator('a[href="/admin/listings"]')).toBeVisible();
      await expect(page.locator('a[href="/admin/reports"]')).toBeVisible();
    });
  });

  test.describe('User Management', () => {
    test('should list users', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/کاربران|Users/);
      await expect(page.locator('table, [data-testid="user-table"]')).toBeVisible();
    });

    test('should show user details', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="user-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.user-detail, [data-testid="user-detail"]')).toBeVisible();
        await expect(page.locator('.user-detail__email, [data-testid="email"]')).toBeVisible();
        await expect(page.locator('.user-detail__role, [data-testid="role"]')).toBeVisible();
      }
    });

    test('should promote user to moderator', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="user-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("مدرّب"), button:has-text("Promote")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/مدرّب|promoted|تغییر/);
      }
    });

    test('should demote moderator to user', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const moderatorRow = page.locator('tbody tr:has-text("moderator"), [data-testid="user-row"]:has-text("moderator")').first();
      if (await moderatorRow.count() > 0) {
        await moderatorRow.locator('button:has-text("حذف مدرّب"), button:has-text("Demote")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/حذف|demoted|تغییر/);
      }
    });

    test('should suspend user', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="user-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("معلق"), button:has-text("Suspend")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/معلق|suspended/);
      }
    });

    test('should search users', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      await page.fill('input[name="q"], input[placeholder*="جست"], input[placeholder*="search"]', 'test');
      await page.press('input[name="q"], input[placeholder*="جست"], input[placeholder*="search"]', 'Enter');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/q=test/);
    });

    test('should paginate users', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator('nav[aria-label="صفحه‌بندی"], nav[aria-label="Pagination"]');
      if (await pagination.count() > 0) {
        await pagination.locator('a:has-text("2")').first().click();
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/page=2/);
      }
    });
  });

  test.describe('Listing Moderation', () => {
    test('should show pending listings queue', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/آگهی‌ها|Listings|مدرّب/);
      await expect(page.locator('table, [data-testid="listing-table"]')).toBeVisible();
    });

    test('should filter by status (pending/approved/rejected)', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const statusSelect = page.locator('select[name="status"]');
      if (await statusSelect.count() > 0) {
        await statusSelect.selectOption('pending');
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/status=pending/);
      }
    });

    test('should filter by type (job/classified/business)', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const typeSelect = page.locator('select[name="type"]');
      if (await typeSelect.count() > 0) {
        await typeSelect.selectOption('job');
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/type=job/);
      }
    });

    test('should approve listing', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const pendingRow = page.locator('tbody tr:has-text("در انتظار"), [data-testid="listing-row"]:has-text("pending")').first();
      if (await pendingRow.count() > 0) {
        await pendingRow.locator('button:has-text("تایید"), button:has-text("Approve")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/تایید|approved/);
      }
    });

    test('should reject listing with reason', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const pendingRow = page.locator('tbody tr:has-text("در انتظار"), [data-testid="listing-row"]:has-text("pending")').first();
      if (await pendingRow.count() > 0) {
        await pendingRow.locator('button:has-text("رد"), button:has-text("Reject")').click();
        await page.waitForLoadState('domcontentloaded');
        
        await page.fill('[name="reason"], textarea[name="reason"]', 'Test rejection reason');
        await page.click('button[type="submit"]:has-text("تایید"), button[type="submit"]:has-text("Confirm")');
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/رد|rejected/);
      }
    });

    test('should request more info', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const pendingRow = page.locator('tbody tr:has-text("در انتظار"), [data-testid="listing-row"]:has-text("pending")').first();
      if (await pendingRow.count() > 0) {
        await pendingRow.locator('button:has-text("اطلاعات بیشتر"), button:has-text("More Info")').click();
        await page.waitForLoadState('domcontentloaded');
        
        await page.fill('[name="message"], textarea[name="message"]', 'Please provide more details');
        await page.click('button[type="submit"]:has-text("ارسال"), button[type="submit"]:has-text("Send")');
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/ارسال|sent/);
      }
    });

    test('should bulk approve listings', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const checkboxes = page.locator('tbody input[type="checkbox"]');
      const count = await checkboxes.count();
      
      if (count > 1) {
        await checkboxes.nth(0).check();
        await checkboxes.nth(1).check();
        
        await page.click('button:has-text("تایید انتخاب‌ها"), button:has-text("Bulk Approve")');
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/تایید|approved/);
      }
    });

    test('should view listing details', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="listing-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.listing-detail, [data-testid="listing-detail"]')).toBeVisible();
        await expect(page.locator('.listing-detail__title, [data-testid="title"]')).toBeVisible();
        await expect(page.locator('.listing-detail__author, [data-testid="author"]')).toBeVisible();
      }
    });
  });

  test.describe('Content Reports', () => {
    test('should show reports queue', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/گزارش‌ها|Reports/);
      await expect(page.locator('table, [data-testid="report-table"]')).toBeVisible();
    });

    test('should filter reports by status', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      const statusSelect = page.locator('select[name="status"]');
      if (await statusSelect.count() > 0) {
        await statusSelect.selectOption('open');
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/status=open/);
      }
    });

    test('should dismiss report', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="report-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("رد"), button:has-text("Dismiss")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/رد|dismissed/);
      }
    });

    test('should warn user from report', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="report-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("هشدار"), button:has-text("Warn")').click();
        await page.waitForLoadState('domcontentloaded');
        
        await page.fill('[name="message"], textarea[name="message"]', 'Warning message');
        await page.click('button[type="submit"]:has-text("ارسال"), button[type="submit"]:has-text("Send")');
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/هشدار|warned/);
      }
    });

    test('should remove content from report', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="report-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("حذف محتوا"), button:has-text("Remove Content")').click();
        await page.waitForLoadState('domcontentloaded');
        
        await page.click('button[type="submit"]:has-text("تایید"), button[type="submit"]:has-text("Confirm")');
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.form-alert, [role="status"]')).toContainText(/حذف|removed/);
      }
    });

    test('should view reported content', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      const firstRow = page.locator('tbody tr, [data-testid="report-row"]').first();
      if (await firstRow.count() > 0) {
        await firstRow.locator('button:has-text("مشاهده"), button:has-text("View")').click();
        await page.waitForLoadState('networkidle');
        
        await expect(page.locator('.report-detail, [data-testid="report-detail"]')).toBeVisible();
      }
    });
  });

  test.describe('Admin Accessibility', () => {
    test('should have proper heading hierarchy', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin');
      await page.waitForLoadState('domcontentloaded');
      
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);
    });

    test('should have proper table headers', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      const headers = page.locator('table th, [role="columnheader"]');
      const count = await headers.count();
      expect(count).toBeGreaterThan(0);
    });

    test('should be keyboard navigable', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin');
      await page.waitForLoadState('domcontentloaded');
      
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      await expect(focused).toBeVisible();
    });

    test('should have proper form labels in modals', async ({ page }) => {
      await loginUser(page, 'admin@example.com', 'adminpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      const pendingRow = page.locator('tbody tr:has-text("در انتظار"), [data-testid="listing-row"]:has-text("pending")').first();
      if (await pendingRow.count() > 0) {
        await pendingRow.locator('button:has-text("رد"), button:has-text("Reject")').click();
        await page.waitForLoadState('domcontentloaded');
        
        const label = page.locator('label[for="reason"], label[for="message"]');
        await expect(label.first()).toBeVisible();
      }
    });
  });

  test.describe('Role-based Access Control', () => {
    test('should allow moderator access to listings', async ({ page }) => {
      await loginUser(page, 'moderator@example.com', 'modpassword123');
      await page.goto('/admin/listings');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/آگهی‌ها|Listings/);
    });

    test('should deny moderator access to users', async ({ page }) => {
      await loginUser(page, 'moderator@example.com', 'modpassword123');
      await page.goto('/admin/users');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/دسترسی|access|مجاز/);
    });

    test('should deny moderator access to reports', async ({ page }) => {
      await loginUser(page, 'moderator@example.com', 'modpassword123');
      await page.goto('/admin/reports');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('.form-alert, [role="alert"]')).toContainText(/دسترسی|access|مجاز/);
    });
  });
});