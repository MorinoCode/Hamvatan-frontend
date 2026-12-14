import { test, expect } from '../fixtures/auth';
import { clearStorage, searchListings, filterByCategory, filterByCity, paginate, expectDetailPage, SELECTORS } from '../utils/helpers';

test.describe('Business Flow', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Business Directory Listing', () => {
    test('should load business directory page', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/کسب‌وکارها|Businesses/);
      await expect(page.locator('.listing-card, [data-testid="listing-card"], article.listing').first()).toBeVisible();
    });

    test('should display business cards with name, category, location, logo', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const cards = page.locator('.listing-card, [data-testid="listing-card"], article.listing');
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      
      const firstCard = cards.first();
      await expect(firstCard.locator('.listing-card__title, [data-testid="listing-title"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__category, [data-testid="category"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__location, [data-testid="location"]')).toBeVisible();
    });

    test('should have category filter', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const categorySelect = page.locator(SELECTORS.categorySelect);
      await expect(categorySelect).toBeVisible();
      const options = await categorySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });

    test('should have city filter', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const citySelect = page.locator(SELECTORS.citySelect);
      await expect(citySelect).toBeVisible();
      const options = await citySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });
  });

  test.describe('Business Search', () => {
    test('should search businesses by query', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'رستوران');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      await expect(page).toHaveURL(/q=رستوران/);
    });

    test('should show empty state for no results', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'xyznonexistentquery123');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.empty-state, [data-testid="empty-state"]')).toContainText(/یافت نشد|not found/);
    });
  });

  test.describe('Business Filtering', () => {
    test('should filter businesses by category', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCategory(page, 'restaurant');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/categorySlug=restaurant/);
    });

    test('should filter businesses by city', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCity(page, 'stockholm');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/citySlug=stockholm/);
    });
  });

  test.describe('Business Pagination', () => {
    test('should paginate through business listings', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator(SELECTORS.pagination);
      if (await pagination.count() > 0) {
        await paginate(page, 2);
        await expect(page).toHaveURL(/page=2/);
      }
    });
  });

  test.describe('Business Detail Page', () => {
    test('should navigate to business detail on card click', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      const title = await firstCard.locator('.listing-card__title, [data-testid="listing-title"]').textContent();
      
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expectDetailPage(page, title || '');
      await expect(page.locator('article, .business-detail')).toBeVisible();
    });

    test('should display business description', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.business-detail__description, [data-testid="description"], article .content')).toBeVisible();
    });

    test('should show contact information', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.business-detail__contact, [data-testid="contact"]')).toBeVisible();
      
      const phoneLink = page.locator('a[href^="tel:"]');
      if (await phoneLink.count() > 0) {
        await expect(phoneLink.first()).toBeVisible();
      }
      
      const emailLink = page.locator('a[href^="mailto:"]');
      if (await emailLink.count() > 0) {
        await expect(emailLink.first()).toBeVisible();
      }
      
      const websiteLink = page.locator('a[href^="http"]:has-text("وب‌سایت"), a[href^="http"]:has-text("Website")');
      if (await websiteLink.count() > 0) {
        await expect(websiteLink.first()).toBeVisible();
      }
    });

    test('should show address with map link', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.business-detail__address, [data-testid="address"]')).toBeVisible();
    });

    test('should display business logo', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const logo = page.locator('.business-detail__logo img, [data-testid="logo"]');
      if (await logo.count() > 0) {
        await expect(logo.first()).toBeVisible();
        await expect(logo.first()).toHaveAttribute('alt', /.+/);
      }
    });

    test('should have canonical URL and structured data', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveAttribute('href', /\/businesses\//);
      
      const jsonLd = page.locator('script[type="application/ld+json"]');
      await expect(jsonLd).toHaveCount({ gte: 1 });
    });

    test('should have breadcrumb navigation', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('nav[aria-label="breadcrumb"], nav[aria-label="Breadcrumb"], .breadcrumb')).toBeVisible();
    });
  });

  test.describe('Business Category Archive Pages', () => {
    const categories = ['restaurant', 'shop', 'service', 'health', 'education', 'automotive', 'beauty'];
    
    for (const category of categories) {
      test(`should load category archive for ${category}`, async ({ page }) => {
        await page.goto(`/businesses/category/${category}`);
        await page.waitForLoadState('domcontentloaded');
        
        await expect(page.locator('h1')).toContainText(category);
        await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      });
    }
  });

  test.describe('Business Accessibility', () => {
    test('should have proper heading hierarchy', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);
    });

    test('should have proper form labels for filters', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const categoryLabel = page.locator('label[for="categorySlug"]');
      await expect(categoryLabel).toBeVisible();
      
      const cityLabel = page.locator('label[for="citySlug"]');
      await expect(cityLabel).toBeVisible();
    });

    test('should have alt text for business logos', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      const images = page.locator('.listing-card img');
      const count = await images.count();
      
      for (let i = 0; i < count; i++) {
        const img = images.nth(i);
        const alt = await img.getAttribute('alt');
        expect(alt).toBeTruthy();
      }
    });

    test('should be keyboard navigable', async ({ page }) => {
      await page.goto('/businesses');
      await page.waitForLoadState('domcontentloaded');
      
      await page.keyboard.press('Tab');
      const focused = await page.locator(':focus').getAttribute('href');
      expect(focused).toBeTruthy();
    });
  });
});