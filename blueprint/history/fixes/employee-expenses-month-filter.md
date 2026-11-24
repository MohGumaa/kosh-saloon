# Fix: Employee expenses month filter

**Type:** Fix
**Status:** verified
**Branch:** fix/employee-expenses-month-filter

## The problem

The employee profile **Expenses** tab (`/employees/[id]?tab=expenses`) lists every
deduction the employee has ever had. Only Category and From/To date filters exist,
so finding one month's deductions means picking two dates by hand.

The salon **Expenses** page (`/expenses`) already solves this with period chips
(This month · Previous month · This year · All time) and defaults to this month.
The employee tab should behave the same way.

Where:

- `lib/employee-expenses.ts`: `EmployeeExpenseFilters`, `parseEmployeeExpenseFilters`,
  `employeeExpenseWhere`, and `employeeExpenseListHref` know nothing about a period.
- `components/employee-expenses/EmployeeExpensesTab.tsx`: has no period chips, and its
  "nothing at all" empty state assumes the list is unfiltered.

## The fix

Reuse the existing salon expense period helpers from `lib/expenses.ts`:
`EXPENSE_PERIODS`, `DEFAULT_EXPENSE_PERIOD`, `expensePeriodRange`, and the
`activeExpensePeriod` rule. Do not add a second period implementation.

- **Filters:** add an optional `period` to `EmployeeExpenseFilters`. Store it only when
  it is valid, not the default (`month`), and no From/To date is set. This is the same
  rule `parseExpenseFilters` uses. A From or To date replaces the period.
- **Query:** `employeeExpenseWhere` takes the salon `today` (`salonToday()`). With no
  From/To date it applies the active period's range, which is this month by default.
  `all` applies no date limit. The `employeeId` scope stays unchanged.
- **Links:** `employeeExpenseListHref` keeps `period` in the URL alongside `tab=expenses`,
  category, dates, and page. The default period stays out of the URL.
- **Tab UI:** add the period chip row at the top of the filter form, using the same chip
  markup, `aria-current`, and hidden `period` input as `/expenses`. A chip link keeps the
  category and clears the From/To dates. "Clear filters" returns to the default (this month).
- **Empty states:**
  - All time with no category and no results: the existing "No deductions yet" state.
  - Default view (this month) with no results: a new "No deductions this month" state
    with an **All time** link.
  - Any other filtered view: the existing "No matching deductions" state.
- **i18n:** add `employeeExpenses.periods.*` (label, month, previousMonth, year, all) and
  `employeeExpenses.empty.monthTitle` / `empty.month` to both `locales/en.json` and
  `locales/ar.json`.

Must not break:

- Permission checks and the `employeeId` scoping of the query.
- Pagination: page links keep the period.
- Other tabs on the employee page. `period` is read only while the Expenses tab is active.
- Settlement and earnings math. This change touches only the list view.

## Build steps

- [x] 1. **Period filter for employee deductions.** Extend the helpers in
   `lib/employee-expenses.ts` and update `lib/employee-expenses.test.ts`. Add the chip
   row and the month empty state to `EmployeeExpensesTab.tsx`, and add EN/AR strings.
   **Done when:** opening the Expenses tab shows only this month's deductions with
   "This month" highlighted. "Previous month" shows last month, "All time" shows
   everything, and tests, typecheck, and lint pass.

## Verify

- `pnpm test`: the new cases for the default month, `previousMonth` across a year boundary,
  `all`, period dropped when a date is set, and href round-trip.
- `pnpm exec tsc --noEmit` and `pnpm lint`.
- In the app, on an employee with deductions in several months:
  - Open **Expenses** and confirm only current-month rows show (for example Nov 2026),
    with **This month** active.
  - Click **Previous month** and confirm only last month's rows show. The URL has
    `period=previousMonth`.
  - Click **All time** and confirm every deduction shows. Choose a category and apply;
    confirm the period is kept.
  - Pick From/To dates and apply. Confirm no chip is active and the date range is used.
  - Check RTL (Arabic) layout of the chips.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":4084,"specSha256":"ad39e84da7d0a1aa2058e985f5e5fd923a3d424becdfd077b44d25d3cface303","branch":"refs/heads/fix/employee-expenses-month-filter","head":"23ba65d55322318f20fdf4116d9d1c2697d69a48","baseRef":"refs/heads/main","baseCommit":"23ba65d55322318f20fdf4116d9d1c2697d69a48","sourceTree":"abf4881511203bb18f84736820444de750ea9474","absentOptional":[]} -->
