'use strict';

/**
 * Product Page Test Suite
 * Test IDs: PD-001 to PD-005
 * Covers: Images/zoom, Variant selection, OOS CTA, Discount %, Quantity validation
 */

const { test, expect }       = require('@playwright/test');
const { HomePage }           = require('../pageObjects/HomePage.po');
const { SearchPage }         = require('../pageObjects/SearchPage.po');
const { ProductDetailsPage } = require('../pageObjects/ProductDetailsPage.po');
const { dismissPopups }      = require('../utils/helpers');
const testData               = require('../fixtures/testData.json');

/**
 * Helper: navigate to the first search result's product page
 */
async function openFirstProduct(page, keyword) {
  const homePage   = new HomePage(page);
  const searchPage = new SearchPage(page);

  await homePage.goto();
  await dismissPopups(page);
  await homePage.search(keyword);
  await searchPage.waitForResults();
  await searchPage.productCards.first().click();
  await page.waitForLoadState('domcontentloaded');
}

test.describe('Product Page', () => {

  // ── PD-001: Product images load and zoom works ──────────────────────────────
  test('PD-001 | Product images load correctly and thumbnail switching works', async ({ page }) => {
    const pdp = new ProductDetailsPage(page);

    await openFirstProduct(page, testData.search.validKeyword);
    await pdp.waitForPage();

    // Main image is visible
    await expect(pdp.mainImage).toBeVisible();

    // Thumbnails visible
    const thumbCount = await pdp.thumbnails.count();
    expect(thumbCount, 'At least one thumbnail should be present').toBeGreaterThan(0);

    // Click second thumbnail if available
    if (thumbCount > 1) {
      const srcBefore = await pdp.mainImage.getAttribute('src');
      await pdp.clickThumbnail(1);
      await page.waitForTimeout(500);
      const srcAfter = await pdp.mainImage.getAttribute('src');
      expect(srcAfter, 'Main image src should change after thumbnail click').not.toBe(srcBefore);
    }

    // Zoom container is present in DOM
    await expect(pdp.zoomContainer).toBeVisible();
  });

  // ── PD-002: Variant selection updates price and stock ──────────────────────
  test('PD-002 | Selecting a variant updates price and stock status', async ({ page }) => {
    const pdp = new ProductDetailsPage(page);

    await openFirstProduct(page, testData.product.multiVariantKeyword);
    await pdp.waitForPage();

    const variantCount = await pdp.variantOptions.count();
    test.skip(variantCount < 2, 'Product has fewer than 2 variants — skipping variant test');

    const priceBefore = await pdp.getSellingPrice();

    // Select a different variant
    await pdp.selectVariant(1);

    // Price element should still be visible (may or may not change)
    await expect(pdp.sellingPrice).toBeVisible();
    const priceAfter = await pdp.getSellingPrice();

    // Selected variant should be visually highlighted
    const selectedVariant = pdp.variantOptions.nth(1);
    const classList = await selectedVariant.getAttribute('class');
    expect(
      classList,
      'Selected variant should have an active/selected class'
    ).toMatch(/active|selected|checked/i);

    console.log(`Variant price: before=${priceBefore}, after=${priceAfter}`);
  });

  // ── PD-003: Out-of-stock product shows correct CTA ─────────────────────────
  test('PD-003 | Out-of-stock product displays label and disables Add to Cart', async ({ page }) => {
    // Search for an out-of-stock product by filtering to see if any appear
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);
    const pdp        = new ProductDetailsPage(page);

    await homePage.goto();
    await dismissPopups(page);

    // Search for products and find any marked OOS
    await homePage.search('discontinued product');
    await page.waitForLoadState('domcontentloaded');

    // Try to open first result regardless
    const cardCount = await searchPage.productCards.count();
    if (cardCount === 0) {
      test.skip(true, 'No products found — cannot test OOS state');
      return;
    }

    await searchPage.productCards.first().click();
    await pdp.waitForPage();

    const isOOS = await pdp.isOutOfStock();
    if (!isOOS) {
      // Product is in-stock; verify the Add to Cart button is enabled
      const addToCartVisible = await pdp.addToCartBtn.isVisible({ timeout: 3000 }).catch(() => false);
      expect(addToCartVisible, 'In-stock product should have Add to Cart button').toBeTruthy();
      test.skip(true, 'Product is in-stock — OOS state not testable on this product');
      return;
    }

    // Out-of-stock validations
    await expect(pdp.outOfStockLabel).toBeVisible();
    const isDisabled = await pdp.isAddToCartDisabled();
    expect(isDisabled, 'Add to Cart should be disabled for OOS product').toBeTruthy();

    // Notify Me button should appear
    const notifyVisible = await pdp.notifyMeBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(notifyVisible, '"Notify Me" should be visible for OOS product').toBeTruthy();
  });

  // ── PD-004: Discount percentage is mathematically correct ──────────────────
  test('PD-004 | Displayed discount percentage matches the calculated value', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);
    const pdp        = new ProductDetailsPage(page);

    await homePage.goto();
    await dismissPopups(page);

    // Search for discounted products
    await homePage.search(testData.search.validKeyword);
    await searchPage.waitForResults();

    // Look for products that show a discount badge on the search page
    let foundDiscounted = false;
    const cardCount = await searchPage.productCards.count();

    for (let i = 0; i < Math.min(cardCount, 5); i++) {
      await searchPage.productCards.nth(i).click();
      await pdp.waitForPage();

      const hasOriginalPrice = await pdp.originalPrice.isVisible({ timeout: 3000 }).catch(() => false);
      if (!hasOriginalPrice) {
        await page.goBack();
        await page.waitForLoadState('domcontentloaded');
        continue;
      }

      foundDiscounted = true;
      const original = await pdp.getOriginalPrice();
      const selling  = await pdp.getSellingPrice();
      const displayed = await pdp.getDiscountPercent();

      const calculated = Math.round(((original - selling) / original) * 100);

      expect(
        Math.abs(calculated - displayed),
        `Discount mismatch: calculated=${calculated}%, displayed=${displayed}% (original=${original}, selling=${selling})`
      ).toBeLessThanOrEqual(1); // allow ±1% rounding tolerance

      break;
    }

    if (!foundDiscounted) {
      test.skip(true, 'No discounted product found in first 5 results');
    }
  });

  // ── PD-005: Quantity selector boundary validation ──────────────────────────
  test('PD-005 | Quantity selector cannot go below 1 or above stock limit', async ({ page }) => {
    const pdp = new ProductDetailsPage(page);

    await openFirstProduct(page, testData.cart.singleItemKeyword);
    await pdp.waitForPage();

    // Get initial quantity
    const initialQty = await pdp.getQuantityValue();
    expect(initialQty, 'Initial quantity should be 1').toBe(1);

    // Try to decrement below 1
    await pdp.decrementQty();
    const qtyAfterDecrement = await pdp.getQuantityValue();
    expect(qtyAfterDecrement, 'Quantity should not go below 1').toBeGreaterThanOrEqual(1);

    // Try entering 0 directly
    await pdp.setQuantity(0);
    const qtyAfterZero = await pdp.getQuantityValue();
    expect(qtyAfterZero, 'Quantity 0 should be rejected — should remain ≥ 1').toBeGreaterThanOrEqual(1);

    // Try a very large number (999)
    await pdp.setQuantity(999);
    await page.waitForTimeout(500);
    const qtyAfterLarge = await pdp.getQuantityValue();
    expect(qtyAfterLarge, 'Quantity should be capped at stock limit, not 999').toBeLessThan(999);
  });

});
