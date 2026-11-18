# Feature: License & corporate tax details

**From build-plan:** feature 33a
**Build attempt:** 1
**Status:** verified
**Branch:** feature/license-corporate-tax-details

## Goal

Record the salon's trade license dates and numbers and its UAE corporate tax
registration in Settings, so they are on hand when preparing corporate tax. The
values are stored and shown only; nothing is calculated from them yet.

## In scope

- Information tab, existing "Salon information" form gains four optional fields:
  License issue date, License expiry date, Main license number, DCCI number.
- New "Corporate tax" panel on the Information tab, below Salon information and
  above Logo, with its own form and Save button:
  - Effective registration date
  - Corporate tax period: start-month select (January–December, or none). The end
    month is derived (start + 11, wrapping) and shown read-only next to it, e.g.
    "January – December".
  - First corporate tax period start date
  - First corporate tax period end date
  - First corporate tax return filing due date
- All new fields optional. Cross-field rules (only when both values are set):
  - license expiry date after issue date (error on expiry)
  - first period end after first period start (error on end)
  - return due date after first period end (error on due date)
- Saving writes only changed fields with one `settings.updated` audit entry, as
  today. Dates are audited as `YYYY-MM-DD`, the month as its number.
- Same permissions as the rest of the tab: `settings.view` sees the values
  (read-only), `settings.edit` can save; the server enforces it.
- EN/AR labels, hints, success message, and audit field labels; RTL-correct (dates
  and numbers `dir="ltr"`).

## Out of scope

- Logo in emails and documents (33b).
- Changing the Profit & Loss page's Jan–Dec year, reminders for license expiry or
  return due dates, any tax calculation.
- License register number, renaming the existing "Tax ID" field.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet for
the whole feature. `checkpointCommits` is disabled; `/complete` makes the single
feature commit.

## Build steps

1. [x] **Schema and migration.** Add to `SalonSettings`: `licenseIssueDate`,
   `licenseExpiryDate`, `corporateTaxRegistrationDate`, `firstTaxPeriodStart`,
   `firstTaxPeriodEnd`, `firstTaxReturnDueDate` (`DateTime? @db.Date`);
   `mainLicenseNumber`, `dcciNumber` (`String @default("")`);
   `corporateTaxPeriodStartMonth` (`Int?`). Create the migration with
   `pnpm exec prisma migrate dev --name license_corporate_tax`.
   Done when: `prisma validate` passes, `prisma migrate status` is clean, the
   existing settings row reads with the new fields null/empty, and `tsc` passes.

2. [x] **Validation.** In `lib/settings-validation.ts`: add an optional day
   schema (`""` → `null`, otherwise a real `YYYY-MM-DD` calendar day → `Date` via
   the existing `dateValue` in `lib/expenses.ts`, accepting Arabic-Indic digits
   like other inputs), extend `salonInformationSchema` with the four license
   fields (numbers via `optionalText(50)`) and the expiry-after-issue rule, add
   `corporateTaxSchema` (month `""` → `null`, else integer 1–12) with its two
   ordering rules, and a pure `taxPeriodEndMonth(start)` helper. Each refinement
   reports its issue on the later field's path.
   Done when: unit tests in `lib/settings-validation.test.ts` cover empty →
   null, valid day, impossible day (2025-02-30), bad format, month bounds, each
   ordering rule (before, equal, after, one side empty), and end-month wrapping
   (1→12, 7→6), and `pnpm test` passes.

3. [x] **Server action.** In `actions/settings.ts`: add the four license fields
   to `INFORMATION_FIELDS`; add `updateCorporateTax` using `updateFields`. Make
   `saveSettings` compare and audit `Date` values by calendar day (`dayOf`) and
   treat `null` correctly, keeping the Decimal comparison for the others; a save
   with no real change writes nothing.
   Done when: `actions/settings.test.ts` covers saving corporate tax values
   (stored, audited as `YYYY-MM-DD`), unchanged dates producing no write, clearing
   a date to null, an ordering error returning `fieldErrors` with the submitted
   values, and a user without `settings.edit` getting `forbidden`; `pnpm test`
   passes.

4. [x] **UI and translations.** `InformationForm`: render the two date fields
   with the existing `DatePicker` (with label, hint-free, error wired via
   `aria-invalid`/`aria-describedby` like `ExpenseFields`; no `max`, since expiry
   and due dates are in the future) and the two number inputs via `FormField`.
   New `components/settings/CorporateTaxForm.tsx` following the same
   `useActionState`/`useFocusOnError`/`useSuccessToast` pattern, with the month
   select and the derived end month shown. Read-only viewers see values without
   inputs being editable (match how `readOnly` works today; a read-only
   `DatePicker` shows the formatted day). `app/(app)/settings/page.tsx` passes
   values as strings (`dayOf` / `""`, month as `"1"`–`"12"` / `""`) and adds the
   panel. Add `settings.information.*`, `settings.corporateTax.*`, and
   `audit.fields.*` keys to `locales/en.json` and `locales/ar.json`.
   Done when: `pnpm test` (including the locale key parity test), `pnpm lint`,
   and `pnpm exec tsc --noEmit` pass, and in the running app an admin can save,
   reload, and see each value in English and Arabic; an invalid order shows the
   field error and keeps the typed values; a viewer without `settings.edit` sees
   values but no Save button.

