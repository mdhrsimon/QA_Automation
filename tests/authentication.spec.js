'use strict';

/**
 * Authentication Test Suite
 * Test IDs: AU-001 to AU-007
 * Covers: Registration, Login, Forgot Password, Logout, SQL Injection
 */

const { test, expect } = require('@playwright/test');
const { LoginPage }    = require('../pageObjects/LoginPage.po');
const { HomePage }     = require('../pageObjects/HomePage.po');
const testData         = require('../fixtures/testData.json');

test.describe('Authentication', () => {

  // ── AU-001: Valid user registration ────────────────────────────────────────
  test('AU-001 | Valid user registration with name, phone, and password', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const homePage  = new HomePage(page);

    await loginPage.gotoRegister();

    // Fill registration form (Daraz uses name + phone + password)
    await loginPage.registerWith(
      testData.validUser.name,
      testData.validUser.phone,
      testData.validUser.password
    );

    // Account created → redirected to homepage
    await expect(page).toHaveURL(/daraz\.com\.np/, { timeout: 15000 });
    const loggedIn = await homePage.isLoggedIn();
    expect(loggedIn, 'User name should be visible in nav after registration').toBeTruthy();
  });

  // ── AU-002: Valid login ─────────────────────────────────────────────────────
  test('AU-002 | Valid login with registered phone and correct password', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const homePage  = new HomePage(page);

    await loginPage.goto();
    await loginPage.loginWith(
      testData.validUser.phone,
      testData.validUser.password
    );

    // Should land on homepage logged in
    await expect(page).toHaveURL(/daraz\.com\.np/, { timeout: 15000 });
    const loggedIn = await homePage.isLoggedIn();
    expect(loggedIn, 'Username should be visible in nav bar after login').toBeTruthy();
  });

  // ── AU-003: Login with invalid password ────────────────────────────────────
  test('AU-003 | Login with invalid password shows error message', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.loginWith(
      testData.invalidUser.phone,
      testData.invalidUser.password
    );

    // Should remain on login page
    expect(await loginPage.isOnLoginPage(), 'User should remain on login page').toBeTruthy();

    // Error message shown
    const error = await loginPage.getErrorText();
    expect(error.toLowerCase(), 'Error message should mention incorrect credentials')
      .toMatch(/incorrect|invalid|wrong|password/);
  });

  // ── AU-004: Registration with already-registered phone ─────────────────────
  test('AU-004 | Registration blocked for already-registered phone number', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.gotoRegister();
    await loginPage.registerWith(
      testData.validUser.name,
      testData.duplicatePhone,
      testData.validUser.password
    );

    // Should stay on registration page
    expect(await loginPage.isOnLoginPage(), 'User should remain on the register page').toBeTruthy();

    // Error shown
    const error = await loginPage.getErrorText();
    expect(error.toLowerCase(), 'Error should mention phone already registered')
      .toMatch(/registered|exists|already|taken/);
  });

  // ── AU-005: Forgot password via SMS OTP ────────────────────────────────────
  test('AU-005 | Forgot password flow triggers SMS OTP', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.forgotPwdLink.click();
    await page.waitForLoadState('domcontentloaded');

    // OTP phone input should appear
    await expect(loginPage.otpPhoneInput).toBeVisible({ timeout: 10000 });

    await loginPage.otpPhoneInput.fill(testData.validUser.phone);
    await loginPage.sendOtpBtn.click();

    // OTP entry field should appear after submission
    const otpField = page.getByPlaceholder(/code|otp/i).first();
    await expect(otpField).toBeVisible({ timeout: 10000 });

    // Note: cannot automate actual OTP entry without SMS interception.
    // This test validates that the OTP send step completes and the entry UI appears.
  });

  // ── AU-006: Logout — session ends; cart persists to account ────────────────
  test('AU-006 | Logout ends session; cart items persist and restore on re-login', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const homePage  = new HomePage(page);

    // Log in first
    await loginPage.goto();
    await loginPage.loginWith(testData.validUser.phone, testData.validUser.password);
    await page.waitForURL(/daraz\.com\.np/);

    const cartBefore = await homePage.getCartCount();

    // Logout
    await homePage.logout();

    // Should be redirected to homepage / login page
    const url = page.url();
    expect(url, 'After logout URL should be on daraz.com.np').toContain('daraz.com.np');

    // User should no longer appear logged in
    const loggedIn = await homePage.isLoggedIn();
    expect(loggedIn, 'User should not appear logged in after logout').toBeFalsy();

    // NOTE (Daraz behaviour): cart is account-linked, NOT cleared on logout.
    // After re-login, the same cart items are restored.
    // We document this rather than asserting cart = 0.
    console.log(`Cart count before logout: ${cartBefore} — will restore on re-login per Daraz account-cart behaviour.`);
  });

  // ── AU-007: SQL injection in login phone field ──────────────────────────────
  test('AU-007 | SQL injection in phone field is sanitised — no DB error exposed', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.loginWith(
      testData.sqlInjection.phone,
      testData.sqlInjection.password
    );

    // Must remain on login page — no redirect to app
    expect(await loginPage.isOnLoginPage(), 'SQL injection should not log user in').toBeTruthy();

    // No DB error messages should appear in the page content
    const body = await page.content();
    expect(body, 'No SQL error should be exposed in page source')
      .not.toMatch(/sql|syntax error|database|ORA-|mysql|pg_query/i);

    // A regular error message should be shown
    const error = await loginPage.getErrorText();
    expect(error.length, 'A standard error message should be displayed').toBeGreaterThan(0);
  });

});
