'use strict';

class LoginPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Sign In tab / fields
    this.phoneInput      = page.getByPlaceholder(/phone number/i).first();
    this.passwordInput   = page.getByPlaceholder(/password/i).first();
    this.signInSubmit    = page.getByRole('button', { name: /sign in/i }).first();
    this.errorMsg        = page.locator('.error-message, .login-box--error, [class*="error"]').first();

    // Sign Up tab / fields
    this.signUpTab       = page.getByRole('tab', { name: /sign up/i }).first();
    this.nameInput       = page.getByPlaceholder(/full name/i).first();
    this.phoneRegInput   = page.getByPlaceholder(/phone/i).first();
    this.passwordRegInput= page.getByPlaceholder(/password/i).first();
    this.signUpSubmit    = page.getByRole('button', { name: /sign up/i }).first();
    this.regErrorMsg     = page.locator('[class*="error"], [class*="Error"]').first();

    // Forgot password
    this.forgotPwdLink   = page.getByRole('link', { name: /forgot password/i }).first();
    this.otpPhoneInput   = page.getByPlaceholder(/phone/i).first();
    this.sendOtpBtn      = page.getByRole('button', { name: /send/i }).first();
    this.otpInput        = page.getByPlaceholder(/enter.*code|otp/i).first();
    this.newPwdInput     = page.getByPlaceholder(/new password/i).first();
    this.confirmPwdInput = page.getByPlaceholder(/confirm/i).first();
    this.resetPwdBtn     = page.getByRole('button', { name: /reset|submit/i }).first();
  }

  async goto() {
    await this.page.goto('https://member.daraz.com.np/user/login');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async gotoRegister() {
    await this.page.goto('https://member.daraz.com.np/user/register');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async loginWith(phone, password) {
    await this.phoneInput.fill(phone);
    await this.passwordInput.fill(password);
    await this.signInSubmit.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async registerWith(name, phone, password) {
    await this.nameInput.fill(name);
    await this.phoneRegInput.fill(phone);
    await this.passwordRegInput.fill(password);
    await this.signUpSubmit.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getErrorText() {
    try {
      return await this.errorMsg.innerText({ timeout: 5000 });
    } catch {
      return '';
    }
  }

  async isOnLoginPage() {
    return this.page.url().includes('member.daraz.com.np');
  }
}

module.exports = { LoginPage };
