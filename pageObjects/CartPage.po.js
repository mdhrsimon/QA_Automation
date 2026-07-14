'use strict';

class CartPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Cart items
    this.cartItems        = page.locator('[class*="cart-item"], [data-qa-locator="cart-item"]');
    this.emptyCartMsg     = page.getByText(/your cart is empty|no items/i).first();

    // Per-item controls
    this.qtyDecrBtns      = page.locator('[class*="qty-btn--minus"], [data-action="minus"]');
    this.qtyIncrBtns      = page.locator('[class*="qty-btn--plus"], [data-action="plus"]');
    this.qtyInputs        = page.locator('input[class*="quantity-input"]');
    this.deleteItemBtns   = page.locator('[class*="delete-btn"], button[data-action="delete"]');

    // Totals
    this.orderTotal       = page.locator('[class*="order-summary-total"], [data-qa-locator="total-price"]').first();
    this.subtotal         = page.locator('[class*="order-subtotal"]').first();

    // Seller groupings
    this.sellerGroups     = page.locator('[class*="seller-section"], [data-qa-locator="seller-group"]');

    // Voucher
    this.voucherInput     = page.getByPlaceholder(/voucher|promo code/i).first();
    this.voucherApplyBtn  = page.getByRole('button', { name: /apply/i }).first();
    this.voucherError     = page.locator('[class*="voucher-error"], [class*="coupon-error"]').first();
    this.appliedVoucher   = page.locator('[class*="voucher-applied"], [class*="coupon-applied"]').first();

    // Checkout button
    this.proceedBtn       = page.getByRole('button', { name: /proceed to checkout|checkout/i }).first();
  }

  async goto() {
    await this.page.goto('https://cart.daraz.com.np/cart');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getItemCount() {
    return await this.cartItems.count();
  }

  async getTotalPrice() {
    const text = await this.orderTotal.innerText({ timeout: 5000 });
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async incrementItemQty(itemIndex = 0) {
    await this.qtyIncrBtns.nth(itemIndex).click();
    await this.page.waitForTimeout(800);
  }

  async decrementItemQty(itemIndex = 0) {
    await this.qtyDecrBtns.nth(itemIndex).click();
    await this.page.waitForTimeout(800);
  }

  async removeItem(itemIndex = 0) {
    await this.deleteItemBtns.nth(itemIndex).click();
    // Handle confirmation dialog if present
    this.page.once('dialog', dialog => dialog.accept());
    await this.page.waitForTimeout(1000);
  }

  async applyVoucher(code) {
    await this.voucherInput.fill(code);
    await this.voucherApplyBtn.click();
    await this.page.waitForTimeout(1000);
  }

  async getVoucherErrorText() {
    try {
      return await this.voucherError.innerText({ timeout: 5000 });
    } catch {
      return '';
    }
  }

  async isVoucherApplied() {
    return await this.appliedVoucher.isVisible({ timeout: 3000 }).catch(() => false);
  }

  async getSellerGroupCount() {
    return await this.sellerGroups.count();
  }

  async proceedToCheckout() {
    await this.proceedBtn.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async isCartEmpty() {
    return await this.emptyCartMsg.isVisible({ timeout: 3000 }).catch(() => false);
  }
}

module.exports = { CartPage };
