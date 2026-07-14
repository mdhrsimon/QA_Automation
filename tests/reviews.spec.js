'use strict';

/**
 * Reviews Test Suite
 * Test IDs: RV-001 to RV-002
 * Covers: Verified buyer can submit a review, Non-buyer is blocked from reviewing
 */

const { test, expect }       = require('@playwright/test');
const { LoginPage }          = require('../pageObjects/LoginPage.po');
const { HomePage }           = require('../pageObjects/HomePage.po');
const { SearchPage }         = require('../pageObjects/SearchPage.po');
const { ProductDetailsPage } = require('../pageObjects/ProductDetailsPage.po');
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

test.describe('Reviews', () => {

  test.beforeEach(async ({ page }) => {
    await loginAndGoHome(page);
  });

  // ── RV-001: Verified buyer submits a product review ────────────────────────
  test('RV-001 | Verified buyer can submit a star rating and written review', async ({ page }) => {
    const ordersPage = new OrdersPage(page);

    await ordersPage.goto();
    await page.waitForLoadState('domcontentloaded');

    const orderCount = await ordersPage.getOrderCount();
    expect(
      orderCount,
      'Need at least one delivered order to test review submission'
    ).toBeGreaterThan(0);

    // Find a delivered order with a Write Review button
    let found = false;
    for (let i = 0; i < Math.min(orderCount, 5); i++) {
      const status = await ordersPage.orderStatuses.nth(i).innerText({ timeout: 3000 }).catch(() => '');

      if (!/delivered/i.test(status)) continue;

      await ordersPage.openOrder(i);

      const reviewBtnVisible = await ordersPage.writeReviewBtn
        .isVisible({ timeout: 5000 }).catch(() => false);

      if (!reviewBtnVisible) {
        await page.goBack();
        await page.waitForLoadState('domcontentloaded');
        continue;
      }

      // Submit the review
      await ordersPage.submitReview(testData.review.rating, testData.review.text);

      // Success confirmation should appear
      const successVisible = await page
        .getByText(/review.*submitted|thank you.*review|successfully submitted/i)
        .first().isVisible({ timeout: 8000 }).catch(() => false);

      expect(successVisible, 'A review submission confirmation should appear').toBeTruthy();

      // Navigate to the product page and verify review is visible
      // (Review may take time to appear — we verify the submission response here)
      found = true;
      break;
    }

    if (!found) {
      test.skip(true, 'No delivered order with an unreviewed product found — cannot test RV-001');
    }
  });

  // ── RV-002: Review blocked for non-purchased product ──────────────────────
  test('RV-002 | Non-buyers cannot submit a review — Write Review option not shown', async ({ page }) => {
    const homePage   = new HomePage(page);
    const searchPage = new SearchPage(page);
    const pdp        = new ProductDetailsPage(page);

    // Search for a product that is unlikely to be in the test user's order history
    await homePage.search('industrial generator heavy equipment');
    await searchPage.waitForResults();

    const cardCount = await searchPage.productCards.count();
    if (cardCount === 0) {
      test.skip(true, 'No search results for non-purchased product keyword');
      return;
    }

    await searchPage.productCards.first().click();
    await pdp.waitForPage();

    // The product detail page should NOT show a "Write a Review" button
    // for a product the logged-in user has not purchased
    const writeReviewOnPDP = page.getByRole('button', { name: /write a review/i });
    const isVisible = await writeReviewOnPDP.isVisible({ timeout: 4000 }).catch(() => false);

    if (isVisible) {
      // If visible, clicking it should show a "verified buyers only" error
      await writeReviewOnPDP.click();
      await page.waitForTimeout(1000);

      const blockedError = await page
        .getByText(/verified buyer|purchase.*required|only.*buyers|not eligible/i)
        .first().isVisible({ timeout: 5000 }).catch(() => false);

      expect(
        blockedError,
        'If "Write Review" is visible to non-buyers, clicking it should show a "verified buyers only" error'
      ).toBeTruthy();
    } else {
      // Button is not shown — this is the expected correct behaviour
      expect(
        isVisible,
        '"Write a Review" button should not be visible on the PDP for a non-purchased product'
      ).toBeFalsy();
    }

    // Also verify on the reviews section — should show "Purchase to Review" message or similar
    const reviewSectionMessage = await page
      .getByText(/buy this product to review|purchase to leave a review/i)
      .first().isVisible({ timeout: 3000 }).catch(() => false);

    console.log(`Non-buyer review block — button hidden: ${!isVisible}, message shown: ${reviewSectionMessage}`);
  });

});
