/* eslint-disable @typescript-eslint/no-unused-vars, react-hooks/rules-of-hooks */
import { test as base, type Page } from '@playwright/test';

interface AuthFixtures {
  loginPage: LoginPage;
  signupPage: SignupPage;
  authenticatedPage: Page;
}

export const test = base.extend<AuthFixtures>({
  loginPage: async ({ page }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await use(loginPage);
  },

  signupPage: async ({ page }, use) => {
    const signupPage = new SignupPage(page);
    await signupPage.goto();
    await use(signupPage);
  },

  authenticatedPage: async ({ page }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('test@example.com', 'password123');
    await page.waitForURL('**/');
    await use(page);
  },
});

export const expect = test.expect;

export class LoginPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/login');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async login(email: string, password: string) {
    await this.page.fill('[name="email"]', email);
    await this.page.fill('[name="password"]', password);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async loginWith2FA(email: string, password: string, totpCode: string) {
    await this.login(email, password);
    await this.page.waitForURL('**/2fa/verify**');
    await this.page.fill('[name="code"]', totpCode);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async expectError(message: string) {
    await expect(this.page.locator('.form-alert, [role="alert"]')).toContainText(message);
  }

  get emailInput() {
    return this.page.locator('[name="email"]');
  }

  get passwordInput() {
    return this.page.locator('[name="password"]');
  }

  get submitButton() {
    return this.page.locator('button[type="submit"]');
  }
}

export class SignupPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/signup');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async signup(displayName: string, email: string, password: string) {
    await this.page.fill('[name="displayName"]', displayName);
    await this.page.fill('[name="email"]', email);
    await this.page.fill('[name="password"]', password);
    await this.page.fill('[name="confirmPassword"]', password);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async expectError(message: string) {
    await expect(this.page.locator('.form-alert, [role="alert"], .form-field__error')).toContainText(message);
  }

  get displayNameInput() {
    return this.page.locator('[name="displayName"]');
  }

  get emailInput() {
    return this.page.locator('[name="email"]');
  }

  get passwordInput() {
    return this.page.locator('[name="password"]');
  }

  get confirmPasswordInput() {
    return this.page.locator('[name="confirmPassword"]');
  }

  get submitButton() {
    return this.page.locator('button[type="submit"]');
  }
}

export class ForgotPasswordPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/forgot-password');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async requestReset(email: string) {
    await this.page.fill('[name="email"]', email);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async expectSuccess(message: string) {
    await expect(this.page.locator('.form-alert, [role="alert"]')).toContainText(message);
  }

  get emailInput() {
    return this.page.locator('[name="email"]');
  }

  get submitButton() {
    return this.page.locator('button[type="submit"]');
  }
}

export class ResetPasswordPage {
  constructor(private page: Page) {}

  async goto(token: string) {
    await this.page.goto(`/reset-password?token=${token}`);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async reset(password: string) {
    await this.page.fill('[name="password"]', password);
    await this.page.fill('[name="confirmPassword"]', password);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  get passwordInput() {
    return this.page.locator('[name="password"]');
  }

  get confirmPasswordInput() {
    return this.page.locator('[name="confirmPassword"]');
  }

  get submitButton() {
    return this.page.locator('button[type="submit"]');
  }
}

export class TwoFAPage {
  constructor(private page: Page) {}

  async setup() {
    await this.page.goto('/account');
    await this.page.waitForLoadState('domcontentloaded');
    await this.page.click('button:has-text("تنظیم 2FA"), button:has-text("Setup 2FA")');
    await this.page.waitForSelector('[data-qr-code], img[alt*="QR"], canvas');
  }

  async verify(code: string) {
    await this.page.fill('[name="code"]', code);
    await this.page.click('button[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async disable(password: string, code: string) {
    await this.page.fill('[name="password"]', password);
    await this.page.fill('[name="code"]', code);
    await this.page.click('button:has-text("غیرفعال"), button:has-text("Disable")');
    await this.page.waitForLoadState('networkidle');
  }
}