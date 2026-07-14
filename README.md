# Daraz.com.np — Playwright E2E Automation

> **Live site:** https://www.daraz.com.np  
> **Framework:** Playwright Test v1.59.1 · Node.js · JavaScript  
> **Test cases:** 44 (AU × 7 · SR × 4 · PD × 5 · CT × 7 · CO × 5 · PM × 6 · OM × 5 · RV × 2 · PF × 3)

---

## Project Structure

```
daraz-automation/
├── playwright.config.js          # Global config — baseURL, browsers, timeouts, reporters
├── package.json
│
├── fixtures/
│   └── testData.json             # All test data (credentials, keywords, prices, vouchers)
│
├── pageObjects/                  # Page Object Model — one class per page
│   ├── HomePage.po.js
│   ├── LoginPage.po.js
│   ├── SearchPage.po.js
│   ├── ProductDetailsPage.po.js
│   ├── CartPage.po.js
│   ├── CheckoutPage.po.js
│   ├── PaymentPage.po.js
│   └── OrdersPage.po.js
│
├── tests/                        # One spec file per module
│   ├── authentication.spec.js    # AU-001 → AU-007
│   ├── search.spec.js            # SR-001 → SR-004
│   ├── product.spec.js           # PD-001 → PD-005
│   ├── cart.spec.js              # CT-001 → CT-007
│   ├── checkout.spec.js          # CO-001 → CO-005
│   ├── payment.spec.js           # PM-001 → PM-006
│   ├── orderManagement.spec.js   # OM-001 → OM-005
│   ├── reviews.spec.js           # RV-001 → RV-002
│   └── performance.spec.js       # PF-001 → PF-003
│
├── utils/
│   └── helpers.js                # dismissPopups, lazyScroll, measureMs, parsePrice
│
└── reports/
    └── html/                     # Auto-generated HTML report
```

---

## Setup

### 1. Install dependencies
```bash
npm install
npx playwright install --with-deps
```

### 2. Configure test credentials
Edit `fixtures/testData.json` and update:
```json
{
  "validUser": {
    "phone": "98XXXXXXXX",      ← your registered Daraz NP phone
    "password": "YourPassword"  ← your Daraz NP password
  }
}
```
> ⚠️ Never commit real credentials. Use environment variables in CI (see below).

### 3. Environment variables (CI / dotenv)
```bash
export DARAZ_PHONE=98XXXXXXXX
export DARAZ_PASSWORD=YourPassword
```
Then replace hardcoded values in `testData.json` with `process.env.DARAZ_PHONE` etc. inside your spec files.

---

## Running Tests

