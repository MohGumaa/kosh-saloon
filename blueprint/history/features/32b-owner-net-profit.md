# Feature: Owner net profit

**From build-plan:** feature 32b
**Build attempt:** 1
**Branch:** feature/owner-net-profit
**Status:** verified

## Goal

Show the owner (ADMIN only) their real profit before corporate tax, using the owner
costs that 32a split out of the supervisor's closing:

1. **Monthly:** on `/reports/closing`, a section below the shared sheet:
   net kept − owner costs by category = **owner net profit**.
2. **Yearly:** a new Profit & Loss page `/reports/profit-loss?year=YYYY` for the
   Jan–Dec corporate tax period: paid revenue, employee earnings (salaries), salon
   expenses, owner costs by category, **net income before tax**.

Both are printable, EN/AR with RTL, store nothing, and calculate no tax amount.

## In scope

- **Access rule.** Both views use `canSeeOwnerCosts(user)` from `lib/expenses.ts`
  (role ADMIN only, no permission key). The session user is the only source of the
  role.
  - Closing statement: the existing page check (`canViewClosingStatement`) is unchanged.
    The owner section and its query exist only when `canSeeOwnerCosts(user)`.
  - Profit & Loss: a non-admin is redirected to `/forbidden`, the same as other
    denied report pages.
- **Shared math (`lib/reports.ts`, pure, no database):**
  - `ownerNetProfit({ net, ownerCostsByCategory })` returns the owner cost rows
    (category, count, total; sorted like the closing expenses), `ownerCosts` total and
    `profit = net − ownerCosts`.
  - `profitAndLoss(input)` builds the year. It calls the existing `closingStatement`
    once per month with that month's slices, so "employee earnings" (earned +
    adjustments from stored settlements) and "provisional" mean exactly what they mean
    on the closing statement. It returns:
    - `paidRevenue`, `invoiceCount`, `employeeEarnings` (sum of the monthly values)
    - `salonExpenses` rows by category and total (non-owner categories)
    - `ownerCosts` rows by category and total
    - `netBeforeTax = paidRevenue − employeeEarnings − salonExpenses − ownerCosts`
    - `provisionalMonths: string[]` (completed months whose closing would be
      provisional)
    - `inProgress: boolean` (the year includes the current salon month, which cannot
      be settled yet)
  - `PROFIT_LOSS_PATH = "/reports/profit-loss"`, `parseProfitLossYear(value,
    currentYear, firstYear)`: a 4-digit year between `firstYear` and `currentYear`,
    otherwise `currentYear`. `profitLossYearOptions(firstYear, currentYear)`, newest
    first.
- **Closing statement loader.** `loadClosingStatement(month, locale, ownerCosts)`
  takes a required boolean. When true, one more `salonExpense.groupBy` by category
  for `OWNER_COST_CATEGORIES` runs inside the existing `Promise.all`, and the result
  carries `owner: ownerNetProfit(...)`. When false, `owner` is `null` and no extra
  query runs. Shared figures are unchanged for everyone.
- **Closing statement page.** The page passes `canSeeOwnerCosts(user)`. When
  `data.owner` exists, a separate card **after** the `<article>` (the shared sheet):
  - heading "Owner net profit" and a short "Only visible to you (Admin)" hint
  - a table: net the salon keeps; one row per owner cost category (negated);
    total owner costs; **owner net profit** (green, or red when negative)
  - the existing provisional badge on the profit when `data.provisional`
  - an empty-state line "No owner costs this month." when there are none (the profit
    then equals net kept)
  - the card is `print:hidden`, so the printout handed to the supervisor never shows
    it (see Notes)
- **Profit & Loss loader (`loadProfitAndLoss(year, today)` in `lib/reports-data.ts`).**
  One `Promise.all`; the number of queries does not depend on months or employees:
  - `getSalonSettings()` for name, licence, logo and currency
  - paid invoices of the year (`status: "PAID"`, `createdAt` in
    `salonDayRange("YYYY-01-01", "YYYY-12-31")`), `select { employeeId, createdAt,
    amount }`. They are bucketed into salon months in JS with `salonMonth(createdAt)`,
    the same pattern as the dashboard's `bucketInvoices`.
  - employee expenses of the year, `select { employeeId, date }` (only to find who
    expects a settlement each month, as the closing statement does)
  - settlements with `periodStart` in the year, the same select as the closing loader
  - salon expenses of the year: `groupBy` category with `SALON_CASH_EXPENSES`, and a
    second `groupBy` for the owner categories
  - `invoice.aggregate _min createdAt` (PAID) for `firstYear`
  Only completed months and the current month (when in this year) are passed to
  `profitAndLoss`; future months are empty.
