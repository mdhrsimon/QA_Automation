'use strict';

/**
 * PaymentPage Page Object
 * Handles card entry, wallet selection, and OTP flows at the payment gateway step.
 * NOTE: eSewa and Khalti (formerly IME Pay — merged July 2025) are the supported wallets on daraz.com.np.
 */
class PaymentPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Payment method tabs/options
    this.codOption     = page.getByText(/cash on delivery/i).first();
    this.cardOption    = page.getByText(/credit.*debit|debit.*credit/i).first();
    this.esewaOption   = page.getByText(/esewa/i).first();
    this.khaltiOption  = page.getByText(/khalti|ime pay/i).first();

    // Card fields (may be inside an iframe from payment gateway)
    this.cardFrame     = page.frameLocator('iframe[src*="payment"], iframe[title*="card"]');
    this.cardNumber    = this.cardFrame.getByPlaceholder(/card number/i);
    this.cardExpiry    = this.cardFrame.getByPlaceholder(/mm.*yy|expiry/i);
    this.cardCVV       = this.cardFrame.getByPlaceholder(/cvv|cvc/i);
    this.cardName      = this.cardFrame.getByPlaceholder(/name on card/i);

    // OTP step
    this.otpInput      = page.getByPlaceholder(/otp|verification code/i).first();
    this.otpSubmitBtn  = page.getByRole('button', { name: /verify|confirm|submit/i }).first();

    // Decline / error messages
    this.declineMsg    = page.getByText(/declined|expired|invalid card|payment failed/i).first();
    this.timeoutMsg    = page.getByText(/timeout|could not process|try again/i).first();

    // Place order / pay button (final CTA on payment page)
    this.payNowBtn     = page.getByRole('button', { name: /pay now|place order|confirm/i }).first();
  }

  async selectCOD() {
    await this.codOption.click();
  }

  async selectCard() {
    await this.cardOption.click();
    await this.page.waitForTimeout(500);
  }

  async selectESewa() {
    await this.esewaOption.click();
  }

  async selectKhalti() {
    await this.khaltiOption.click();
  }

  async fillCardDetails(card) {
    try {
      // Try iframe first
      await this.cardNumber.fill(card.number, { timeout: 5000 });
      await this.cardExpiry.fill(card.expiry);
      await this.cardCVV.fill(card.cvv);
      if (card.name) await this.cardName.fill(card.name);
    } catch {
      // Fallback: card fields directly on main page
      await this.page.getByPlaceholder(/card number/i).fill(card.number).catch(() => {});
      await this.page.getByPlaceholder(/mm.*yy|expiry/i).fill(card.expiry).catch(() => {});
      await this.page.getByPlaceholder(/cvv|cvc/i).fill(card.cvv).catch(() => {});
      if (card.name) {
        await this.page.getByPlaceholder(/name on card/i).fill(card.name).catch(() => {});
      }
    }
  }

  async submitPayment() {
    await this.payNowBtn.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async isDeclined() {
    return await this.declineMsg.isVisible({ timeout: 8000 }).catch(() => false);
  }

  async isOTPStepVisible() {
    return await this.otpInput.isVisible({ timeout: 8000 }).catch(() => false);
  }

  async isWalletRedirected() {
    return !!page.url().match(/esewa|khalti|imepay/i);
  }
}

module.exports = { PaymentPage };
