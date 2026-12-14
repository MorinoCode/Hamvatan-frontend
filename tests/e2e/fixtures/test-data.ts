/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type, react-hooks/rules-of-hooks */
import { test as base } from '@playwright/test';

interface TestDataFixtures {
  testUser: TestUser;
  testJobAd: TestJobAd;
  testClassifiedAd: TestClassifiedAd;
  testBusiness: TestBusiness;
  testNewsArticle: TestNewsArticle;
}

export const test = base.extend<TestDataFixtures>({
  testUser: async (_fixtures, use) => {
    const timestamp = Date.now();
    const user: TestUser = {
      displayName: `Test User ${timestamp}`,
      email: `test${timestamp}@example.com`,
      password: 'TestPass123!',
    };
    await use(user);
  },

  testJobAd: async (_fixtures, use) => {
    const timestamp = Date.now();
    const jobAd: TestJobAd = {
      title: `Test Job ${timestamp}`,
      description: 'This is a test job description. We are looking for a skilled developer.',
      categorySlug: 'software-development',
      citySlug: 'stockholm',
      companyName: 'Test Company',
      employmentType: 'full-time',
      contactEmail: `jobs${timestamp}@example.com`,
      applyUrl: 'https://example.com/apply',
      salaryMin: '50000',
      salaryMax: '80000',
    };
    await use(jobAd);
  },

  testClassifiedAd: async (_fixtures, use) => {
    const timestamp = Date.now();
    const classified: TestClassifiedAd = {
      title: `Test Classified ${timestamp}`,
      description: 'This is a test classified ad description.',
      categorySlug: 'electronics',
      citySlug: 'stockholm',
      priceType: 'fixed',
      priceAmount: '1000',
      contactName: 'John Doe',
      contactEmail: `classified${timestamp}@example.com`,
      contactPhone: '0701234567',
    };
    await use(classified);
  },

  testBusiness: async (_fixtures, use) => {
    const timestamp = Date.now();
    const business: TestBusiness = {
      name: `Test Business ${timestamp}`,
      description: 'This is a test business description.',
      categorySlug: 'restaurant',
      citySlug: 'stockholm',
      address: 'Test Street 123',
      phone: '0812345678',
      email: `business${timestamp}@example.com`,
      website: 'https://example.com',
    };
    await use(business);
  },

  testNewsArticle: async (_fixtures, use) => {
    const timestamp = Date.now();
    const article: TestNewsArticle = {
      title: `Test News Article ${timestamp}`,
      slug: `test-news-${timestamp}`,
      excerpt: 'This is a test news excerpt.',
      content: 'This is the full content of the test news article.',
      categorySlug: 'general',
      coverImage: '/images/og-default.png',
    };
    await use(article);
  },
});

export const expect = test.expect;

export interface TestUser {
  displayName: string;
  email: string;
  password: string;
}

export interface TestJobAd {
  title: string;
  description: string;
  categorySlug: string;
  citySlug: string;
  companyName: string;
  employmentType: string;
  contactEmail: string;
  applyUrl: string;
  salaryMin: string;
  salaryMax: string;
}

export interface TestClassifiedAd {
  title: string;
  description: string;
  categorySlug: string;
  citySlug: string;
  priceType: 'fixed' | 'negotiable' | 'free' | 'monthly';
  priceAmount: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
}

export interface TestBusiness {
  name: string;
  description: string;
  categorySlug: string;
  citySlug: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export interface TestNewsArticle {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  categorySlug: string;
  coverImage: string;
}

export function generateUniqueEmail(prefix: string = 'test'): string {
  return `${prefix}${Date.now()}@example.com`;
}

export function generateUniqueTitle(prefix: string = 'Test'): string {
  return `${prefix} ${Date.now()}`;
}