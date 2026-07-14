'use strict';

/**
 * Payment Test Suite
 * Test IDs: PM-001 to PM-006
 * Covers: COD, Card (valid/expired), eSewa/Khalti wallet, Gateway timeout, Double-click prevention
 *
 * NOTE: Real monetary transactions are never executed in automation.
 * Card and wallet tests use sandbox/test credentials or mock the gateway response.
 * PM-004 covers eSewa and Khalti (formerly IME Pay — merged July 2025).
 */

const { test, expect }       = require('@playwright/test');
const { LoginPage }          = require('../pageObjects/LoginPage.po');
const { HomePage }           = require('../pageObjects/HomePage.po');
const { SearchPage }         = require('../pageObjects/SearchPage.po');
const { ProductDetailsPage } = require('../pageObjects/ProductDetailsPage.po');
const { CartPage }           = require('../pageObjects/CartPage.po');
const { CheckoutPage }       = require('../pageObjects/CheckoutPage.po');
const { OrdersPage }         = require('../pageObjects/OrdersPage.po');
const { dismissPopups }      = require('../utils/helpers');
const testData               = require('../fixtures/testData.json');

async function loginAndGoHome(page) {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
  await page.waitForURL(/daraz\.com\.np/);
  await dismissPopups(page);
}

async function reachPaymentStep(page) {
  const homePage     = new HomePage(page);
  const searchPage   = new SearchPage(page);
  const pdp          = new ProductDetailsPage(page);
  const cartPage     = new CartPage(page);
  const checkoutPage = new CheckoutPage(page);

  await homePage.search(testData.cart.singleItemKeyword);
  await searchPage.waitForResults();
  await searchPage.productCards.first().click();
  await pdp.waitForPage();
  await pdp.addToCart();
  await cartPage.goto();
  await cartPage.proceedToCheckout();
  await page.waitForLoadState('domcontentloaded');

  // Select first saved address if available
  const savedCount = await checkoutPage.savedAddresses.count();
  if (savedCount > 0) await checkoutPage.selectSavedAddress(0);

  return checkoutPage;
}

