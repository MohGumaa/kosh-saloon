# Fix: Profit & Loss accountant layout

**Type:** Fix
**Status:** verified
**Branch:** fix/profit-loss-accountant-layout

## The problem

The yearly Profit & Loss page `/reports/profit-loss` (feature 32b, extended by
33b) doesn't match the layout the salon's accountant uses (reference image in
the chat that requested this fix: Revenue → Expenses → Net Income):

- Owner costs (Rent, Electricity, Water, Internet) show as a separate "Owner
  costs" group with their own subtotal, apart from "Salon expenses".
- Salary (employee earnings) sits next to revenue instead of under expenses, and
  there is no single "Total expenses" line.
- The wording mentions the owner ("The owner's yearly result…") and tax ("Net
  income before tax", the footnote "Before corporate tax. No tax is calculated.").
- The Net income line carries a "Provisional" badge, and the yellow provisional
  box prints on the PDF.

## The fix

**Sheet layout** (`app/(app)/reports/profit-loss/page.tsx`):

| Section | Rows |
| --- | --- |
| Revenue | Sales revenue (paid invoices, with the invoice count in Entries) → **Total revenue** |
| Expenses | Salary (employee earnings) first, then one row per salon expense category, owner-cost categories included, highest first → **Total expenses** |
| Footer | **Net income** = total revenue − total expenses |

- One "No expenses this year." row when there are no category rows (Salary
  still shows).
- The salary hint ("Earned + adjustments from each month's saved settlements")
  stays on screen and is hidden in print.
- Expense amounts and totals show as positive numbers under the Expenses
  heading, as on the accountant's sheet.
- Net income keeps its green/red colouring and has no badge.
- Footnote `profitLoss.note` removed.
- The provisional box stays on screen (with its month links) but gets
  `print:hidden`. The `provisional.badge` key is removed.

**Figures** (`lib/reports.ts`, `lib/reports-data.ts`):

- `ProfitAndLossInput` takes one `expensesByCategory` list in place of
  `salonExpensesByCategory` + `ownerCostsByCategory`. `profitAndLoss` returns
  `expenses` (rows), `categoryExpensesTotal`, `totalExpenses` (employee
  earnings + categories) and `netIncome`. The removed fields go:
  `salonExpenses`, `salonExpensesTotal`, `ownerCosts`, `ownerCostsTotal`,
  `netBeforeTax`.
- `loadProfitAndLoss` runs a single `salonExpense.groupBy` over all categories
  for the year (no `SALON_CASH_EXPENSES` / `OWNER_COST_EXPENSES` split). The
  page stays Admin-only, so this shows nothing new to anyone.
- The net income value is unchanged from today's net before tax:
  paid revenue − employee earnings − all salon expenses.

**Wording (EN + AR, `locales/*.json` → `profitLoss`):**

- `description`: "The yearly result for the January–December corporate tax
  period." No "owner", no "before tax".
- `lines`: new `revenueGroup` "Revenue" (group heading), `revenue` → "Sales revenue", new `revenueTotal` "Total revenue",
  new `expenses` "Expenses", `employeeEarnings` → "Salary", new
  `expensesTotal` "Total expenses", new `noExpenses`, `net` → "Net income".
- Remove `note`, `provisional.badge`, `lines.salonExpenses`,
  `lines.salonExpensesTotal`, `lines.noSalonExpenses`, `lines.ownerCosts`,
  `lines.ownerCostsTotal`, `lines.noOwnerCosts`.
- Matching Arabic text for every new or changed key.

**Must not break:**

- Admin-only access (`canSeeOwnerCosts` redirect) and the nav entry.
- The monthly closing statement, including its Admin owner net profit section
  (`ownerNetProfit`), and owner-cost hiding for non-admins in the expense list,
  reports and dashboard. None of these change.
- Year selector, logo/salon header, Print / Save as PDF, EN/AR, RTL, dark mode,
  empty state, and the provisional month links on screen.
- No new dependencies, components, or stored data.

## Build steps

- [x] **1. Merge the expense figures.** Change `ProfitAndLossInput` /
  `profitAndLoss` and `loadProfitAndLoss` as above; update the `profitAndLoss`
  tests in `lib/reports.test.ts` (merged rows sorted highest first, total
  expenses = earnings + categories, net income values unchanged from the current
  expectations, e.g. `1200.00` and `-8839.90`).
  Done when `pnpm test` and `pnpm exec tsc --noEmit` pass.
- [x] **2. Re-lay the sheet and update the wording.** Revenue / Expenses / Net
  income layout in `page.tsx`, provisional box `print:hidden`, badge and
  footnote removed, EN/AR keys as above.
  Done when `/reports/profit-loss?year=2025` shows the new layout in EN and AR,
  and the print preview has no provisional box, badge, or tax note.

## Verify

- `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build` pass.
- As Admin, open `/reports/profit-loss?year=2025`: Revenue (Sales revenue, Total
  revenue), Expenses (Salary first, Rent/Electricity/etc. mixed in with the other
  categories by amount, Total expenses), Net income. Net income equals the
  previous "Net income before tax" for the same year.
- Search the page for "owner", "before tax", "Provisional" on the sheet: none.
- Switch to Arabic: same layout, RTL, translated labels.
- Print preview: the sheet only, no yellow box, no hint text, no footnote.
- The current year still shows the provisional box on screen.
- As Supervisor, `/reports/profit-loss` still redirects to `/forbidden`;
  `/reports/closing` is unchanged for Admin and Supervisor.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":5391,"specSha256":"e5766a03d45b0adbe71b53397e99fcc725ec583dca6f9ffaa759221992f5cc4e","branch":"refs/heads/fix/profit-loss-accountant-layout","head":"c8b787870a08432fe963922d7044f7204cc307cd","baseRef":"refs/heads/main","baseCommit":"c8b787870a08432fe963922d7044f7204cc307cd","sourceTree":"cd7fa85ce143c8c6b501bef95c677fa309a3e2d8","absentOptional":[]} -->
