import { test, expect } from '../fixtures/auth';
import { 
  clearStorage, 
  searchListings, 
  filterByCategory, 
  filterByCity, 
  sortListings, 
  paginate, 
  expectDetailPage,
  SELECTORS 
} from '../utils/helpers';

test.describe('Jobs Flow', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Jobs Listing Page', () => {
    test('should load jobs listing page', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/آگهی‌های شغلی|Jobs/);
      await expect(page.locator('.listing-card, [data-testid="listing-card"], article.listing').first()).toBeVisible();
    });

    test('should display job cards with title, company, location, salary', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const cards = page.locator('.listing-card, [data-testid="listing-card"], article.listing');
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      
      const firstCard = cards.first();
      await expect(firstCard.locator('.listing-card__title, [data-testid="listing-title"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__company, [data-testid="company"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__location, [data-testid="location"]')).toBeVisible();
    });

    test('should have category filter', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const categorySelect = page.locator(SELECTORS.categorySelect);
      await expect(categorySelect).toBeVisible();
      const options = await categorySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });

    test('should have city filter', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const citySelect = page.locator(SELECTORS.citySelect);
      await expect(citySelect).toBeVisible();
      const options = await citySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });
  });

  test.describe('Jobs Search', () => {
    test('should search jobs by query', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'برنامه‌نویس');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      await expect(page).toHaveURL(/q=برنامه‌نویس/);
    });

    test('should show empty state for no results', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'xyznonexistentquery123');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.empty-state, [data-testid="empty-state"]')).toContainText(/یافت نشد|not found/);
    });
  });

  test.describe('Jobs Filtering', () => {
    test('should filter jobs by category', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCategory(page, 'software-development');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/categorySlug=software-development/);
    });

    test('should filter jobs by city', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCity(page, 'stockholm');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/citySlug=stockholm/);
    });

    test('should combine category and city filters', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCategory(page, 'software-development');
      await filterByCity(page, 'stockholm');
      
      await expect(page).toHaveURL(/categorySlug=software-development.*citySlug=stockholm|citySlug=stockholm.*categorySlug=software-development/);
    });
  });

  test.describe('Jobs Sorting', () => {
    test('should sort by newest', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'newest');
      await expect(page).toHaveURL(/sort=newest/);
    });

    test('should sort by salary ascending', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'price_asc');
      await expect(page).toHaveURL(/sort=price_asc/);
    });

    test('should sort by salary descending', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'price_desc');
      await expect(page).toHaveURL(/sort=price_desc/);
    });
  });

  test.describe('Jobs Pagination', () => {
    test('should paginate through job listings', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator(SELECTORS.pagination);
      if (await pagination.count() > 0) {
        await paginate(page, 2);
        await expect(page).toHaveURL(/page=2/);
      }
    });
  });

  test.describe('Job Detail Page', () => {
    test('should navigate to job detail on card click', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      const title = await firstCard.locator('.listing-card__title, [data-testid="listing-title"]').textContent();
      
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expectDetailPage(page, title || '');
      await expect(page.locator('article, .job-detail')).toBeVisible();
    });

    test('should display full job description', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.job-detail__description, [data-testid="description"], article .content')).toBeVisible();
    });

    test('should show company info', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.job-detail__company, [data-testid="company"]')).toBeVisible();
    });

    test('should show salary range', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.job-detail__salary, [data-testid="salary"], .listing-card__price')).toBeVisible();
    });

    test('should show employment type', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.job-detail__employment-type, [data-testid="employment-type"]')).toBeVisible();
    });

    test('should have apply button/link', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const applyButton = page.locator('a[href*="apply"], button:has-text("درخواست"), button:has-text("Apply"), a:has-text("درخواست"), a:has-text("Apply")');
      await expect(applyButton.first()).toBeVisible();
    });

    test('should have canonical URL and structured data', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveAttribute('href', /\/jobs\//);
      
      const jsonLd = page.locator('script[type="application/ld+json"]');
      await expect(jsonLd).toHaveCount({ gte: 1 });
    });

    test('should have breadcrumb navigation', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('nav[aria-label="breadcrumb"], nav[aria-label="Breadcrumb"], .breadcrumb')).toBeVisible();
    });
  });

  test.describe('Job Category Archive Pages', () => {
    const categories = ['software-development', 'design', 'marketing', 'sales', 'finance', 'healthcare', 'education'];
    
    for (const category of categories) {
      test(`should load category archive for ${category}`, async ({ page }) => {
        await page.goto(`/jobs/category/${category}`);
        await page.waitForLoadState('domcontentloaded');
        
        await expect(page.locator('h1')).toContainText(category);
        await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      });
    }
  });

  test.describe('Apply Flow', () => {
    test('should redirect to apply URL when clicking apply', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const applyLink = page.locator('a[href*="apply"], a:has-text("درخواست"), a:has-text("Apply")').first();
      if (await applyLink.count() > 0) {
        const href = await applyLink.getAttribute('href');
        expect(href).toBeTruthy();
        expect(href).toMatch(/^https?:\/\//);
      }
    });
  });

  test.describe('Jobs Accessibility', () => {
    test('should have proper heading hierarchy', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);
    });

    test('should have proper form labels for filters', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      const categoryLabel = page.locator('label[for="categorySlug"]');
      await expect(categoryLabel).toBeVisible();
      
      const cityLabel = page.locator('label[for="citySlug"]');
      await expect(cityLabel).toBeVisible();
    });

    test('should be keyboard navigable', async ({ page }) => {
      await page.goto('/jobs');
      await page.waitForLoadState('domcontentloaded');
      
      await page.keyboard.press('Tab');
      const focused = await page.locator(':focus').getAttribute('href');
      expect(focused).toBeTruthy();
    });
  });
});