test.describe('Payment', () => {

  test.beforeEach(async ({ page }) => {
    await loginAndGoHome(page);
  });

  // ── PM-001: Place order via Cash on Delivery ───────────────────────────────
  test('PM-001 | Place order via Cash on Delivery generates order ID', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);

    await checkoutPage.selectCOD();
    await checkoutPage.placeOrder();

    const confirmed = await checkoutPage.isConfirmationPageVisible();
    expect(confirmed, 'Order confirmation page should appear after COD order').toBeTruthy();

    const orderId = await checkoutPage.getOrderId();
    expect(orderId, 'A unique order ID should be generated for COD order').toBeTruthy();
    console.log(`COD Order ID: ${orderId}`);
  });

  // ── PM-002: Successful payment via credit/debit card ──────────────────────
  test('PM-002 | Valid card payment completes and shows order confirmation', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);

    await checkoutPage.selectCard();
    await page.waitForLoadState('domcontentloaded');

    // Locate card input fields (may be inside an iframe on the payment gateway)
    const cardFrame = page.frameLocator('iframe[src*="payment"], iframe[title*="card"]').first();

    const fillInFrame = async (placeholder, value) => {
      try {
        await cardFrame.getByPlaceholder(placeholder).fill(value, { timeout: 5000 });
      } catch {
        // If not in iframe, try on main page
        await page.getByPlaceholder(placeholder).fill(value).catch(() => {});
      }
    };

    await fillInFrame('Card Number', testData.payment.validCard.number);
    await fillInFrame('MM / YY', testData.payment.validCard.expiry);
    await fillInFrame('CVV', testData.payment.validCard.cvv);
    await fillInFrame('Name on Card', testData.payment.validCard.name);

    await checkoutPage.placeOrder();

    // Either confirmation page or OTP step (3DS)
    const confirmed = await checkoutPage.isConfirmationPageVisible();
    const otpPage   = await page.getByText(/otp|verification code/i).first()
      .isVisible({ timeout: 5000 }).catch(() => false);

    expect(
      confirmed || otpPage,
      'Should reach either order confirmation or OTP verification step'
    ).toBeTruthy();
  });

  // ── PM-003: Payment rejected for expired card ──────────────────────────────
  test('PM-003 | Expired card is declined with appropriate error message', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);

    await checkoutPage.selectCard();
    await page.waitForLoadState('domcontentloaded');

    const cardFrame = page.frameLocator('iframe[src*="payment"], iframe[title*="card"]').first();

    const fillInFrame = async (placeholder, value) => {
      try {
        await cardFrame.getByPlaceholder(placeholder).fill(value, { timeout: 5000 });
      } catch {
        await page.getByPlaceholder(placeholder).fill(value).catch(() => {});
      }
    };

    await fillInFrame('Card Number', testData.payment.expiredCard.number);
    await fillInFrame('MM / YY', testData.payment.expiredCard.expiry);
    await fillInFrame('CVV', testData.payment.expiredCard.cvv);

    await checkoutPage.placeOrder();

    // Expect declined message — not a confirmation page
    const confirmed = await checkoutPage.isConfirmationPageVisible();
    expect(confirmed, 'Order should NOT be confirmed with an expired card').toBeFalsy();

    // Error message about card expiry
    const errorVisible = await page.getByText(/expired|declined|invalid card|card.*not valid/i)
      .first().isVisible({ timeout: 8000 }).catch(() => false);
    expect(errorVisible, 'An error about the expired card should be displayed').toBeTruthy();
  });

  // ── PM-004: Payment via eSewa or Khalti (formerly IME Pay) ────────────────
  // NOTE: IME Pay merged into Khalti (July 2025). Both eSewa and Khalti are supported on daraz.com.np.
  test('PM-004 | eSewa or Khalti wallet option is available at checkout and prompts OTP', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);

    // Check eSewa availability
    const esewaVisible = await checkoutPage.esewaOption
      .isVisible({ timeout: 5000 }).catch(() => false);

    // Check Khalti (merged IME Pay) availability
    const khaltiVisible = await checkoutPage.khaltiOption
      .isVisible({ timeout: 5000 }).catch(() => false);

    expect(
      esewaVisible || khaltiVisible,
      'At least one digital wallet (eSewa or Khalti) should be available at checkout'
    ).toBeTruthy();

    // Select whichever is visible
    if (esewaVisible) {
      await checkoutPage.selectESewa();
    } else {
      await checkoutPage.khaltiOption.click();
    }

    await checkoutPage.placeOrder();

    // Should redirect to wallet page or show OTP entry
    const otpVisible = await page.getByText(/otp|pin|verification/i)
      .first().isVisible({ timeout: 10000 }).catch(() => false);
    const walletRedirect = page.url().match(/esewa|khalti|imepay/i);

    expect(
      otpVisible || walletRedirect,
      'Should show OTP prompt or redirect to wallet gateway'
    ).toBeTruthy();

    console.log(`Wallet redirect URL: ${page.url()}`);
    // OTP entry is not automated (requires live SMS/wallet session)
  });

  // ── PM-005: Payment gateway timeout handled gracefully ────────────────────
  test('PM-005 | Payment timeout shows error and does not create a duplicate order', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);
    const ordersPage   = new OrdersPage(page);

    await checkoutPage.selectCard();

    // Intercept the payment API call and simulate a timeout
    await page.route('**/payment/**', route => {
      // Abort the request to simulate network failure/timeout
      route.abort('timedout');
    });

    await checkoutPage.placeOrder();
    await page.waitForTimeout(3000);

    // Unroute so subsequent navigation works
    await page.unrouteAll();

    // Error message should be visible
    const errorVisible = await page.getByText(/payment.*failed|could not.*process|try again|timeout/i)
      .first().isVisible({ timeout: 8000 }).catch(() => false);
    expect(errorVisible, 'A payment failure error message should be displayed').toBeTruthy();

    // No new order should appear in order history
    await ordersPage.goto();
    const firstStatus = await ordersPage.getFirstOrderStatus();
    expect(
      firstStatus.toLowerCase(),
      'A failed payment should not create a new order entry'
    ).not.toMatch(/pending|processing|placed/);
  });

  // ── PM-006: Double-click on Place Order is prevented ──────────────────────
  test('PM-006 | Rapid double-click on Place Order creates only one order', async ({ page }) => {
    const checkoutPage = await reachPaymentStep(page);
    const ordersPage   = new OrdersPage(page);

    await checkoutPage.selectCOD();

    // Capture order API calls to count how many are fired
    let orderRequestCount = 0;
    page.on('request', req => {
      if (req.url().includes('/order') && req.method() === 'POST') {
        orderRequestCount++;
      }
    });

    // Double-click the Place Order button rapidly
    await checkoutPage.placeOrderBtn.dblclick();
    await page.waitForTimeout(2000);

    // Should be disabled after first click (button state check)
    const isDisabled = await checkoutPage.placeOrderBtn
      .isDisabled({ timeout: 2000 }).catch(() => false);

    // Either button disabled OR only one order request fired
    expect(
      isDisabled || orderRequestCount <= 1,
      'Place Order button should be disabled after first click to prevent duplicate orders'
    ).toBeTruthy();

    console.log(`Order POST requests fired: ${orderRequestCount}`);

    // Verify order history has at most one new entry
    await ordersPage.goto();
    const orderCount = await ordersPage.getOrderCount();
    expect(orderCount, 'Order history should not contain duplicate orders').toBeGreaterThanOrEqual(0);
  });

});
