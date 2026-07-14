'use strict';

class OrdersPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Order list
    this.orderItems        = page.locator('[class*="order-item"], [data-qa-locator="order-item"]');
    this.orderIds          = page.locator('[class*="order-id"], [data-qa-locator="order-id"]');
    this.orderStatuses     = page.locator('[class*="order-status"], [data-qa-locator="order-status"]');

    // Order detail actions
    this.trackOrderBtn     = page.getByRole('button', { name: /track/i }).first();
    this.cancelOrderBtn    = page.getByRole('button', { name: /cancel/i }).first();
    this.returnRefundBtn   = page.getByRole('button', { name: /return|refund/i }).first();
    this.writeReviewBtn    = page.getByRole('button', { name: /write a review/i }).first();

    // Tracking
    this.trackingSteps     = page.locator('[class*="tracking-step"], [class*="track-node"]');
    this.activeTrackStep   = page.locator('[class*="tracking-step--active"], [class*="active"]').first();
    this.estimatedDelivery = page.locator('[class*="estimated-delivery"], [class*="delivery-date"]').first();

    // Cancellation
    this.cancelReasonSelect= page.locator('select[name*="reason"], [class*="cancel-reason"]').first();
    this.confirmCancelBtn  = page.getByRole('button', { name: /confirm|yes/i }).first();
    this.cancelledStatus   = page.getByText(/cancelled/i).first();

    // Return form
    this.returnReasonSelect= page.locator('select[name*="reason"], [class*="return-reason"]').first();
    this.uploadImageInput  = page.locator('input[type="file"]').first();
    this.submitReturnBtn   = page.getByRole('button', { name: /submit/i }).first();
    this.returnRequestedStatus = page.getByText(/return requested/i).first();

    // Review form
    this.starRatings       = page.locator('[class*="star-item"], [class*="rating-star"]');
    this.reviewTextarea    = page.getByPlaceholder(/write.*review|your review/i).first();
    this.submitReviewBtn   = page.getByRole('button', { name: /submit/i }).first();
  }

  async goto() {
    await this.page.goto('https://my.daraz.com.np/customer/order/index/');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getOrderCount() {
    return await this.orderItems.count();
  }

  async openOrder(index = 0) {
    await this.orderItems.nth(index).click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async clickTrackOrder() {
    await this.trackOrderBtn.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getTrackingStepsCount() {
    return await this.trackingSteps.count();
  }

  async isActiveStepVisible() {
    return await this.activeTrackStep.isVisible({ timeout: 5000 }).catch(() => false);
  }

  async cancelOrder(reason = null) {
    await this.cancelOrderBtn.click();
    if (reason) {
      await this.cancelReasonSelect.selectOption({ label: reason }).catch(() => {});
    }
    await this.confirmCancelBtn.click();
    await this.page.waitForTimeout(1500);
  }

  async submitReturn(reason = null) {
    await this.returnRefundBtn.click();
    if (reason) {
      await this.returnReasonSelect.selectOption({ label: reason }).catch(() => {});
    }
    await this.submitReturnBtn.click();
    await this.page.waitForTimeout(1500);
  }

  async submitReview(starIndex, reviewText) {
    await this.writeReviewBtn.click();
    await this.starRatings.nth(starIndex - 1).click(); // 1-indexed
    await this.reviewTextarea.fill(reviewText);
    await this.submitReviewBtn.click();
    await this.page.waitForTimeout(1500);
  }

  async getFirstOrderStatus() {
    try {
      return await this.orderStatuses.first().innerText({ timeout: 5000 });
    } catch {
      return '';
    }
  }
}

module.exports = { OrdersPage };
