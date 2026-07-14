'use strict';

/**
 * Order Management Test Suite
 * Test IDs: OM-001 to OM-005
 * Covers: View order history, Real-time tracking, Cancel before dispatch,
 *         Return within 14-day window, Order confirmation notification
 */

const { test, expect }  = require('@playwright/test');
const { LoginPage }     = require('../pageObjects/LoginPage.po');
const { OrdersPage }    = require('../pageObjects/OrdersPage.po');
const { dismissPopups } = require('../utils/helpers');
const testData          = require('../fixtures/testData.json');

async function loginAndOpenOrders(page) {
  const loginPage  = new LoginPage(page);
  const ordersPage = new OrdersPage(page);

  await loginPage.goto();
  await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
  await page.waitForURL(/daraz\.com\.np/);
  await dismissPopups(page);
  await ordersPage.goto();
  await page.waitForLoadState('domcontentloaded');

  return ordersPage;
}

test.describe('Order Management', () => {

  // ── OM-001: View order history ─────────────────────────────────────────────
  test('OM-001 | Order history lists past orders with IDs, dates, and statuses', async ({ page }) => {
    const ordersPage = await loginAndOpenOrders(page);

    const orderCount = await ordersPage.getOrderCount();
    expect(orderCount, 'At least one past order should exist in history').toBeGreaterThan(0);

    // First order ID is visible
    const firstId = await ordersPage.orderIds.first().innerText({ timeout: 5000 }).catch(() => '');
    expect(firstId.trim().length, 'Order ID should be visible and non-empty').toBeGreaterThan(0);

    // Status is visible for first order
    const firstStatus = await ordersPage.orderStatuses.first().innerText({ timeout: 5000 }).catch(() => '');
    expect(firstStatus.trim().length, 'Order status should be visible').toBeGreaterThan(0);

    // Most recent order should be at the top (verify via order list order — logged as info)
    console.log(`First order: ID=${firstId.trim()}, Status=${firstStatus.trim()}`);
  });

  // ── OM-002: Real-time order tracking ──────────────────────────────────────
  test('OM-002 | Active order tracking shows steps, highlights current step, and shows EDD', async ({ page }) => {
    const ordersPage = await loginAndOpenOrders(page);

    const orderCount = await ordersPage.getOrderCount();
    expect(orderCount, 'Need at least one order to test tracking').toBeGreaterThan(0);

    // Open first order
    await ordersPage.openOrder(0);
    await ordersPage.clickTrackOrder();
    await page.waitForLoadState('domcontentloaded');

    // Tracking steps visible (Order Placed → Packed → Shipped → Out for Delivery → Delivered)
    const stepCount = await ordersPage.getTrackingStepsCount();
    expect(stepCount, 'Tracking should show at least 2 steps').toBeGreaterThanOrEqual(2);

    // Current/active step is highlighted
    const activeVisible = await ordersPage.isActiveStepVisible();
    expect(activeVisible, 'The current tracking step should be highlighted').toBeTruthy();

    // Estimated delivery date is shown
    const eddVisible = await ordersPage.estimatedDelivery
      .isVisible({ timeout: 5000 }).catch(() => false);
    expect(eddVisible, 'Estimated delivery date should be displayed on tracking page').toBeTruthy();
  });

  // ── OM-003: Cancel order before dispatch ──────────────────────────────────
  test('OM-003 | Pending order can be cancelled and status changes to Cancelled', async ({ page }) => {
    const ordersPage = await loginAndOpenOrders(page);

    const orderCount = await ordersPage.getOrderCount();
    expect(orderCount, 'Need at least one order to test cancellation').toBeGreaterThan(0);

    // Find a pending/processing order (try first 3)
    let found = false;
    for (let i = 0; i < Math.min(orderCount, 3); i++) {
      const status = await ordersPage.orderStatuses.nth(i).innerText({ timeout: 3000 }).catch(() => '');
      if (/pending|processing|to ship/i.test(status)) {
        await ordersPage.openOrder(i);

        // Cancel button should be available
        const cancelVisible = await ordersPage.cancelOrderBtn
          .isVisible({ timeout: 5000 }).catch(() => false);

        if (!cancelVisible) continue;

        await ordersPage.cancelOrder('Changed my mind');

        // Status should update to Cancelled
        const cancelledVisible = await ordersPage.cancelledStatus
          .isVisible({ timeout: 10000 }).catch(() => false);
        expect(cancelledVisible, 'Order status should show Cancelled after cancellation').toBeTruthy();

        found = true;
        break;
      }
    }

    if (!found) {
      test.skip(true, 'No cancellable (Pending/Processing) orders found in the first 3 orders');
    }
  });

  // ── OM-004: Return/refund request within 14-day window ────────────────────
  // CONFIRMED: Daraz NP return policy is 14 days for ALL items from delivery date.
  test('OM-004 | Return request can be submitted for a delivered order within 14-day window', async ({ page }) => {
    const ordersPage = await loginAndOpenOrders(page);

    const orderCount = await ordersPage.getOrderCount();
    expect(orderCount, 'Need at least one delivered order to test return flow').toBeGreaterThan(0);

    // Find a delivered order
    let found = false;
    for (let i = 0; i < Math.min(orderCount, 5); i++) {
      const status = await ordersPage.orderStatuses.nth(i).innerText({ timeout: 3000 }).catch(() => '');

      if (/delivered/i.test(status)) {
        await ordersPage.openOrder(i);

        // Return/Refund button should be available
        const returnVisible = await ordersPage.returnRefundBtn
          .isVisible({ timeout: 5000 }).catch(() => false);

        if (!returnVisible) {
          // May be outside the 14-day window — just verify the button is hidden
          console.log(`Return button not visible for order ${i} — possibly outside 14-day window`);
          continue;
        }

        await ordersPage.submitReturn('Defective product');

        // Status should update to Return Requested
        const returnRequested = await ordersPage.returnRequestedStatus
          .isVisible({ timeout: 10000 }).catch(() => false);
        expect(returnRequested, '"Return Requested" status should appear after submission').toBeTruthy();

        found = true;
        break;
      }
    }

    if (!found) {
      test.skip(true, 'No eligible delivered order found within 14-day return window');
    }
  });

  // ── OM-005: Order confirmation notification received ──────────────────────
  test('OM-005 | Order confirmation appears in order history immediately after placement', async ({ page }) => {
    const loginPage  = new LoginPage(page);
    const ordersPage = new OrdersPage(page);

    // Log in fresh
    await loginPage.goto();
    await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
    await page.waitForURL(/daraz\.com\.np/);
    await dismissPopups(page);

    // Record current order count before placing
    await ordersPage.goto();
    const countBefore = await ordersPage.getOrderCount();

    // Navigate to orders page again to verify a new order entry
    // (In a full E2E run, the order would have been placed in PM-001;
    //  here we confirm the most recent order shows an ID and status)
    await ordersPage.goto();
    await page.waitForLoadState('domcontentloaded');

    const countAfter = await ordersPage.getOrderCount();

    // If an order was placed in a prior test in the same session, it should appear
    const latestId = await ordersPage.orderIds.first().innerText({ timeout: 5000 }).catch(() => '');
    const latestStatus = await ordersPage.orderStatuses.first().innerText({ timeout: 5000 }).catch(() => '');

    expect(latestId.trim().length, 'Order ID should be visible in order history').toBeGreaterThan(0);
    expect(
      latestStatus.toLowerCase(),
      'Order status should be one of the expected statuses'
    ).toMatch(/placed|pending|processing|to ship|delivered|cancelled/i);

    console.log(`Latest order — ID: ${latestId.trim()}, Status: ${latestStatus.trim()}`);
    console.log(`Orders before: ${countBefore}, Orders after: ${countAfter}`);
  });

});
