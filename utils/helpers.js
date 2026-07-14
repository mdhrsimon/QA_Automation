'use strict';

/**
 * Daraz automation helper utilities
 */

/**
 * Dismiss any cookie consent / popup that appears on the site
 * @param {import('@playwright/test').Page} page
 */
async function dismissPopups(page) {
  const selectors = [
    'button[data-spm="close"]',
    '.next-dialog-close',
    '.close-btn',
    '[aria-label="Close"]',
    'button.pdp-close',
  ];
  for (const sel of selectors) {
    try {
      const el = page.locator(sel).first();
      if (await el.isVisible({ timeout: 2000 })) {
        await el.click();
      }
    } catch { /* ignore */ }
  }
}

/**
 * Scroll the page down to trigger lazy loading
 * @param {import('@playwright/test').Page} page
 * @param {number} times - how many times to scroll
 */
async function lazyScroll(page, times = 3) {
  for (let i = 0; i < times; i++) {
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(500);
  }
}

/**
 * Wait for network to be idle (no pending requests)
 * @param {import('@playwright/test').Page} page
 */
async function waitForNetworkIdle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
}

/**
 * Safely get visible text from a locator, returns '' on failure
 * @param {import('@playwright/test').Locator} locator
 */
async function safeText(locator) {
  try {
    return await locator.innerText({ timeout: 5000 });
  } catch {
    return '';
  }
}

/**
 * Extract numeric price from a string like "NPR 1,500" => 1500
 * @param {string} text
 */
function parsePrice(text) {
  return parseInt(text.replace(/[^0-9]/g, ''), 10);
}

/**
 * Measure the time (ms) a page action takes
 * @param {Function} asyncFn
 */
async function measureMs(asyncFn) {
  const start = Date.now();
  await asyncFn();
  return Date.now() - start;
}

module.exports = { dismissPopups, lazyScroll, waitForNetworkIdle, safeText, parsePrice, measureMs };
