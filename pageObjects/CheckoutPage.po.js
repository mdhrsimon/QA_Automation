'use strict';

class CheckoutPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Address selection
    this.savedAddresses      = page.locator('[class*="address-item"], [data-qa-locator="saved-address"]');
    this.addNewAddressBtn    = page.getByRole('button', { name: /add new address|add address/i }).first();

    // New address form fields
    this.fullNameInput       = page.getByPlaceholder(/full name/i).first();
    this.phoneInput          = page.getByPlaceholder(/phone number/i).first();
    this.cityInput           = page.getByPlaceholder(/city/i).first();
    this.streetInput         = page.getByPlaceholder(/street|address/i).first();
    this.districtInput       = page.getByPlaceholder(/district/i).first();
    this.saveAddressBtn      = page.getByRole('button', { name: /save/i }).first();

    // Shipping
    this.shippingFeeDisplay  = page.locator('[class*="shipping-fee"], [data-qa-locator="shipping-fee"]').first();

    // Order summary
    this.orderSummaryItems   = page.locator('[class*="order-item"], [data-qa-locator="order-item"]');
    this.grandTotal          = page.locator('[class*="grand-total"], [data-qa-locator="grand-total"]').first();

    // Validation errors
    this.fieldErrors         = page.locator('[class*="field-error"], [class*="input-error"]');

    // Payment selection
    this.codOption           = page.getByText(/cash on delivery/i).first();
    this.cardOption          = page.getByText(/credit.*debit card|card/i).first();
    this.esewaOption         = page.getByText(/esewa/i).first();
    this.khaltiOption        = page.getByText(/khalti|ime pay/i).first();

    // Confirmation
    this.placeOrderBtn       = page.getByRole('button', { name: /place order|confirm order/i }).first();
    this.orderConfirmationId = page.locator('[class*="order-id"], [data-qa-locator="order-id"]').first();
    this.confirmationPage    = page.locator('[class*="order-confirm"], [class*="thank-you"]').first();
  }

  async selectSavedAddress(index = 0) {
    await this.savedAddresses.nth(index).click();
  }

  async fillNewAddress(data) {
    await this.addNewAddressBtn.click();
    await this.fullNameInput.fill(data.fullName);
    await this.phoneInput.fill(data.phone);
    if (data.city) await this.cityInput.fill(data.city);
    if (data.street) await this.streetInput.fill(data.street);
    if (data.district) await this.districtInput.fill(data.district);
    await this.saveAddressBtn.click();
    await this.page.waitForTimeout(1000);
  }

  async getShippingFee() {
    const text = await this.shippingFeeDisplay.innerText({ timeout: 5000 });
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async getGrandTotal() {
    const text = await this.grandTotal.innerText({ timeout: 5000 });
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async getFieldErrors() {
    return await this.fieldErrors.count();
  }

  async selectCOD() {
    await this.codOption.click();
  }

  async selectCard() {
    await this.cardOption.click();
  }

  async selectESewa() {
    await this.esewaOption.click();
  }

  async placeOrder() {
    await this.placeOrderBtn.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getOrderId() {
    try {
      return await this.orderConfirmationId.innerText({ timeout: 10000 });
    } catch {
      return null;
    }
  }

  async isConfirmationPageVisible() {
    return await this.confirmationPage.isVisible({ timeout: 10000 }).catch(() => false);
  }
}

module.exports = { CheckoutPage };