5. [x] **Repair review findings F-75 and F-76.** In `CorporateTaxForm`, offer
   "Not set" as a real `""` option in the month select (no placeholder), so a
   saved month can be cleared; show the read-only period in a labelled read-only
   input (no `name`, so nothing is submitted) instead of a paragraph.
   Done when: `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm test` pass; the
   select lists "Not set" first and choosing it submits `""`.

## Files / areas

- `prisma/schema.prisma`, new `prisma/migrations/<timestamp>_license_corporate_tax/`
- `lib/settings-validation.ts`, `lib/settings-validation.test.ts`
- `actions/settings.ts`, `actions/settings.test.ts`
- `components/settings/InformationForm.tsx`, new `components/settings/CorporateTaxForm.tsx`
- `app/(app)/settings/page.tsx`
- `locales/en.json`, `locales/ar.json`
- Reused: `components/ui/date-picker.tsx`, `lib/expenses.ts` (`dateValue`, `dayOf`)

## Data / contracts

| Field | Type | Empty value |
|---|---|---|
| `licenseIssueDate`, `licenseExpiryDate` | `DateTime? @db.Date` | `null` |
| `mainLicenseNumber`, `dcciNumber` | `String`, ≤ 50, single line | `""` |
| `corporateTaxRegistrationDate` | `DateTime? @db.Date` | `null` |
| `corporateTaxPeriodStartMonth` | `Int?` 1–12 | `null` |
| `firstTaxPeriodStart`, `firstTaxPeriodEnd`, `firstTaxReturnDueDate` | `DateTime? @db.Date` | `null` |

- Form wire format: dates `YYYY-MM-DD` or `""`; month `"1"`–`"12"` or `""`.
- End month is never stored: `((start + 10) % 12) + 1`.
- Action result reuses `SettingsFormState<Field>`; errors are the existing
  `required` / `invalid_input` keys.
- Audit: `settings.updated` on `SalonSettings`, old/new values per changed field.
- No migration of existing data; all new columns are nullable or default `""`.

## Testing

Vitest unit tests for the validation rules and the server action (steps 2–3).
No browser test command exists; step 4 is checked manually in the running app.

## Notes for the AI

- Read the relevant guide in `node_modules/next/dist/docs/` before touching the
  page or server action conventions.
- Dates are calendar days with no time zone meaning. Never format them with
  local-time `Date` methods on the server; use `dayOf` / `dateValue`.
- Keep user text rendered as plain React text (no HTML injection).
- The overview is near its 20,000-byte limit; do not add to it from this feature.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7995,"specSha256":"a7689c46bd05bf1b2b55c024ce7c6824bf92e06343540a0e3e49e3cc95978fb6","branch":"refs/heads/feature/license-corporate-tax-details","head":"ec03c56d6a26c74f7fe00c1204ebc466cf6e864b","baseRef":"refs/heads/main","baseCommit":"2c59ae382a997269d15e07832cdd04d7d61e46e0","sourceTree":"c42b1bf7e92ddf1276d3985a957e3a0b6c59306a","absentOptional":[]} -->

## Findings

### 33a/F-75 [P2] closed - Once a corporate tax period month is saved, the form offers no way back to "not set"

**File:** components/settings/CorporateTaxForm.tsx:82
**Found:** 2026-11-18 by /audit independent (scope: current; lens: quality)
**Why it matters:** The spec lists the field as a "start-month select (January–December, or none)" and says all new fields are optional. The server accepts `""` and stores `null` (`lib/settings-validation.ts` `startMonth`), but the select's options are only the twelve months; "Not set" is a placeholder, which `FormSelect` shows only while the value is empty (`components/ui/form-select.tsx`). After an Admin saves a month, even by mistake, the UI cannot clear it, while every other new field can be emptied (dates have the clear button, numbers are text inputs). No test covers clearing the month. Data is not at risk; the gap is the missing "none" choice.
**Suggested fix:** Add `{ value: "", label: t("corporateTax.notSet") }` as the first option and drop the `placeholder` prop, the pattern `EmployeeExpensesTab` and `EmployeeInvoicesTab` already use with `FormSelect` (its doc says a `""` option is selected when there is no placeholder). Optionally add an action test that submitting `""` over a stored month writes `null`. No current requirement is lost.
**Resolution:** 2026-11-18 by /implement (spec step 5): "Not set" is now the first `""` option and the placeholder is gone; added the action test "clears a stored tax period month to null". Awaiting `/audit` re-review.
2026-11-19 by /audit independent (target `ec03c56`): closed. `CorporateTaxForm.tsx:83-90` passes no `placeholder` and lists `{ value: "", label: notSet }` first, so `FormSelect` keeps `defaultValue` `""` as a selectable option and posts `""` through its hidden input (same pattern as the `filters.all` selects). The server maps `""` to `null` (`startMonth`), `saveSettings` detects `1 -> null` as a change, and `actions/settings.test.ts` "clears a stored tax period month to null" pins the write. No new defect introduced.

