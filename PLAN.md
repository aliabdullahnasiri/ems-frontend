# EMS frontend implementation plan

The frontend adapts the cloned DawaMIS React/MUI/Tauri shell to the Exchange Management System for Afghan sarafi shops. The sibling `../ems-backend` is the API authority. Backend workflows exist; their presence does not mean frontend screens are implemented.

## Tracking and completion rules

Use `[x]` only for implemented and verified work, `[ ]` for remaining work. Each phase must deliver usable screens, loading/empty/error states, permission handling, responsive RTL layouts, and relevant integration tests. Do not mark accounting acceptance complete without owner/accountant review.

## Phase 0 — Baseline and EMS shell

- [x] Clone `git@github.com:aliabdullahnasiri/dawamis-frontend.git` into `ems-frontend`.
- [x] Inspect the existing React, TypeScript, Vite, MUI, React Router and Tauri structure.
- [x] Document backend contracts and the frontend implementation roadmap.
- [x] Run `npm ci`, `npm run build`, and `npm run lint`; document baseline failures before changing code.
- [x] Resolve React Router package/version consistency using actual imports and the lockfile.
- [x] Replace pharmacy branding, placeholder routes and permissions with EMS features and colon-delimited backend permission names.
- [x] Update package metadata, HTML title, assets and Tauri product/bundle identifiers consistently.
- [x] Replace the artificial startup delay with actual session/context bootstrap; remove unconditional context-menu blocking.
- [x] Keep reusable dashboard/sidebar/theme components and provide keyboard navigation, focus states and compact operator layouts.
- [x] Establish Dari, Pashto and English translations, RTL theme/Emotion styling, bundled fonts and locale persistence.

Acceptance: the EMS shell builds, exposes no pharmacy pages, and works in both RTL and LTR.

## Phase 1 — API client and shared UI contracts

