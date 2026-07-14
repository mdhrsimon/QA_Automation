'use strict';

class ProductDetailsPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Images
    this.mainImage       = page.locator('.pdp-mod-main-pic img, [class*="gallery-preview"] img').first();
    this.thumbnails      = page.locator('.item-gallery__thumbnail-item, [class*="thumbnail"]');
    this.zoomContainer   = page.locator('.pdp-mod-main-pic, [class*="gallery-preview"]').first();

    // Pricing
    this.sellingPrice    = page.locator('[class*="pdp-price_type_normal"], .pdp-price').first();
    this.originalPrice   = page.locator('[class*="pdp-price_type_deleted"], [class*="origin-price"]').first();
    this.discountBadge   = page.locator('[class*="pdp-product-badge"], [class*="discount-badge"]').first();

    // Variants
    this.variantOptions  = page.locator('[class*="sku-variable"], [class*="sku-item"]');
    this.stockStatus     = page.locator('[class*="stock"], [data-qa-locator="stock-status"]').first();

    // Quantity
    this.qtyDecrBtn      = page.locator('[class*="quantity-btn--minus"], button[data-action="minus"]').first();
    this.qtyIncrBtn      = page.locator('[class*="quantity-btn--plus"], button[data-action="plus"]').first();
    this.qtyInput        = page.locator('input[class*="quantity-input"], input[data-qa-locator="qty-input"]').first();

    // CTA buttons
    this.addToCartBtn    = page.getByRole('button', { name: /add to cart/i }).first();
    this.buyNowBtn       = page.getByRole('button', { name: /buy now/i }).first();
    this.outOfStockLabel = page.getByText(/out of stock/i).first();
    this.notifyMeBtn     = page.getByRole('button', { name: /notify me/i }).first();

    // Write review button (from order history)
    this.writeReviewBtn  = page.getByRole('button', { name: /write a review/i }).first();
  }

  async waitForPage() {
    await this.page.waitForLoadState('domcontentloaded');
    await this.sellingPrice.waitFor({ state: 'visible', timeout: 15000 });
  }

  async clickThumbnail(index) {
    await this.thumbnails.nth(index).click();
  }

  async selectVariant(index) {
    await this.variantOptions.nth(index).click();
    await this.page.waitForTimeout(500);
  }

  async getSellingPrice() {
    const text = await this.sellingPrice.innerText();
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async getOriginalPrice() {
    const text = await this.originalPrice.innerText();
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async getDiscountPercent() {
    const text = await this.discountBadge.innerText();
    return parseInt(text.replace(/[^0-9]/g, ''), 10);
  }

  async setQuantity(qty) {
    await this.qtyInput.fill(String(qty));
    await this.qtyInput.press('Tab');
  }

  async decrementQty() {
    await this.qtyDecrBtn.click();
  }

  async incrementQty() {
    await this.qtyIncrBtn.click();
  }

  async getQuantityValue() {
    return parseInt(await this.qtyInput.inputValue(), 10);
  }

  async addToCart() {
    await this.addToCartBtn.click();
    await this.page.waitForTimeout(1000);
  }

  async isOutOfStock() {
    return await this.outOfStockLabel.isVisible({ timeout: 3000 }).catch(() => false);
  }

  async isAddToCartDisabled() {
    return await this.addToCartBtn.isDisabled({ timeout: 3000 }).catch(() => true);
  }
}

module.exports = { ProductDetailsPage };