### 33a/F-76 [P3] closed - The read-only tax period text uses `aria-labelledby` on a plain paragraph, where it is not exposed

**File:** components/settings/CorporateTaxForm.tsx:72
**Found:** 2026-11-18 by /audit independent (scope: current; lens: quality)
**Why it matters:** For viewers without `settings.edit`, the period is shown as `<p aria-labelledby=...>`. ARIA does not allow naming the paragraph/generic role, so assistive technology ignores the association; the visible label above still precedes it in reading order, so impact is small. The read-only date fields, by contrast, keep a real label-to-control link through the disabled `DatePicker` trigger.
**Suggested fix:** Drop `aria-labelledby` (the adjacent label already reads first), or render the label and value as a `<dl>`/`<dt>`/`<dd>` pair. No current requirement is lost.
**Resolution:** 2026-11-18 by /implement (spec step 5): the read-only period is now a read-only `Input` (no `name`) linked to its `<Label htmlFor>`, replacing the paragraph. Awaiting `/audit` re-review.
2026-11-19 by /audit independent (target `ec03c56`): closed. `CorporateTaxForm.tsx:73-78` renders a read-only `Input` with `id={monthId}` and no `name`, named by `<Label htmlFor={monthId}>` (line 70), so the period is exposed as a labelled read-only textbox and nothing is submitted. The `-hint` id referenced by `aria-describedby` is used only on the editable select branch, where the hint is rendered. No new defect introduced.

## Independent review

**Status:** passed
**Target commit:** ec03c56d6a26c74f7fe00c1204ebc466cf6e864b
**Base commit:** 2c59ae382a997269d15e07832cdd04d7d61e46e0
**Base ref:** main
**Spec hash:** a7689c46bd05bf1b2b55c024ce7c6824bf92e06343540a0e3e49e3cc95978fb6
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-18T19:54:29Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-19T00:10:00Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

## Handoff

Review the active spec and the complete `2c59ae382a997269d15e07832cdd04d7d61e46e0..ec03c56d6a26c74f7fe00c1204ebc466cf6e864b` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

## Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `sha256sum blueprint/context/current-feature.md` / `git status --porcelain`: pass (HEAD, merge base, and spec hash match the request; only review.md and findings.md modified, plus the pre-existing untracked user file `blueprint/reference/corporate-tax.png`, which is outside the target delta)
- `pnpm exec tsc --noEmit`: pass
- `pnpm lint`: pass
- `pnpm test`: pass (43 files, 959 tests)
- `pnpm exec prisma validate`: pass

## Evidence

- Reviewed the full `2c59ae3..ec03c56` delta (17 files): schema and migration (nullable `DATE`/`INTEGER` and `TEXT DEFAULT ''` columns, no data migration), `lib/settings-validation.ts` (`optionalDay` via `isCalendarDate` + `dateValue`, `laterDay` refinements on the later field, `startMonth` 1-12, `taxPeriodEndMonth`), `actions/settings.ts` (new fields in `INFORMATION_FIELDS`, `updateCorporateTax` through `updateFields`, day-based `Date` comparison and `YYYY-MM-DD` audit values), `app/(app)/settings/page.tsx`, `InformationForm`, new `CorporateTaxForm` and `SettingsDateField`, `DatePicker` `readOnly`/`yearNavigation`, EN/AR locales, plan and overview edits.
- Security: `updateCorporateTax` reuses `updateFields`, which calls `requireSession` and checks `settings.edit` before parsing or writing; the page keeps `requirePermission`; all input is server-validated by Zod; values render as React text. Forbidden path pinned in `actions/settings.test.ts`.
- Performance: one transaction per save, one read plus at most one update and one audit insert; no new queries on the settings page beyond the existing single settings read.
- Tests: validation tests cover empty to null, valid/impossible/badly formatted days, month bounds, each ordering rule (before, equal, after, one side empty) and end-month wrapping; action tests cover storage, `YYYY-MM-DD` audit, unchanged dates writing nothing, clearing a date and the month to null, ordering errors with submitted values, out-of-range month, and forbidden.
- F-75 and F-76 re-examined against `CorporateTaxForm.tsx` at the target and closed.
- Check was not required by the request and was not run; no dev server was started.

## Findings

- F-75 closed, F-76 closed. No new findings.

## Remaining risk

- The UI (date pickers, month select clearing, read-only viewer rendering, Arabic/RTL) was not exercised in a running app in this review; Check was not required and no browser test command exists.
- `pnpm build` was not run.
- Audit JSON for the month stores the old value as a string (`"1"`) and the new value as a number (`1`), matching the existing `toString()` pattern for other non-string fields; display impact not verified.