- **Profit & Loss page `app/(app)/reports/profit-loss/page.tsx` + `loading.tsx`.**
  Follows the closing page layout and classes:
  - title, description, Print button (existing `PrintButton`)
  - a GET year select (`ProfitLossYearSelect`, built like `ClosingMonthSelect`),
    `print:hidden`
  - a provisional notice (`role="status"`) when `provisionalMonths` is non-empty or
    `inProgress`: lists the months not fully settled, each linking to
    `/reports/closing?month=YYYY-MM` (links `print:hidden`), and says the year is still
    in progress when it is
  - the printable sheet (`<article>`): salon header, "Profit & Loss", "January –
    December YYYY", generated date; then a statement table:
    - Paid revenue (with invoice count)
    - − Employee earnings (salaries)
    - − Salon expenses, one row per category, subtotal
    - − Owner costs, one row per category, subtotal
    - **Net income before tax** (green, red when negative; provisional badge when
      provisional)
  - a muted note: "Before corporate tax. No tax is calculated."
  - empty year (no revenue, settlements or expenses): the sheet still renders with
    zeros and an `EmptyState` line, not an error
- **Navigation.** `lib/navigation.ts` reports group gets
  `{ key: "profitLoss", href: "/reports/profit-loss", adminOnly: true }` after
  `closingStatement`; `nav.profitLoss` in both locales.
- **Locales.** New `profitLoss` namespace and `closingStatement.owner.*` keys in
  `locales/en.json` and `locales/ar.json`.

## Out of scope

- Any tax amount, tax rate use, or tax filing export.
- A month-by-month breakdown table on the P&L page.
- Storing the figures, locking a year, or a new permission key.
- Changes to the shared closing figures, 32a's owner-cost visibility, or settlements.
- Fixing F-72 and F-73 (existing open findings).

## Build loop

`workflow.stepReview` is `feature` and checkpoint commits are disabled. Build all
steps, running each step's checks, then present one review packet at the end.
`/complete` creates the single feature commit.

## Build steps

- [x] **1. Pure math (`lib/reports.ts`).** Add `ownerNetProfit`, `profitAndLoss`,
  `PROFIT_LOSS_PATH`, `parseProfitLossYear` and `profitLossYearOptions`.
  - **Done when:** `lib/reports.test.ts` covers:
    - owner profit = net − owner costs, including no owner costs and a negative result
    - a year built from 12 months whose net equals the sum of 12 closing nets minus
      owner costs (worked example: revenue 5,000, 50% share, salon 300, rent 1,000 →
      net before tax 1,200)
    - an unsettled month and an out-of-date settlement listed in `provisionalMonths`
    - the current year sets `inProgress` and ignores future months
    - year parsing: valid, below `firstYear`, after `currentYear`, malformed, array
    `pnpm test` passes.
- [x] **2. Closing statement owner section.** Loader flag and query, page card, locale
  keys. Read the relevant `node_modules/next/dist/docs/` guide before editing pages.
  - **Done when:** `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test` pass. As
    Admin the card shows below the sheet and is absent from print preview; as
    Supervisor the card and the extra query are absent (manual check, see Testing).
- [x] **3. Profit & Loss loader and page.** `loadProfitAndLoss`, the page, `loading.tsx`,
  `ProfitLossYearSelect`, locale keys.
  - **Done when:** `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test` pass. As
    Admin the page renders for the current and a past year, prints cleanly, and
    `?year=abc` falls back to the current year; as Supervisor it redirects to
    `/forbidden` (manual check).
- [x] **4. Navigation and access tests.** Nav item, `lib/navigation.test.ts`, and the
  role nav-key expectations in `lib/security-matrix.test.ts` (only ADMIN sees
  `profitLoss`).
  - **Done when:** `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm build`
    pass, and every new key exists in both locales.

## Files / areas

