'use strict';

class HomePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Navigation
    this.signInBtn       = page.getByRole('link', { name: /sign up \/ login/i }).first();
    this.accountIcon     = page.locator('.account').first();
    this.userNameNav     = page.locator('.account--text').first();
    this.cartIcon        = page.locator('[data-spm="cart"]').first();
    this.cartCount       = page.locator('.cart-icon-num').first();
    this.logoutLink      = page.getByRole('link', { name: /log out/i });

    // Search
    this.searchBar       = page.getByPlaceholder(/search in daraz/i).first();
    this.searchBtn       = page.locator('button.search-box__button--1oH-e').first();

    // Profile dropdown
    this.profileDropdown = page.locator('.account-dropdown').first();
    this.myOrdersLink    = page.getByRole('link', { name: /my orders/i }).first();
  }

  async goto() {
    await this.page.goto('/');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async search(keyword) {
    await this.searchBar.fill(keyword);
    await this.searchBar.press('Enter');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async openSignIn() {
    await this.signInBtn.click();
    await this.page.waitForURL(/member\.daraz\.com\.np/);
  }

  async hoverAccount() {
    await this.accountIcon.hover();
  }

  async logout() {
    await this.hoverAccount();
    await this.logoutLink.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getCartCount() {
    try {
      return parseInt(await this.cartCount.innerText({ timeout: 3000 }), 10);
    } catch {
      return 0;
    }
  }

  async isLoggedIn() {
    try {
      const text = await this.userNameNav.innerText({ timeout: 3000 });
      return text.trim().length > 0;
    } catch {
      return false;
    }
  }
}

module.exports = { HomePage };
