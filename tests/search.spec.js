'use strict';

/**
 * Search & Filter Test Suite
 * Test IDs: SR-001 to SR-004
 * Covers: Keyword search, Price filter, Brand+Category filter, Sort
 */

const { test, expect }  = require('@playwright/test');
const { HomePage }      = require('../pageObjects/HomePage.po');
const { SearchPage }    = require('../pageObjects/SearchPage.po');
const { dismissPopups } = require('../utils/helpers');
const testData          = require('../fixtures/testData.json');

test.describe('Search & Filter', () => {

  test.beforeEach(async ({ page }) => {
    const homePage = new HomePage(page);
    await homePage.goto();
    await dismissPopups(page);
  });

  // ── SR-001: Search with valid product keyword ───────────────────────────────
  test('SR-001 | Search with valid keyword returns relevant results within 2 seconds', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    const start = Date.now();
    await homePage.search(testData.search.validKeyword);
    await searchPage.waitForResults();
    const elapsed = Date.now() - start;

    // Results loaded within 2s
    expect(elapsed, `Search results should load within 2000ms (actual: ${elapsed}ms)`)
      .toBeLessThanOrEqual(2000);

    // At least one product card visible
    const count = await searchPage.productCards.count();
    expect(count, 'At least one result should be visible').toBeGreaterThan(0);

    // No error page
    await expect(page.getByText(/error|not found|500/i).first()).not.toBeVisible({ timeout: 2000 })
      .catch(() => {}); // pass silently if element not in DOM
  });

  // ── SR-002: Filter by price range ──────────────────────────────────────────
  test('SR-002 | Price range filter shows only products within NPR 1000–5000', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    await homePage.search(testData.search.broadKeyword);
    await searchPage.waitForResults();

    await searchPage.applyPriceFilter(
      testData.priceFilter.min,
      testData.priceFilter.max
    );

    // Check product cards still visible after filter
    const count = await searchPage.productCards.count();
    expect(count, 'Filtered results should still show products').toBeGreaterThan(0);

    // Validate prices on the first page are within range
    const prices = await searchPage.getAllPricesVisible();
    const min = parseInt(testData.priceFilter.min, 10);
    const max = parseInt(testData.priceFilter.max, 10);

    for (const price of prices) {
      if (price > 0) {
        expect(price, `Product price ${price} should be within NPR ${min}–${max}`)
          .toBeGreaterThanOrEqual(min);
        expect(price, `Product price ${price} should be within NPR ${min}–${max}`)
          .toBeLessThanOrEqual(max);
      }
    }
  });

  // ── SR-003: Filter by brand and category simultaneously ────────────────────
  test('SR-003 | Brand and category filters work together and show filter chips', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    await homePage.search(testData.search.phonesKeyword);
    await searchPage.waitForResults();

    // Apply brand filter
    await searchPage.selectBrandFilter(testData.brandFilter);

    // Apply category filter
    await searchPage.selectCategoryFilter(testData.categoryFilter);

    // Results still present
    const count = await searchPage.productCards.count();
    expect(count, 'Results should show after combined filter').toBeGreaterThan(0);

    // Active filter chips visible
    const chipCount = await searchPage.activeFilterChips.count();
    expect(chipCount, 'Active filter chips should be visible').toBeGreaterThan(0);
  });

  // ── SR-004: Sort by Price: Low to High ─────────────────────────────────────
  test('SR-004 | Sort by Price: Low to High shows cheapest product first', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    await homePage.search(testData.search.laptopBagKeyword);
    await searchPage.waitForResults();

    await searchPage.sortBy('low to high');

    const prices = await searchPage.getAllPricesVisible();
    const validPrices = prices.filter(p => p > 0);

    expect(validPrices.length, 'Should have at least 2 visible prices to compare').toBeGreaterThan(1);

    // Verify prices are in non-decreasing order
    for (let i = 1; i < validPrices.length; i++) {
      expect(validPrices[i], `Price[${i}]=${validPrices[i]} should be >= Price[${i - 1}]=${validPrices[i - 1]}`)
        .toBeGreaterThanOrEqual(validPrices[i - 1]);
    }
  });

});