- `lib/reports.ts`, `lib/reports.test.ts`
- `lib/reports-data.ts` (`loadClosingStatement`, new `loadProfitAndLoss`)
- `app/(app)/reports/closing/page.tsx`
- `app/(app)/reports/profit-loss/page.tsx`, `app/(app)/reports/profit-loss/loading.tsx` (new)
- `components/reports/ProfitLossYearSelect.tsx` (new)
- `lib/navigation.ts`, `lib/navigation.test.ts`, `lib/security-matrix.test.ts`
- `locales/en.json`, `locales/ar.json`
- Reused as is: `lib/expenses.ts` (`canSeeOwnerCosts`, `OWNER_COST_CATEGORIES`,
  `SALON_CASH_EXPENSES`), `lib/earnings.ts` (`salonMonth`), `lib/invoices.ts`
  (`salonDayRange`), `components/reports/PrintButton.tsx`, `FormSelect`, `EmptyState`

## Data / contracts

- No schema change, migration or stored state.
- Trusted actor: the session user from `requireSession`; the role is never read from
  the URL or a form. `year` and `month` are validated on the server; an invalid value
  falls back to the default, never an error.
- Money stays `Prisma.Decimal` end to end; `toNumber()` only for `Intl` formatting.
- Definitions:
  - **Owner costs** = salon expenses in `RENT`, `ELECTRICITY`, `WATER`, `INTERNET`
    whose `date` is in the period.
  - **Employee earnings** = Σ stored settlements' `employeeShare + totalAdjustments`
    for the period's months (advances are inside, not deducted again), exactly as on
    the closing statement.
  - **Monthly owner net profit** = closing net kept − owner costs.
  - **Yearly net income before tax** = paid revenue − employee earnings − salon
    expenses − owner costs, which equals Σ monthly owner net profit.
- Year boundaries use the salon time zone (`Asia/Dubai`) for invoices, and the stored
  date for expenses and settlement periods, the same as the monthly views.

## Testing

- **Automated:** `pnpm test` (pure math, year parsing, nav and security matrix),
  `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`. There is no Verify or browser
  test command, so none is claimed. Loaders have no tests, as today (F-73).
- **Manual** (`pnpm dev`):
  1. As Admin, add a RENT expense in a completed month. `/reports/closing` for that
     month: shared figures unchanged, the owner card shows net kept − rent, and print
     preview hides the card.
  2. As Supervisor, the same month shows no owner card; `/reports/profit-loss`
     redirects to `/forbidden`; the nav has no Profit & Loss item.
  3. As Admin, `/reports/profit-loss`: current year shows the in-progress notice;
     net before tax equals the sum of that year's monthly owner profits; a month with
     an unsettled employee is listed with a working closing link.
  4. Switch to Arabic: both views render RTL with LTR numbers; print preview of the
     P&L fits the page.

## Notes for the AI

- Reuse `closingStatement` per month instead of re-deriving earnings or provisional
  rules, so the two views cannot drift. Pass minimal employee objects
  (`{ id, name: id }`); names are not shown on the P&L.
- Yearly invoices are read as rows and bucketed in JS (dashboard precedent) rather
  than raw SQL. This is an admin-only yearly report; revisit only if it is slow.
- **Decision to confirm at review:** the owner card on the closing statement is
  hidden in print, so an Admin printing the sheet for the supervisor never leaks
  owner figures. The yearly P&L is the printable owner document. Flip to printable
  if the owner wants it on paper.
- **Decision to confirm at review:** `/reports/profit-loss` with no `year` defaults to
  the current year (year to date). The year select offers every year from the first
  paid invoice's year to now.
- Keep the closing loader's query count unchanged for non-admins.

## Implementation notes

- **Year parsing:** `parseProfitLossYear(value, currentYear)` accepts 2000 to the current
  year, with no `firstYear` bound. The first paid invoice year comes from the same loader
  that needs the parsed year, and the closing statement's month parsing has the same shape
  (`ClosingMonthSelect` shows a valid older value as chosen). An early year simply shows
  zeros. `profitLossYearOptions(firstYear, currentYear)` builds the select.
- **Shared helpers:** `categoryTotals` (private, `lib/reports.ts`) now sorts and totals
  both the closing expenses and the owner costs. `OWNER_COST_EXPENSES` sits next to
  `SALON_CASH_EXPENSES` in `lib/expenses.ts`. `SETTLEMENT_FIGURES` and `groupedExpenses`
  in `lib/reports-data.ts` are shared by both loaders.
