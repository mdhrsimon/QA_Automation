'use strict';

/**
 * Performance Test Suite
 * Test IDs: PF-001 to PF-003
 * Covers: Homepage load within 3s, Search within 2s, Mobile 375px responsiveness
 */

const { test, expect } = require('@playwright/test');
const { HomePage }     = require('../pageObjects/HomePage.po');
const { SearchPage }   = require('../pageObjects/SearchPage.po');
const testData         = require('../fixtures/testData.json');

test.describe('Performance', () => {

  // ── PF-001: Homepage loads within 3 seconds ────────────────────────────────
  test('PF-001 | Homepage fully loads within 3 seconds (LCP ≤ 2.5s, CLS ≤ 0.1)', async ({ page }) => {
    // Clear cache by opening a fresh context (already the case in new test)
    const startTime = Date.now();

    await page.goto('https://www.daraz.com.np', { waitUntil: 'domcontentloaded' });

    // Measure total time to DOMContentLoaded
    const domLoadTime = Date.now() - startTime;

    // Wait for full load
    await page.waitForLoadState('load').catch(() => {});
    const fullLoadTime = Date.now() - startTime;

    // Collect Core Web Vitals using the Performance API
    const vitals = await page.evaluate(() => {
      return new Promise(resolve => {
        const result = { lcp: null, cls: 0, fid: null };

        // LCP via PerformanceObserver
        try {
          new PerformanceObserver(list => {
            const entries = list.getEntries();
            result.lcp = entries[entries.length - 1].startTime;
          }).observe({ type: 'largest-contentful-paint', buffered: true });
        } catch {}

        // CLS via PerformanceObserver
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) result.cls += entry.value;
            }
          }).observe({ type: 'layout-shift', buffered: true });
        } catch {}

        // Resolve after a brief observation window
        setTimeout(() => resolve(result), 2000);
      });
    });

    console.log(`Homepage Load — DOM: ${domLoadTime}ms, Full: ${fullLoadTime}ms`);
    console.log(`Web Vitals — LCP: ${vitals.lcp?.toFixed(0)}ms, CLS: ${vitals.cls?.toFixed(3)}`);

    // Assert: full load ≤ 3000ms
    expect(
      fullLoadTime,
      `Homepage should load within ${testData.performance.maxPageLoadMs}ms (actual: ${fullLoadTime}ms)`
    ).toBeLessThanOrEqual(testData.performance.maxPageLoadMs);

    // Assert: LCP ≤ 2500ms (if measurable)
    if (vitals.lcp) {
      expect(
        vitals.lcp,
        `LCP should be ≤ 2500ms (actual: ${vitals.lcp.toFixed(0)}ms)`
      ).toBeLessThanOrEqual(2500);
    }

    // Assert: CLS ≤ 0.1
    expect(
      vitals.cls,
      `CLS should be ≤ 0.1 (actual: ${vitals.cls.toFixed(3)})`
    ).toBeLessThanOrEqual(0.1);

    // Hero banners visible
    const homePage = new HomePage(page);
    await expect(homePage.searchBar).toBeVisible({ timeout: 5000 });
  });

  // ── PF-002: Search results returned within 2 seconds ──────────────────────
  test('PF-002 | Search results render within 2 seconds of query submission', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    await page.goto('https://www.daraz.com.np', { waitUntil: 'domcontentloaded' });

    // Measure search response time
    const start = Date.now();

    await homePage.search(testData.search.samsungKeyword);
    await searchPage.waitForResults();

    const elapsed = Date.now() - start;

    console.log(`Search for "${testData.search.samsungKeyword}" — results in ${elapsed}ms`);

    // Assert: results within 2000ms
    expect(
      elapsed,
      `Search results should appear within ${testData.performance.maxSearchMs}ms (actual: ${elapsed}ms)`
    ).toBeLessThanOrEqual(testData.performance.maxSearchMs);

    // Product count visible
    const count = await searchPage.productCards.count();
    expect(count, 'At least one search result should be visible').toBeGreaterThan(0);

    // No loading spinner still visible after 2s
    const spinner = page.locator('[class*="loading"], [class*="spinner"]').first();
    const spinnerVisible = await spinner.isVisible({ timeout: 500 }).catch(() => false);
    expect(spinnerVisible, 'Loading spinner should not persist after results load').toBeFalsy();
  });

  // ── PF-003: Mobile responsiveness at 375px viewport ───────────────────────
  test('PF-003 | Site is fully responsive at 375px width — no horizontal scroll, all CTAs accessible', async ({ page }) => {
    // Set 375px mobile viewport (iPhone SE)
    await page.setViewportSize({
      width: testData.performance.mobileViewport.width,
      height: testData.performance.mobileViewport.height
    });

    // ── Homepage ──────────────────────────────────────────────────────────────
    await page.goto('https://www.daraz.com.np', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // No horizontal scroll on homepage
    const homeScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(
      homeScrollWidth,
      `Homepage should not have horizontal scroll at 375px (scrollWidth: ${homeScrollWidth})`
    ).toBeLessThanOrEqual(375 + 5); // +5px tolerance for rounding

    // Hamburger / nav menu exists on mobile
    const hamburger = page.locator('[class*="hamburger"], [class*="menu-icon"], [aria-label*="menu"]').first();
    const hamburgerVisible = await hamburger.isVisible({ timeout: 5000 }).catch(() => false);
    expect(hamburgerVisible, 'Hamburger menu should be visible on 375px viewport').toBeTruthy();

    // Search bar is visible and usable
    const searchBar = page.getByPlaceholder(/search/i).first();
    await expect(searchBar).toBeVisible({ timeout: 5000 });

    // ── Product Page ──────────────────────────────────────────────────────────
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);

    await homePage.search('pen');
    await searchPage.waitForResults();

    const pdpScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(
      pdpScrollWidth,
      `Search results page should not have horizontal scroll at 375px (scrollWidth: ${pdpScrollWidth})`
    ).toBeLessThanOrEqual(375 + 5);

    await searchPage.productCards.first().click();
    await page.waitForLoadState('domcontentloaded');

    // Add to Cart button is visible and meets minimum touch target (44px)
    const addToCartBtn = page.getByRole('button', { name: /add to cart/i }).first();
    const atcVisible = await addToCartBtn.isVisible({ timeout: 8000 }).catch(() => false);
    expect(atcVisible, 'Add to Cart should be visible and tappable on mobile').toBeTruthy();

    if (atcVisible) {
      const box = await addToCartBtn.boundingBox();
      if (box) {
        expect(
          box.height,
          `Add to Cart button height should be ≥ 44px (actual: ${box.height}px)`
        ).toBeGreaterThanOrEqual(44);
        expect(
          box.width,
          `Add to Cart button width should be ≥ 44px (actual: ${box.width}px)`
        ).toBeGreaterThanOrEqual(44);
      }
    }

    // Product page scroll width check
    const productScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(
      productScrollWidth,
      `Product page should not have horizontal scroll at 375px (scrollWidth: ${productScrollWidth})`
    ).toBeLessThanOrEqual(375 + 5);

    console.log(`Mobile 375px checks — Home scrollW: ${homeScrollWidth}, Search scrollW: ${pdpScrollWidth}, Product scrollW: ${productScrollWidth}`);
  });

});
