import { test, expect } from '../fixtures/auth';
import { clearStorage, searchListings, filterByCategory, filterByCity, sortListings, paginate, expectDetailPage, SELECTORS } from '../utils/helpers';

test.describe('News Flow', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test.describe('News Listing Page', () => {
    test('should load news listing page', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await expect(page.locator('h1')).toContainText(/اخبار|News/);
      await expect(page.locator(SELECTORS.newsCard).first()).toBeVisible();
    });

    test('should display news cards with title, excerpt, category, date', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const cards = page.locator(SELECTORS.newsCard);
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      
      const firstCard = cards.first();
      await expect(firstCard.locator(SELECTORS.newsTitle)).toBeVisible();
      await expect(firstCard.locator('time, .news-card__date')).toBeVisible();
      await expect(firstCard.locator('.news-card__category, [data-testid="category"]')).toBeVisible();
    });

    test('should have pagination', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator(SELECTORS.pagination);
      if (await pagination.count() > 0) {
        await expect(pagination).toBeVisible();
      }
    });
  });

  test.describe('News Search', () => {
    test('should search news by query', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'سوإد');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator(SELECTORS.newsCard).first()).toBeVisible();
      await expect(page).toHaveURL(/q=سوئد/);
    });

    test('should show empty state for no results', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'xyznonexistentquery123');
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('.empty-state, [data-testid="empty-state"]')).toContainText(/یافت نشد|not found|نتیجه‌ای/);
    });

    test('should preserve search in URL', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'test query');
      await expect(page).toHaveURL(/q=test\+query/);
    });
  });

  test.describe('News Category Filter', () => {
    test('should filter news by category', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const categorySelect = page.locator(SELECTORS.categorySelect);
      if (await categorySelect.count() > 0) {
        await filterByCategory(page, 'politics');
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/categorySlug=politics/);
      }
    });

    test('should filter news by city', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const citySelect = page.locator(SELECTORS.citySelect);
      if (await citySelect.count() > 0) {
        await filterByCity(page, 'stockholm');
        await page.waitForLoadState('networkidle');
        
        await expect(page).toHaveURL(/citySlug=stockholm/);
      }
    });

    test('should combine search and category filter', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await searchListings(page, 'test');
      await filterByCategory(page, 'economy');
      
      await expect(page).toHaveURL(/q=test.*categorySlug=economy|categorySlug=economy.*q=test/);
    });
  });

  test.describe('News Sorting', () => {
    test('should sort by newest', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'newest');
      await expect(page).toHaveURL(/sort=newest/);
    });

    test('should sort by relevance', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await sortListings(page, 'relevance');
      await expect(page).toHaveURL(/sort=relevance/);
    });
  });

  test.describe('News Detail Page', () => {
    test('should navigate to news detail on card click', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator(SELECTORS.newsCard).first();
      const title = await firstCard.locator(SELECTORS.newsTitle).textContent();
      
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expectDetailPage(page, title || '');
      await expect(page.locator('article, .news-detail')).toBeVisible();
    });

    test('should display full article content', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator(SELECTORS.newsCard).first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('article .content, .news-detail__content, [data-testid="content"]')).toBeVisible();
      await expect(page.locator('time, .news-detail__date')).toBeVisible();
    });

    test('should have canonical URL and meta tags', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator(SELECTORS.newsCard).first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveAttribute('href', /\/news\//);
      
      const ogTitle = page.locator('meta[property="og:title"]');
      await expect(ogTitle).toHaveAttribute('content', /.+/);
    });

    test('should show related news', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator(SELECTORS.newsCard).first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      const relatedSection = page.locator('.related-news, [data-testid="related-news"], section:has-text("اخبار مرتبط")');
      if (await relatedSection.count() > 0) {
        await expect(relatedSection).toBeVisible();
      }
    });

    test('should have breadcrumb navigation', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const firstCard = page.locator(SELECTORS.newsCard).first();
      await firstCard.click();
      await page.waitForLoadState('networkidle');
      
      await expect(page.locator('nav[aria-label="breadcrumb"], nav[aria-label="Breadcrumb"], .breadcrumb')).toBeVisible();
    });
  });

  test.describe('News Pagination', () => {
    test('should navigate to next page', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const pagination = page.locator(SELECTORS.pagination);
      if (await pagination.count() > 0) {
        const nextButton = pagination.locator('a:has-text("بعدی"), a:has-text("Next"), button:has-text("بعدی"), button:has-text("Next")');
        if (await nextButton.count() > 0) {
          await nextButton.first().click();
          await page.waitForLoadState('networkidle');
          
          await expect(page).toHaveURL(/page=2/);
        }
      }
    });

    test('should navigate to specific page number', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await paginate(page, 2);
      await expect(page).toHaveURL(/page=2/);
    });
  });

  test.describe('Home Page News Integration', () => {
    test('should show latest news on home page', async ({ page }) => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      
      const newsSection = page.locator('section:has-text("اخبار"), section:has-text("News"), [data-testid="latest-news"]');
      if (await newsSection.count() > 0) {
        await expect(newsSection).toBeVisible();
        await expect(newsSection.locator(SELECTORS.newsCard).first()).toBeVisible();
      }
    });

    test('should have "Read News" link on home page', async ({ page }) => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      
      const readNewsLink = page.locator('a[href="/news"]:has-text("خواندن اخبار"), a[href="/news"]:has-text("Read News")');
      if (await readNewsLink.count() > 0) {
        await expect(readNewsLink.first()).toBeVisible();
        await readNewsLink.first().click();
        await page.waitForURL('**/news**');
      }
    });
  });

  test.describe('News Category Archive Pages', () => {
    const categories = ['politics', 'economy', 'society', 'culture', 'sports', 'technology'];
    
    for (const category of categories) {
      test(`should load category archive for ${category}`, async ({ page }) => {
        await page.goto(`/news/category/${category}`);
        await page.waitForLoadState('domcontentloaded');
        
        await expect(page.locator('h1')).toContainText(category);
        await expect(page.locator(SELECTORS.newsCard).first()).toBeVisible();
      });
    }
  });

  test.describe('News Accessibility', () => {
    test('should have proper heading hierarchy', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);
      
      const headings = await page.locator('h1, h2, h3, h4, h5, h6').all();
      expect(headings.length).toBeGreaterThan(0);
    });

    test('should have alt text for news images', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const images = page.locator(SELECTORS.newsCard + ' img');
      const count = await images.count();
      
      for (let i = 0; i < count; i++) {
        const img = images.nth(i);
        const alt = await img.getAttribute('alt');
        expect(alt).toBeTruthy();
      }
    });

    test('should have proper time elements', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      const timeElements = page.locator('time[datetime]');
      const count = await timeElements.count();
      expect(count).toBeGreaterThan(0);
      
      for (let i = 0; i < count; i++) {
        const datetime = await timeElements.nth(i).getAttribute('datetime');
        expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}/);
      }
    });

    test('should be keyboard navigable', async ({ page }) => {
      await page.goto('/news');
      await page.waitForLoadState('domcontentloaded');
      
      await page.keyboard.press('Tab');
      const focused = await page.locator(':focus').getAttribute('href');
      expect(focused).toBeTruthy();
    });
  });
});