- **Closing loader:** `loadClosingStatement(month, locale, ownerCosts)`; the owner
  `groupBy` is a `null` slot in the `Promise.all` when `ownerCosts` is false, so a
  Supervisor runs the same seven queries as before.
- **Period bounds:** the P&L loader stops at the last day of the current month for the
  current year (invoices, expenses and settlements), so future-dated rows never count.
- **Provisional months:** the current month is never listed (it cannot be settled);
  `inProgress` explains it instead. Provisional month links are hidden in print and
  replaced by plain month names.
- **Nav tests:** `lib/navigation.test.ts`'s `withoutAdminOnly` now also excludes
  `profitLoss`.
- **Next.js docs:** `PageProps<"/reports/profit-loss">` follows the page props helper in
  `node_modules/next/dist/docs`; `next typegen` generated the new route type.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":13925,"specSha256":"4464080e3d81ffc923b30b621f228758f3f5840208e5467746f272bced65a1fd","branch":"refs/heads/feature/owner-net-profit","head":"4b697a622ed154e773480390f3033791c737f6d4","baseRef":"refs/heads/main","baseCommit":"4da695b1c0ecf8009311556ed7096ff269b1281f","sourceTree":"3e762b755551d095c7fb9be2a3ae5935bcbaea5c","absentOptional":[]} -->

## Independent review

**Status:** passed
**Target commit:** 4b697a622ed154e773480390f3033791c737f6d4
**Base commit:** 4da695b1c0ecf8009311556ed7096ff269b1281f
**Base ref:** refs/heads/main
**Spec hash:** 4464080e3d81ffc923b30b621f228758f3f5840208e5467746f272bced65a1fd
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-18T18:29:52Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-18T18:34:48Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `pnpm lint`: pass
- `pnpm exec tsc --noEmit`: pass
- `pnpm test`: pass (43 files, 939 tests)
- `pnpm build`: pass (`/reports/profit-loss` built as a dynamic route)
- Verify command: unavailable (none defined)
- Browser tests: unavailable (none defined)

### Evidence

- Freshness: HEAD equals target; `git merge-base refs/heads/main HEAD` equals base; raw SHA-256 of `blueprint/context/current-feature.md` equals spec hash; only `blueprint/context/review.md` differed from the target before this receipt.
- Reviewed the full delta (14 files): `lib/reports.ts`, `lib/reports-data.ts`, `lib/expenses.ts`, `lib/navigation.ts`, `app/(app)/reports/closing/page.tsx`, `app/(app)/reports/profit-loss/page.tsx` and `loading.tsx`, `components/reports/ProfitLossYearSelect.tsx`, the three test files, both locales, and the spec.
- ADMIN boundary: `/reports/profit-loss` redirects non-admins via `canSeeOwnerCosts(user)` from `requireSession` before any load; the closing owner `groupBy` is a `null` slot unless `canSeeOwnerCosts(user)`, so non-admin query count is unchanged; owner card renders only when `data.owner` exists and is `print:hidden`; nav item is `adminOnly` and pinned in navigation and security-matrix tests.
- Money: all figures stay `Prisma.Decimal`; `toNumber()` only for `Intl` formatting; net before tax = revenue − earnings − salon − owner, tested to equal Σ monthly closing nets minus owner costs; provisional months reuse `closingStatement` (unsettled or out-of-date) and exclude the current month, with `inProgress` covering it.
- Boundaries: invoices bucketed with `salonMonth(createdAt)`, matching `paidRevenueWhere`'s `salonMonthRange`; expense and settlement ranges use stored dates; current year stops at the current month's last day.
- Queries: P&L loader runs a constant 7 queries in one `Promise.all`; closing loader adds 1 for ADMIN only.
- Locales: EN/AR key sets identical (script comparison); AR plural forms present for the invoice count.
- No skipped, focused, or placeholder tests in the new tests.

### Findings

- F-74 [P3] open - No test pins the Profit & Loss loader's year bounds or the closing loader's admin-only owner query

### Remaining risk

- No Verify command exists; lint, typecheck, test and build were run individually.
- No browser test command exists; print preview, RTL rendering, and the Admin/Supervisor manual flows in the spec's Testing section were not exercised (Check not required).
- Loaders are untested (F-73, F-74); query counts and date bounds were verified by reading code only.
- The P&L reads every paid invoice of the year as rows (deliberate per spec, similar to F-46); not profiled.