| Command | Description |
|---|---|
| `npm test` | Run all tests (headless) |
| `npm run test:auth` | Authentication only (AU-001–007) |
| `npm run test:search` | Search & Filter (SR-001–004) |
| `npm run test:product` | Product Page (PD-001–005) |
| `npm run test:cart` | Shopping Cart (CT-001–007) |
| `npm run test:checkout` | Checkout (CO-001–005) |
| `npm run test:payment` | Payment (PM-001–006) |
| `npm run test:orders` | Order Management (OM-001–005) |
| `npm run test:reviews` | Reviews (RV-001–002) |
| `npm run test:perf` | Performance (PF-001–003) |
| `npm run test:headed` | Run in visible browser |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run test:debug` | Step-through debugger |
| `npm run report` | Open HTML report |

---

## Test Coverage Map

| ID | Test Name | Module File |
|---|---|---|
| AU-001 | Valid user registration | authentication.spec.js |
| AU-002 | Valid login with phone + password | authentication.spec.js |
| AU-003 | Login with invalid password | authentication.spec.js |
| AU-004 | Registration with duplicate phone | authentication.spec.js |
| AU-005 | Forgot password via SMS OTP | authentication.spec.js |
| AU-006 | Logout — session ends, cart persists | authentication.spec.js |
| AU-007 | SQL injection in login field | authentication.spec.js |
| SR-001 | Search with valid keyword | search.spec.js |
| SR-002 | Filter by price range | search.spec.js |
| SR-003 | Brand + category filter combined | search.spec.js |
| SR-004 | Sort by Price: Low to High | search.spec.js |
| PD-001 | Product images + zoom | product.spec.js |
| PD-002 | Variant selection updates price/stock | product.spec.js |
| PD-003 | Out-of-stock CTA | product.spec.js |
| PD-004 | Discount % calculation | product.spec.js |
| PD-005 | Quantity boundary validation | product.spec.js |
| CT-001 | Add single item to cart | cart.spec.js |
| CT-002 | Multi-seller grouping in cart | cart.spec.js |
| CT-003 | Update quantity — total recalculates | cart.spec.js |
| CT-004 | Remove item from cart | cart.spec.js |
| CT-005 | Apply valid voucher | cart.spec.js |
| CT-006 | Apply expired/invalid voucher | cart.spec.js |
| CT-007 | Stacked discounts + voucher total | cart.spec.js |
| CO-001 | Checkout with saved address | checkout.spec.js |
| CO-002 | Add new address at checkout | checkout.spec.js |
| CO-003 | Incomplete address blocked | checkout.spec.js |
| CO-004 | Shipping fee per region | checkout.spec.js |
| CO-005 | Order summary accuracy | checkout.spec.js |
| PM-001 | COD order placement | payment.spec.js |
| PM-002 | Valid card payment | payment.spec.js |
| PM-003 | Expired card declined | payment.spec.js |
| PM-004 | eSewa / Khalti (formerly IME Pay) wallet | payment.spec.js |
| PM-005 | Gateway timeout handled gracefully | payment.spec.js |
| PM-006 | Double-click Place Order prevented | payment.spec.js |
| OM-001 | View order history | orderManagement.spec.js |
| OM-002 | Real-time order tracking | orderManagement.spec.js |
| OM-003 | Cancel order before dispatch | orderManagement.spec.js |
| OM-004 | Return within 14-day window | orderManagement.spec.js |
| OM-005 | Order confirmation notification | orderManagement.spec.js |
| RV-001 | Verified buyer submits review | reviews.spec.js |
| RV-002 | Non-buyer review blocked | reviews.spec.js |
| PF-001 | Homepage loads ≤ 3s | performance.spec.js |
| PF-002 | Search results ≤ 2s | performance.spec.js |
| PF-003 | Mobile 375px responsiveness | performance.spec.js |

---

## Key Design Decisions

### Locator Strategy (priority order)
1. `page.getByRole()` — semantic, most resilient
2. `page.getByPlaceholder()` — for form inputs
3. `page.getByText()` — for labels and CTAs
4. CSS selectors with `[data-qa-locator]` attributes
5. CSS class patterns as last resort (Daraz uses generated class names)

### Dynamic Content Handling
- **Lazy loading:** `lazyScroll()` in `utils/helpers.js` wheels the viewport to trigger product card rendering
- **Popups/dialogs:** `dismissPopups()` silently closes cookie banners and promotional overlays
- **Auto-waiting:** All Playwright actions (`.click()`, `.fill()`) automatically wait for elements to be visible, stable, and enabled — no `page.waitForTimeout()` except where genuinely needed for UI animation

### Payment Testing
Real monetary transactions are never executed. Payment tests either:
- Use Daraz sandbox/test card numbers
- Assert the gateway redirect URL and OTP prompt visibility
- Mock network responses using `page.route()` for timeout scenarios (PM-005)

### Skippable Tests
Tests that depend on specific account state (delivered orders, pending orders, OOS products) use `test.skip()` with a clear reason message when pre-conditions are not met, rather than failing.

### v4 Live-Site Corrections Applied
| Test | Correction |
|---|---|
| AU-006 | Cart is **account-linked** on Daraz — items persist after logout and restore on re-login. Test updated accordingly. |
| PM-004 | **IME Pay merged into Khalti** (July 2025). Test covers both eSewa and Khalti (formerly IME Pay). |
| OM-004 | **14-day return window** confirmed from official daraz.com.np return policy page. |

---

## Debugging Failures

```bash
# Step through tests interactively
npx playwright test --debug

# Inspect with UI mode
npx playwright test --ui

# View last HTML report
npm run report

# Run a specific test by title
npx playwright test -g "AU-003"
```

Failure artifacts (screenshots, videos, traces) are saved automatically under `test-results/`.  
View traces at: https://trace.playwright.dev

---

## CI Integration (GitHub Actions example)

```yaml
- name: Install Playwright
  run: npx playwright install --with-deps

- name: Run Daraz Tests
  env:
    DARAZ_PHONE: ${{ secrets.DARAZ_PHONE }}
    DARAZ_PASSWORD: ${{ secrets.DARAZ_PASSWORD }}
  run: npm test

- name: Upload Report
  uses: actions/upload-artifact@v4
  with:
    name: playwright-report
    path: reports/html/
```