- [x] Configure the API base URL; never put secrets in Vite environment variables.
- [x] Resolve the current Vite port 5173 versus backend CORS origin localhost:3000 mismatch through a documented dev proxy or coordinated origin configuration.
- [x] Generate/review TypeScript contracts from the running backend `/openapi.json`; retain decimal amounts as strings and distinguish UUID paths from integer references.
- [x] Implement a shared transport, bearer authorization, single-flight refresh and bounded retry handling.
- [x] Parse standard response envelopes and sanitized validation field paths; handle binary file/CSV responses separately.
- [x] Add connection status, authentication expiry, forbidden, missing record, conflict, validation, rate-limit and server-error states.
- [x] Implement reusable decimal/currency inputs, search, paginated tables, date filters, permission gates, confirmation dialogs and receipt layouts.
- [x] Use an Active switch for cashbox status and exclusive toggle buttons for trade direction, contact opening choices, and directory status filters. Document shared form spacing in [the design plan](DESIGN.md#form-choices-and-spacing) and verify cashbox switch alignment on desktop English and mobile Dari layouts.
- [x] Preserve a stable `Idempotency-Key` and exact payload across uncertain financial submissions; do not queue offline money writes.
- [x] Add a frontend test runner and component/browser integration tests.

Acceptance: token refresh is coordinated, errors map to forms, and repeated uncertain submissions cannot create a new financial operation accidentally.

## Phase 2 — Authentication and account security

- [x] Implement registration, login, current-user bootstrap and logout.
- [x] Branch login into normal token issuance or expiring 2FA challenge verification; challenge tokens must not authorize ordinary APIs.
- [x] Implement email verification/resend and password forgot/reset/change flows.
- [x] Implement profile editing, session listing, individual revocation and revoke-all.
- [x] Implement supported OTP/TOTP setup, verification, enable/disable and recovery-code flows from current OpenAPI schemas.
- [x] Keep credentials, OTPs, QR secrets and recovery codes out of logs, analytics and reusable query caches.
- [x] Decide and document token storage separately for browser and Tauri; the browser and desktop webview restore the current origin’s stored session and verify it with the API.

Acceptance: login, challenge expiry/replay, refresh failure, logout and session revocation are tested against the backend.

## Phase 3 — Organization, shop and staff context

- [x] Implement organization list/create/manage and membership administration.
- [x] Select an organization through `POST /auth/organizations/{uuid}/select`; bootstrap effective permissions from `GET /auth/context`.
- [x] Select a shop from authorized shops; include `shop_id` on relevant EMS requests.
- [x] On context change cancel in-flight requests, discard old forms/retry operations, clear tenant data and refetch permissions/settings.
- [x] Scope caches by authenticated identity, organization and shop; discard late responses from old contexts.
- [x] Implement custom roles, permission assignment and member-role changes through organization-scoped APIs.
- [x] Handle protected system roles, inactive memberships and owner-only actions explicitly.
- [x] Build settings/shop management and private upload/download components.

Acceptance: switching tenants never displays or submits another tenant's cached financial data; backend denial always takes precedence over UI gates.

## Phase 4 — Financial setup and opening balances

- [x] Build shop receipt/settings forms, currency configuration and cashbox administration.
- [x] Display separate balances for every cashbox/currency and distinguish physical cash from AFN carrying value.
- [x] Implement reviewed cash opening entries with explicit owner approval, reason and retry protection.
- [x] Support configured precision, Persian/Arabic numeral entry, AFN/USD/PKR and explicit IRR versus IRT units.
- [x] Expose authorized ledger history and cash movements with filters and pagination.
- [x] Prevent edits to posted financial entries; provide the supported linked reversal workflow.

Acceptance: automated opening and reversal checks reconcile cash and AFN carrying
value separately. Owner/accountant acceptance remains pending.

Financial setup is directly below Dashboard in the sidebar, with Currencies,
Cashboxes and Ledger history as child pages. Select the working shop in Manage organizations → Shops. The selection uses the existing
`settings:read` shop list. Cashbox reads, configuration writes, journal history
and owner-approved postings retain their separate backend permission checks.
The UI shows the original currency and AFN carrying value without converting
between units or totaling unlike currencies.

Verification: frontend integration tests cover receipt settings, currency and
cashbox creation, exact localized decimal entry, owner review, identical retries,
linked reversals, and permission-aware movement pagination. The backend finance
API, service and migration suites passed (22 tests). Chromium checked the screen
with fixture data in desktop English and mobile Dari and Pashto without page overflow.

## Phase 5 — Customers and agents

- [x] Build contacts search/create/detail/edit/deactivate, customer/agent role flags and private identity attachments.
- [x] Show customer and agent receivables/payables separately using plain labels: “owes us” and “we owe”.
- [x] Add reviewed contact opening balances, statements, date/currency filters and supported exports.
- [x] Show inactive contacts' retained history and protect identification/evidence display by permission.
- [x] Split Customers and Agents into separate directories with role-specific creation and paginated tables based on the Currencies layout.
- [x] Keep the contact dialog the same size across tabs. Use a paginated movements table and a Statement header card with advanced filters and CSV export.

Acceptance: original-currency statements match backend balances and customer/agent roles are never silently netted.

Verification: frontend integration tests cover dual-role balances, inactive history,
currency filtering across statement pages, identity access and uploads, contact
creation, and reviewed opening balances. The backend contact API and service
suites passed (11 tests). Chromium checked the directory and statement in desktop
English and mobile Dari and Pashto. Owner/accountant acceptance remains pending.

The CSV export includes every currency in the selected date range. Private
attachments can be retrieved by UUID; the backend has no attachment-list endpoint.

## Phase 6 — Exchange counter

The Exchange counter sidebar contains Rate history and Exchange history. Operators with exchange creation permission open New exchange beside Advanced filters on Exchange history. The former `/exchanges/new` route opens the creation dialog there. Operators with create-only access can post an exchange without fetching history.

- [x] Implement manual buy/sell rate entry/history and a clear base/quote pair selector.
- [x] State rate direction explicitly: quote units per one base unit; buy/sell is from the shop's perspective.
- [x] Quote via `POST /exchanges/quote`; display received/paid currencies, rounding and required AFN valuations.
- [x] Post with stable retry keys and show server-returned receipt/reference, not a locally fabricated receipt.
- [x] Support walk-in cash trades, customer-linked credit/partial trades and explicit unpaid foreign valuation inputs.
- [x] Implement searchable exchange history, immutable receipt reprints and owner-approved reversals.
- [x] Explain linked-payment reversal dependencies and stale quotes/insufficient cash without losing entered data.

Verification on 2026-11-29 covered walk-in buys, partial-credit sales, explicit foreign payable valuation, concurrent cash changes, identical retries, linked-payment reversal conflicts and Unicode receipts. Playwright exercised the production frontend against the real API with an isolated SQLite database, including a lost posting response, a competing cash spend, a receipt PDF and an owner reversal. Mobile layout checks covered Dari and Pashto.

Rates, postings and reversals commit before the API acknowledges success. Separate-session API tests verify persistence. Owner/accountant accounting acceptance is pending.

## Phase 7 — Customer payments

- [x] Show outstanding obligations and partial/final allocation controls, preserving each obligation's unit/direction.
- [x] Implement receive/pay forms, allocation limits and exact validation against the backend.
- [x] Implement different-currency settlement as the documented fully unpaid exchange bridge followed by payment; recover safely if only the first step succeeds.
- [x] Add payment history, receipts and owner-approved reversals; refresh affected obligations/cash after successful writes.

Acceptance: a 10,000 AFN debt paid by 6,000 leaves 4,000; bridge settlements and reversed payments reconcile correctly.

## Phase 8 — Hawala and agent settlements

- [x] Build incoming/outgoing drafts, full terms, sender/recipient/destination and fee recognition policy forms.
- [x] Implement confirm, payout, cancel, partial/full refund and owner review using actual transition schemas/permissions.
- [x] Clearly separate payout state, agent settlement state, refund due and earned fees.
- [x] Record beneficiary/instruction verification and evidence references without suggesting an external transfer was sent automatically.
- [x] Freeze editing after confirmation; retain lifecycle history and confirmation receipts.
- [x] Implement agent obligations, receive/pay allocations, settlements, statements and permitted reversals.

Acceptance: duplicate payout/refund attempts, cancellation with live settlements, deferred fees and partial settlement are covered.

## Phase 9 — Expenses and business-day closing

- [x] Build expense categories, current-Kabul-date expenses, evidence upload and permitted reversals.
- [x] Implement same-currency cash transfers between distinct cashboxes; show no profit effect.
- [x] Open a business day, collect counted cash per currency/cashbox and display expected/count/difference.
- [x] Submit closing, handle owner review and approved discrepancy adjustment, then open the next actual business day.
- [x] Respect closed-period rejection; reprint/export saved closing reports without reposting balances.
- [x] Accommodate permission asymmetry: cashiers may post operations but cannot read report-protected lists/current-day endpoints by default. Request a backend contract decision if the UI needs more access; never broaden grants silently.

Acceptance: unexplained differences cannot be confirmed, balances carry once, and next-day opening follows confirmed closing.

## Phase 10 — Dashboard, reports and audit

- [x] Build permission-aware dashboard, daily/cash/outstanding/profit/hawala reports and protected audit views.
- [x] Use returned historical AFN book values and valuation disclosures; never estimate profit using today's rate.
- [x] Implement day/start/cutoff/closing/cashier/currency/contact/cashbox filters according to each report's semantics.
- [x] Show gross customer/agent directions, pending hawalas and refunds separately from earned profit.
- [x] Download CSV using response headers and preserve the returned shop/filter/generation metadata.
- [x] Keep the dashboard to exchange volume and hawala status charts above the profile and organization cards. The detailed cash report shows movement when a start is selected.
- [ ] Obtain owner/accountant review of displayed profit and representative reconciliation examples. Backend human accounting acceptance is still pending.

Acceptance: screen totals and exports match the same backend cutoff and filters, including reversal history.

### Phase 7–10 verification

The production frontend was exercised in Chromium against an isolated SQLite backend. The API used a fresh session for each browser request. Payment, hawala, agent settlement, expense, transfer and closing writes now commit before the API returns success.

| Reconciliation | Verified result |
| --- | --- |
| Customer receives credit of 10,000 AFN and pays 6,000 AFN | 4,000 AFN remains. The owner can reverse the payment from its saved receipt. |
| Customer pays an AFN obligation in USD | An identical retry recovered the unpaid exchange after a lost response. After reload, receiving 50 USD allocated 3,500 AFN at 70 AFN/USD. The printed payment receipt retained the conversion. |
| Outgoing hawala and partial cash settlement | Confirmation created the agent obligation. The browser recorded a partial settlement, verified that it blocked cancellation, reversed it, cancelled the hawala, then paid the refund in two installments. The backend suite also covers incoming and partner payouts and fee recognition. |
| Daily cash count | A posted expense and a transfer between two boxes appeared in the count. The owner confirmed the saved closing. Backend tests cover overages, discrepancies, next-day opening and closed-period rejection. |
| Historical reporting | The browser opened all six report types and the dashboard. CSV downloads used the server filenames and preserved the displayed cutoff at microsecond precision. |

At a 390 px viewport, the payments, hawalas, business-day and profit screens fit in both Dari and Pashto. A cashier permission test verifies that entry forms open without querying report-protected history or current-day resources.

Owner/accountant sign-off is pending. The review should reconcile the payment reversal, the linked exchange, deferred hawala fees and the closing adjustment against the shop's own books before release.

## Phase 11 — Local operation, receipts and release acceptance

- [ ] Bundle runtime fonts/assets and avoid CDN dependencies for core operation on the shop LAN.
- [ ] Document backend address configuration, browser hosting/deep links, TLS/origins and operator restart steps.
- [ ] Verify Tauri navigation, approved API origins, CSP, private downloads, printing and platform packaging before claiming desktop support.
- [ ] Support printer-friendly Dari/Pashto receipts and statements, including long names, mixed text/numbers and reprints.
- [ ] Distinguish unavailable internet from unavailable local backend; financial submissions require the live backend.
- [ ] Verify cashier/accountant/owner roles, tenant switching, expired sessions, double clicks, request timeout recovery and inaccessible attachments.
- [ ] Run build/lint, component tests and end-to-end workflows against a disposable backend database.
- [ ] Reconcile opening → exchange → payment → hawala → settlement → expense → transfer → closing → report with reviewed books.
- [ ] Document known backend/UI gaps and release only after operator acceptance.

## Phase 0–2 verification — 2026-11-18

Regenerated the checked-in TypeScript types and schema snapshot from the running backend’s `/openapi.json`. The production build, lint, five transport tests and 46 frontend integration tests passed. Chromium checked the login screen in English at desktop width and Dari and Pashto at mobile width, including page direction and horizontal overflow. A login attempt through the Vite proxy received a backend 401 and displayed an alert. The backend also rejected an invalid refresh token.

All 45 selected backend auth API, user API, JWT and challenge tests passed with isolated fixtures. They cover login, challenge expiry and replay, logout and session revocation. Email delivery uses a test double. Profile edits use `PATCH /users/me`. Browser and Tauri webview session storage follow the policy in [AUTHENTICATION.md](AUTHENTICATION.md). Packaged desktop verification belongs to phase 11.
