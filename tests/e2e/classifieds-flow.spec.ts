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

test.describe('Classifieds Flow', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('Classifieds Listing Page', () => {
    test('should load classifieds listing page', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/آگهی‌های متفرقه|Classifieds/);
      await expect(page.locator('.listing-card, [data-testid="listing-card"], article.listing').first()).toBeVisible();
    });

    test('should display classified cards with title, price, location, image', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const cards = page.locator('.listing-card, [data-testid="listing-card"], article.listing');
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      
      const firstCard = cards.first();
      await expect(firstCard.locator('.listing-card__title, [data-testid="listing-title"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__price, [data-testid="price"]')).toBeVisible();
      await expect(firstCard.locator('.listing-card__location, [data-testid="location"]')).toBeVisible();
    });

    test('should have category filter', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const categorySelect = page.locator(SELECTORS.categorySelect);
      await expect(categorySelect).toBeVisible();
      const options = await categorySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });

    test('should have city filter', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const citySelect = page.locator(SELECTORS.citySelect);
      await expect(citySelect).toBeVisible();
      const options = await citySelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
    });
  });

  test.describe('Classifieds Search', () => {
    test('should search classifieds by query', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'موبایل');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      await expect(page).toHaveURL(/q=موبایل/);
    });

    test('should show empty state for no results', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'xyznonexistentquery123');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.empty-state, [data-testid="empty-state"]')).toContainText(/یافت نشد|not found/);
    });
  });

  test.describe('Classifieds Filtering', () => {
    test('should filter classifieds by category', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCategory(page, 'electronics');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/categorySlug=electronics/);
    });

    test('should filter classifieds by city', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCity(page, 'stockholm');
      await page.waitForLoadState('networkidle');
      
      await expect(page).toHaveURL(/citySlug=stockholm/);
    });

    test('should combine category and city filters', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await filterByCategory(page, 'electronics');
      await filterByCity(page, 'stockholm');
      
      await expect(page).toHaveURL(/categorySlug=electronics.*citySlug=stockholm|citySlug=stockholm.*categorySlug=electronics/);
    });
  });

  test.describe('Classifieds Sorting', () => {
    test('should sort by newest', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'newest');
      await expect(page).toHaveURL(/sort=newest/);
    });

    test('should sort by price ascending', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'price_asc');
      await expect(page).toHaveURL(/sort=price_asc/);
    });

    test('should sort by price descending', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'price_desc');
      await expect(page).toHaveURL(/sort=price_desc/);
    });
  });

  test.describe('Classifieds Pagination', () => {
    test('should paginate through classified listings', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator(SELECTORS.pagination);
      if (await pagination.count() > 0) {
        await paginate(page, 2);
        await expect(page).toHaveURL(/page=2/);
      }
    });
  });

  test.describe('Classified Detail Page', () => {
    test('should navigate to classified detail on card click', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      const title = await firstCard.locator('.listing-card__title, [data-testid="listing-title"]').textContent();
      
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expectDetailPage(page, title || '');
      await expect(page.locator('article, .classified-detail')).toBeVisible();
    });

    test('should display full description', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.classified-detail__description, [data-testid="description"], article .content')).toBeVisible();
    });

    test('should show price with correct formatting', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.classified-detail__price, [data-testid="price"]')).toBeVisible();
    });

    test('should show contact information', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.classified-detail__contact, [data-testid="contact"]')).toBeVisible();
      
      const phoneLink = page.locator('a[href^="tel:"]');
      if (await phoneLink.count() > 0) {
        await expect(phoneLink.first()).toBeVisible();
      }
      
      const emailLink = page.locator('a[href^="mailto:"]');
      if (await emailLink.count() > 0) {
        await expect(emailLink.first()).toBeVisible();
      }
    });

    test('should encode contact info in links', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const phoneLink = page.locator('a[href^="tel:"]').first();
      if (await phoneLink.count() > 0) {
        const href = await phoneLink.getAttribute('href');
        expect(href).toMatch(/^tel:%2B|^tel:0/);
      }
    });

    test('should display images with lazy loading', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const images = page.locator('.classified-detail__images img, [data-testid="image"]');
      const count = await images.count();
      
      if (count > 0) {
        for (let i = 0; i < count; i++) {
          const img = images.nth(i);
          await expect(img).toHaveAttribute('loading', 'lazy');
          await expect(img).toHaveAttribute('decoding', 'async');
        }
      }
    });

    test('should have canonical URL and structured data', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveAttribute('href', /\/classifieds\//);
      
      const jsonLd = page.locator('script[type="application/ld+json"]');
      await expect(jsonLd).toHaveCount({ gte: 1 });
    });

    test('should have breadcrumb navigation', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('nav[aria-label="breadcrumb"], nav[aria-label="Breadcrumb"], .breadcrumb')).toBeVisible();
    });

    test('should show report button', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator('.listing-card, [data-testid="listing-card"], article.listing').first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const reportButton = page.locator('button:has-text("گزارش"), button:has-text("Report"), button[data-testid="report"]');
      await expect(reportButton.first()).toBeVisible();
    });
  });

  test.describe('Classified Category Archive Pages', () => {
    const categories = ['electronics', 'vehicles', 'real-estate', 'home-garden', 'fashion', 'sports', 'pets'];
    
    for (const category of categories) {
      test(`should load category archive for ${category}`, async ({ page }) => {
        await page.goto(`/classifieds/category/${category}`);
        await page.waitForLoadState('domcontentloaded');
        
        await expect(page.locator('h1')).toContainText(category);
        await expect(page.locator('.listing-card, [data-testid="listing-card"]').first()).toBeVisible();
      });
    }
  });

  test.describe('Price Type Display', () => {
    test('should show "Free" for free price type', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const freeCard = page.locator('.listing-card:has-text("رایگان"), .listing-card:has-text("Free")').first();
      if (await freeCard.count() > 0) {
        await expect(freeCard.locator('.listing-card__price, [data-testid="price"]')).toContainText(/رایگان|Free/);
      }
    });

    test('should show "Negotiable" for negotiable price type', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const negCard = page.locator('.listing-card:has-text("مذاکره"), .listing-card:has-text("Negotiable")').first();
      if (await negCard.count() > 0) {
        await expect(negCard.locator('.listing-card__price, [data-testid="price"]')).toContainText(/مذاکره|Negotiable/);
      }
    });

    test('should show monthly price for monthly type', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const monthlyCard = page.locator('.listing-card:has-text("ماهانه"), .listing-card:has-text("monthly")').first();
      if (await monthlyCard.count() > 0) {
        await expect(monthlyCard.locator('.listing-card__price, [data-testid="price"]')).toContainText(/ماهانه|monthly/);
      }
    });
  });

  test.describe('Classifieds Accessibility', () => {
    test('should have proper heading hierarchy', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);
    });

    test('should have proper form labels for filters', async ({ page }) => {
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      const categoryLabel = page.locator('label[for="categorySlug"]');
      await expect(categoryLabel).toBeVisible();
      
      const cityLabel = page.locator('label[for="citySlug"]');
      await expect(cityLabel).toBeVisible();
    });

    test('should have alt text for images', async ({ page }) => {
      await page.goto('/classifieds');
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
      await page.goto('/classifieds');
      await page.waitForLoadState('domcontentloaded');
      
      await page.keyboard.press('Tab');
      const focused = await page.locator(':focus').getAttribute('href');
      expect(focused).toBeTruthy();
    });
  });
});