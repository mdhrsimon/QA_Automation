'use strict';

class SearchPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Results
    this.productCards    = page.locator('[data-qa-locator="product-item"], .c2prKC, [class*="gridItem"]');
    this.productCount    = page.locator('[class*="total-result"], [class*="resultsCount"]').first();
    this.noResults       = page.getByText(/no results found|0 results/i).first();

    // Price filter
    this.priceMinInput   = page.locator('input[placeholder*="Min"], input[data-key="min"]').first();
    this.priceMaxInput   = page.locator('input[placeholder*="Max"], input[data-key="max"]').first();
    this.priceApplyBtn   = page.getByRole('button', { name: /apply|go/i }).first();

    // Sort
    this.sortDropdown    = page.locator('[class*="sort"], select[name*="sort"]').first();
    this.sortLowToHigh   = page.getByText(/price.*low.*high|low to high/i).first();

    // Filters (brand / category chips)
    this.activeFilterChips = page.locator('[class*="filter-tag"], [class*="activeFilter"]');

    // Prices on results page (for validation)
    this.productPrices   = page.locator('[class*="price--NVB62"], [data-qa-locator="item-price"]');
  }

  async waitForResults() {
    await this.page.waitForLoadState('domcontentloaded');
    await this.productCards.first().waitFor({ state: 'visible', timeout: 15000 });
  }

  async getProductCount() {
    try {
      const text = await this.productCount.innerText({ timeout: 5000 });
      return parseInt(text.replace(/[^0-9]/g, ''), 10);
    } catch {
      return await this.productCards.count();
    }
  }

  async applyPriceFilter(min, max) {
    await this.priceMinInput.fill(min);
    await this.priceMaxInput.fill(max);
    await this.priceApplyBtn.click();
    await this.waitForResults();
  }

  async selectBrandFilter(brand) {
    const brandCheckbox = this.page.getByRole('checkbox', { name: new RegExp(brand, 'i') }).first();
    await brandCheckbox.click();
    await this.waitForResults();
  }

  async selectCategoryFilter(category) {
    const catCheckbox = this.page.getByRole('checkbox', { name: new RegExp(category, 'i') }).first();
    await catCheckbox.click();
    await this.waitForResults();
  }

  async sortBy(option) {
    await this.sortDropdown.click();
    await this.page.getByText(new RegExp(option, 'i')).first().click();
    await this.waitForResults();
  }

  async getFirstProductPrice() {
    const text = await this.productPrices.first().innerText({ timeout: 5000 });
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async getAllPricesVisible() {
    const count = await this.productPrices.count();
    const prices = [];
    for (let i = 0; i < Math.min(count, 10); i++) {
      const text = await this.productPrices.nth(i).innerText();
      prices.push(parseInt(text.replace(/[^0-9]/g, ''), 10));
    }
    return prices;
  }
}

module.exports = { SearchPage };
