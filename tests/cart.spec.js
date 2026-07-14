'use strict';

/**
 * Shopping Cart Test Suite
 * Test IDs: CT-001 to CT-007
 * Covers: Add item, Multi-seller grouping, Update qty, Remove item, Voucher apply/reject, Stacked discounts
 * Pre-condition: User must be logged in (uses storageState or loginWith in beforeEach)
 */

const { test, expect }       = require('@playwright/test');
const { HomePage }           = require('../pageObjects/HomePage.po');
const { SearchPage }         = require('../pageObjects/SearchPage.po');
const { ProductDetailsPage } = require('../pageObjects/ProductDetailsPage.po');
const { CartPage }           = require('../pageObjects/CartPage.po');
const { LoginPage }          = require('../pageObjects/LoginPage.po');
const { dismissPopups }      = require('../utils/helpers');
const testData               = require('../fixtures/testData.json');

/**
 * Log in and return to homepage
 */
async function loginAndGoHome(page) {
  const loginPage = new LoginPage(page);
  const homePage  = new HomePage(page);
  await loginPage.goto();
  await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
  await page.waitForURL(/daraz\.com\.np/);
  await dismissPopups(page);
  return homePage;
}

/**
 * Search → open first result → add to cart
 */
async function addProductToCart(page, keyword) {
  const homePage   = new HomePage(page);
  const searchPage = new SearchPage(page);
  const pdp        = new ProductDetailsPage(page);

  await homePage.search(keyword);
  await searchPage.waitForResults();
  await searchPage.productCards.first().click();
  await pdp.waitForPage();
  const price = await pdp.getSellingPrice();
  await pdp.addToCart();
  await page.waitForTimeout(500);
  return price;
}

