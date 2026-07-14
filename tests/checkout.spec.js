'use strict';

/**
 * Checkout Test Suite
 * Test IDs: CO-001 to CO-005
 * Covers: Saved address, New address, Incomplete address validation,
 *         Shipping fee by region, Order summary accuracy
 */

const { test, expect }       = require('@playwright/test');
const { LoginPage }          = require('../pageObjects/LoginPage.po');
const { HomePage }           = require('../pageObjects/HomePage.po');
const { SearchPage }         = require('../pageObjects/SearchPage.po');
const { ProductDetailsPage } = require('../pageObjects/ProductDetailsPage.po');
const { CartPage }           = require('../pageObjects/CartPage.po');
const { CheckoutPage }       = require('../pageObjects/CheckoutPage.po');
const { dismissPopups }      = require('../utils/helpers');
const testData               = require('../fixtures/testData.json');

async function loginAndGoHome(page) {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
  await page.waitForURL(/daraz\.com\.np/);
  await dismissPopups(page);
}

async function addItemAndGoToCheckout(page) {
  const homePage   = new HomePage(page);
  const searchPage = new SearchPage(page);
  const pdp        = new ProductDetailsPage(page);
  const cartPage   = new CartPage(page);

  await homePage.search(testData.cart.singleItemKeyword);
  await searchPage.waitForResults();
  await searchPage.productCards.first().click();
  await pdp.waitForPage();
  await pdp.addToCart();
  await cartPage.goto();
  await cartPage.proceedToCheckout();
  await page.waitForLoadState('domcontentloaded');
}

test.describe('Checkout', () => {

  test.beforeEach(async ({ page }) => {
    await loginAndGoHome(page);
  });

  // ── CO-001: Checkout using saved delivery address ──────────────────────────
  test('CO-001 | Complete checkout using a saved delivery address', async ({ page }) => {
    const checkoutPage = new CheckoutPage(page);

    await addItemAndGoToCheckout(page);

    // Select first saved address
    const savedCount = await checkoutPage.savedAddresses.count();
    if (savedCount === 0) {
      test.skip(true, 'No saved address found — run CO-002 first to create one');
      return;
    }

    await checkoutPage.selectSavedAddress(0);
    await checkoutPage.selectCOD();
    await checkoutPage.placeOrder();

    // Order confirmation page visible
    const confirmed = await checkoutPage.isConfirmationPageVisible();
    expect(confirmed, 'Order confirmation page should be displayed').toBeTruthy();

    // Order ID generated
    const orderId = await checkoutPage.getOrderId();
    expect(orderId, 'A unique order ID should be generated').toBeTruthy();
  });

  // ── CO-002: Add new address during checkout ────────────────────────────────
  test('CO-002 | Add a new delivery address during checkout and place order', async ({ page }) => {
    const checkoutPage = new CheckoutPage(page);

    await addItemAndGoToCheckout(page);

    // Fill and save new address
    await checkoutPage.fillNewAddress(testData.checkout.newAddress);

    // New address should now be selected — proceed with COD
    await checkoutPage.selectCOD();
    await checkoutPage.placeOrder();

    const confirmed = await checkoutPage.isConfirmationPageVisible();
    expect(confirmed, 'Order should be placed with the newly added address').toBeTruthy();

    const orderId = await checkoutPage.getOrderId();
    expect(orderId, 'Order ID should be generated after placing order').toBeTruthy();
  });

  // ── CO-003: Checkout blocked with incomplete address ───────────────────────
  test('CO-003 | Checkout is blocked when required address fields are left blank', async ({ page }) => {
    const checkoutPage = new CheckoutPage(page);

    await addItemAndGoToCheckout(page);

    // Open the new address form but submit without filling required fields
    await checkoutPage.addNewAddressBtn.click();
    await page.waitForTimeout(500);

    // Attempt to save with all fields blank
    await checkoutPage.saveAddressBtn.click();
    await page.waitForTimeout(800);

    // Validation errors should appear
    const errorCount = await checkoutPage.getFieldErrors();
    expect(
      errorCount,
      'Validation errors should appear on required blank fields'
    ).toBeGreaterThan(0);

    // User should still be on checkout/address page — not on payment step
    const url = page.url();
    expect(url, 'User should not reach the payment step with an incomplete address')
      .not.toMatch(/payment|pay-now/i);
  });

  // ── CO-004: Shipping fee changes per delivery region ──────────────────────
  test('CO-004 | Shipping fee updates correctly when delivery region changes', async ({ page }) => {
    const checkoutPage = new CheckoutPage(page);

    await addItemAndGoToCheckout(page);

    const savedCount = await checkoutPage.savedAddresses.count();
    if (savedCount < 2) {
      test.skip(true, 'Need at least 2 saved addresses (Kathmandu + outside valley) to compare shipping fees');
      return;
    }

    // Select first address (Kathmandu Valley)
    await checkoutPage.selectSavedAddress(0);
    const feeKathmandu = await checkoutPage.getShippingFee();

    // Select second address (outside valley)
    await checkoutPage.selectSavedAddress(1);
    const feeOutside = await checkoutPage.getShippingFee();

    // Fees should differ between regions
    expect(
      feeKathmandu,
      `Kathmandu fee (${feeKathmandu}) and outside-valley fee (${feeOutside}) should be different`
    ).not.toBe(feeOutside);

    console.log(`Shipping — Kathmandu: NPR ${feeKathmandu}, Outside Valley: NPR ${feeOutside}`);
  });

  // ── CO-005: Order summary is accurate before payment ──────────────────────
  test('CO-005 | Order summary shows correct items, prices, and grand total before payment', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);
    const pdp        = new ProductDetailsPage(page);
    const cartPage   = new CartPage(page);
    const checkoutPage = new CheckoutPage(page);

    // Add first product and record its price
    await homePage.search('notebook');
    await searchPage.waitForResults();
    await searchPage.productCards.first().click();
    await pdp.waitForPage();
    const price1 = await pdp.getSellingPrice();
    await pdp.addToCart();

    // Add second product
    await homePage.search('pen');
    await searchPage.waitForResults();
    await searchPage.productCards.first().click();
    await pdp.waitForPage();
    const price2 = await pdp.getSellingPrice();
    await pdp.addToCart();

    await cartPage.goto();
    await cartPage.proceedToCheckout();
    await page.waitForLoadState('domcontentloaded');

    // Select a saved address if available
    const savedCount = await checkoutPage.savedAddresses.count();
    if (savedCount > 0) await checkoutPage.selectSavedAddress(0);

    const grandTotal = await checkoutPage.getGrandTotal();
    const shippingFee = await checkoutPage.getShippingFee();

    const expectedMin = price1 + price2; // before shipping
    const expectedMax = price1 + price2 + shippingFee + 100; // +100 tolerance

    expect(
      grandTotal,
      `Grand total (${grandTotal}) should equal items (${price1}+${price2}) + shipping (${shippingFee})`
    ).toBeGreaterThanOrEqual(expectedMin);

    expect(
      grandTotal,
      `Grand total (${grandTotal}) should not exceed items + shipping by more than NPR 100`
    ).toBeLessThanOrEqual(expectedMax);

    // Summary items should be visible
    const summaryItemCount = await checkoutPage.orderSummaryItems.count();
    expect(summaryItemCount, 'Order summary should list all cart items').toBeGreaterThanOrEqual(2);
  });

});