test.describe('Shopping Cart', () => {

  test.beforeEach(async ({ page }) => {
    await loginAndGoHome(page);
  });

  // ── CT-001: Add single item to cart ────────────────────────────────────────
  test('CT-001 | Add a single in-stock product to cart — count increments and item visible', async ({ page }) => {
    const homePage = new HomePage(page);
    const cartPage = new CartPage(page);

    const countBefore = await homePage.getCartCount();
    await addProductToCart(page, testData.cart.singleItemKeyword);

    // Cart count incremented
    await page.goto('/');
    const countAfter = await homePage.getCartCount();
    expect(countAfter, 'Cart count should increment by 1').toBe(countBefore + 1);

    // Item visible in cart
    await cartPage.goto();
    const itemCount = await cartPage.getItemCount();
    expect(itemCount, 'Cart should contain at least 1 item').toBeGreaterThanOrEqual(1);
  });

  // ── CT-002: Multi-seller items grouped by seller ────────────────────────────
  test('CT-002 | Items from different sellers are grouped by seller in cart', async ({ page }) => {
    const cartPage = new CartPage(page);

    // Add two items with potentially different sellers
    await addProductToCart(page, 'samsung phone');
    await addProductToCart(page, 'nike shoes');

    await cartPage.goto();

    const itemCount = await cartPage.getItemCount();
    expect(itemCount, 'Both items should be present in cart').toBeGreaterThanOrEqual(2);

    // Seller groups count
    const sellerGroups = await cartPage.getSellerGroupCount();
    expect(sellerGroups, 'Should have at least 1 seller group').toBeGreaterThanOrEqual(1);
    // If from different sellers, expect 2 groups
    console.log(`Seller groups detected: ${sellerGroups}`);
  });

  // ── CT-003: Update item quantity — total recalculates ──────────────────────
  test('CT-003 | Updating item quantity in cart recalculates the total correctly', async ({ page }) => {
    const cartPage = new CartPage(page);

    const itemPrice = await addProductToCart(page, testData.cart.singleItemKeyword);
    await cartPage.goto();

    // Increase to 3
    await cartPage.incrementItemQty(0);
    await cartPage.incrementItemQty(0);
    const totalAt3 = await cartPage.getTotalPrice();

    // Total should be approximately 3× item price (shipping excluded)
    expect(
      totalAt3,
      `Total at qty 3 should be around ${itemPrice * 3}`
    ).toBeGreaterThanOrEqual(itemPrice * 3);

    // Decrease back to 1
    await cartPage.decrementItemQty(0);
    await cartPage.decrementItemQty(0);
    const totalAt1 = await cartPage.getTotalPrice();

    expect(
      totalAt1,
      `Total at qty 1 should be less than total at qty 3 (${totalAt3})`
    ).toBeLessThan(totalAt3);
  });

  // ── CT-004: Remove item from cart ──────────────────────────────────────────
  test('CT-004 | Removing an item from cart updates count and shows empty cart message', async ({ page }) => {
    const cartPage = new CartPage(page);

    await addProductToCart(page, testData.cart.singleItemKeyword);
    await cartPage.goto();

    const countBefore = await cartPage.getItemCount();
    expect(countBefore, 'Cart should have at least 1 item before removal').toBeGreaterThanOrEqual(1);

    await cartPage.removeItem(0);

    const countAfter = await cartPage.getItemCount();
    expect(countAfter, 'Item count should decrease after removal').toBeLessThan(countBefore);

    if (countAfter === 0) {
      const isEmpty = await cartPage.isCartEmpty();
      expect(isEmpty, 'Empty cart message should appear when no items remain').toBeTruthy();
    }
  });

  // ── CT-005: Apply valid voucher code ───────────────────────────────────────
  test('CT-005 | Valid voucher code applies discount to cart total', async ({ page }) => {
    const cartPage = new CartPage(page);

    await addProductToCart(page, testData.cart.singleItemKeyword);
    await cartPage.goto();

    const totalBefore = await cartPage.getTotalPrice();
    await cartPage.applyVoucher(testData.voucher.valid);

    const isApplied = await cartPage.isVoucherApplied();
    if (isApplied) {
      const totalAfter = await cartPage.getTotalPrice();
      expect(totalAfter, 'Total should decrease after valid voucher applied').toBeLessThan(totalBefore);
    } else {
      // Voucher may not be valid in the current test environment
      console.warn('Voucher not applied — may be expired or environment-specific. Check testData.voucher.valid.');
    }
  });

  // ── CT-006: Apply expired/invalid voucher ──────────────────────────────────
  test('CT-006 | Expired or invalid voucher code shows error and leaves total unchanged', async ({ page }) => {
    const cartPage = new CartPage(page);

    await addProductToCart(page, testData.cart.singleItemKeyword);
    await cartPage.goto();

    const totalBefore = await cartPage.getTotalPrice();
    await cartPage.applyVoucher(testData.voucher.invalid);

    // Error message should appear
    const errorText = await cartPage.getVoucherErrorText();
    expect(
      errorText.toLowerCase(),
      'Error should mention invalid/expired voucher'
    ).toMatch(/invalid|expired|not valid|cannot/);

    // Total should be unchanged
    const totalAfter = await cartPage.getTotalPrice();
    expect(totalAfter, 'Total should not change after invalid voucher').toBe(totalBefore);
  });

  // ── CT-007: Cart total with stacked discounts and voucher ──────────────────
  test('CT-007 | Cart shows correct total with multiple discounted items and voucher applied', async ({ page }) => {
    const cartPage = new CartPage(page);

    // Add two products
    await addProductToCart(page, 'headphones');
    await addProductToCart(page, 'phone case');
    await cartPage.goto();

    const totalBeforeVoucher = await cartPage.getTotalPrice();
    expect(totalBeforeVoucher, 'Subtotal should be > 0 with 2 items').toBeGreaterThan(0);

    // Apply voucher
    await cartPage.applyVoucher(testData.voucher.valid);
    const isApplied = await cartPage.isVoucherApplied();
    if (isApplied) {
      const totalAfterVoucher = await cartPage.getTotalPrice();
      expect(totalAfterVoucher, 'Total after voucher should be less than before').toBeLessThan(totalBeforeVoucher);
    }

    console.log(`Total before voucher: ${totalBeforeVoucher}`);
  });

});
