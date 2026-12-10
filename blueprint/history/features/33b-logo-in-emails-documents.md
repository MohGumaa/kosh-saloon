# Feature: Logo in emails & documents

**From build-plan:** feature 33b
**Build attempt:** 1
**Branch:** feature/logo-in-emails-documents
**Status:** verified

## Goal

Brand the login-notification and password-reset emails with the salon logo, or
the salon name when no logo is uploaded. Confirm that the printable closing
statement and Profit & Loss pages already do the same.

## In scope

- An HTML header at the top of both emails:
  - If `SalonSettings.logo` is set, show an `<img>` with the stored Blob URL,
    using the salon name as `alt` text.
  - If no logo is set, show the salon name as a heading.
- Read the salon name and logo from `getSalonSettings()` inside the existing
  after-response callbacks in `actions/auth.ts`.
- Check that the closing statement and P&L pages meet the plan line. Today they
  show the logo when one is set, always show the salon name, and use the same
  header on screen and in print. No code change is expected there.

## Out of scope

- Changing logo upload, storage, or size limits.
- Any other email, scheduled email, or new email type.
- Adding a header to the plain-text email part. The text body stays as it is.
- Embedding the image as an attachment or base64. The email links the public
  Blob URL.
- Tax or license details in emails.

## Build loop

`workflow.stepReview` is `feature`, so build all steps, then send one review
packet. `workflow.checkpointCommits` is `disabled`, so no step commits.
`/complete` creates the single feature commit.

## Build steps

- [x] **1. Email header in templates.** In `lib/auth/emails.ts`:
  - Add a `salon: { name: string; logo: string | null }` field to
    `LoginNotificationDetails` and `PasswordResetDetails`.
  - Have `layout()` render the header before the body:
    - With a logo: `<img src alt height="64" style="max-height:64px;width:auto">`.
    - Without a logo: the name in a `<p>` styled as a heading.
  - Escape both the name and the URL with the existing `escapeHtml`.
  - Extend `lib/auth/emails.test.ts`.

  **Done when:** `pnpm test` passes with new cases for: logo present (an `img`
  with escaped `src` and `alt`), no logo (the escaped name and no `<img>`), a
  name containing HTML (escaped in both cases), and unchanged `text`. Also
  `pnpm exec tsc --noEmit` reports only the expected errors at the two callers
  in `actions/auth.ts`, which step 2 fixes.
- [x] **2. Pass salon details from the send paths.** In `actions/auth.ts`:
  - Login notification: reuse the `getSalonSettings()` result already read for
    the `loginNotificationsEnabled` check, so there is no second read.
  - Password reset: call `getSalonSettings()` inside the existing
    `afterResponse` callback, before the token is written.
  - Both run after the response, so sign-in and reset timing and responses do
    not change.

  **Done when:** `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm test` pass.
  With no `EMAIL_API_KEY` in development, triggering each email prints it to
  the server console as before. Checking the HTML is covered by the unit tests
  because the dev console prints only the text part.
- [x] **3. Confirm the documents.**
  - Open `/reports/closing` and `/reports/profit-loss` with and without a logo,
    and open the print preview.
  - Only if the logo is missing in print, or the name does not show when there
    is no logo, make the smallest fix in the two page headers.

  **Done when:** both pages show the logo plus the salon name when a logo is
  set, and only the name when it is not, on screen and in print. If no browser
  check is run, record that as not done.

- [x] **4. Settings logo panel layout (user-requested revision).** In
  `components/settings/LogoForm.tsx`:
  - Make the preview a full circle, and have the logo fill the whole circle
    (`object-cover`). The empty state stays inside the circle.
  - Put the Upload and Remove buttons on one line. The Upload button stays tied
    to the upload form through the `form` attribute, so the two forms stay
    separate.
  - Show the Remove button in red using the existing `destructive` button
    variant.
  - No change to actions, validation, messages, or read-only behavior.

  **Done when:** `pnpm lint`, typecheck, and `pnpm test` pass. In Settings, the
  logo shows as a filled circle, Upload and Remove sit on one line with Remove
  in red, and both still work. The user confirms the look in the browser.

## Files / areas

- `lib/auth/emails.ts`: `layout()`, the two detail interfaces, and the two
  builders.
- `lib/auth/emails.test.ts`: new header cases.
- `components/settings/LogoForm.tsx`: preview shape and button row (step 4).
- `actions/auth.ts`: the `login` and `requestPasswordReset` after-response
  callbacks.
- `app/(app)/reports/closing/page.tsx` and
  `app/(app)/reports/profit-loss/page.tsx`: check only. Both already render
  `data.salon.logo` and `data.salon.name` from `lib/reports-data.ts`.

## Data / contracts

- Nothing new is stored, and there are no schema or migration changes.
- `SalonSettings.name` is a `String` that defaults to "Kosh Salon", so it is
  always present. `SalonSettings.logo` is a `String?` holding the public Vercel
  Blob URL from the existing upload action.
- `EmailMessage` (`to`, `subject`, `text`, `html`) and `sendEmail` are
  unchanged.
- Safe rendering:
  - The salon name is admin-entered text, and the URL is used inside an HTML
    attribute. Both must go through `escapeHtml`.
  - Never insert either value raw.
  - `dir` and `lang` stay on `<html>`, so the header follows the recipient's
    language direction.

## Testing

- Unit tests (Vitest, `pnpm test`) cover the email HTML in `lib/auth/emails.test.ts`.
- There is no Verify command and no Browser tests command, so no browser
  automation.
- The document check in step 3 is a manual browser check. A real email
  delivery check through Resend is not part of Done unless the user runs one.

## Notes for the AI

- Email clients often block remote images by default. The `alt` text (the
  salon name) is the visible fallback, so it is required.
- Do not add a settings read before the response. Reads stay inside
  `afterResponse` so account existence and timing are not revealed.
- Keep `escapeHtml` local to `lib/auth/emails.ts`. Do not add a shared helper
  for this.
- The build-plan requirement "fall back to the salon name when no logo is set" is
  already met on the documents because the name is always shown. Do not remove
  the name when a logo exists.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6473,"specSha256":"ed797bd888afbf2fb541d671d4b6cc86b3c6ac6ac2e7e7d05468e287976198e6","branch":"refs/heads/feature/logo-in-emails-documents","head":"e2abe82d60c3e7e153da36aa4a2192569e49fa45","baseRef":"refs/heads/main","baseCommit":"52f7e559e71af884ca6f2db9bc1e1fb8b19665a5","sourceTree":"00a2e29d3094752b658e60a357a3d550926ca8a0","absentOptional":[]} -->

## Independent review

**Status:** passed
**Target commit:** e2abe82d60c3e7e153da36aa4a2192569e49fa45
**Base commit:** 52f7e559e71af884ca6f2db9bc1e1fb8b19665a5
**Base ref:** main
**Spec hash:** ed797bd888afbf2fb541d671d4b6cc86b3c6ac6ac2e7e7d05468e287976198e6
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-12-10T19:57:26Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-12-10T20:03:41Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

## Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `sha256sum blueprint/context/current-feature.md`, `git status --short`: pass (all match the request; only `blueprint/context/review.md` modified)
- `pnpm test`: pass (43 files, 967 tests)
- `pnpm lint`: pass
- `pnpm exec tsc --noEmit`: pass
- `pnpm build`: pass

## Evidence

- Reviewed the full `52f7e55..e2abe82` delta: `lib/auth/emails.ts`, `lib/auth/emails.test.ts`, `actions/auth.ts`, `actions/auth.test.ts`, `components/settings/LogoForm.tsx`, and the spec.
- Security: `header()` passes both the salon name and the logo URL through the local `escapeHtml` (covers `& < > " '`), so attribute and text contexts are safe; the logo value is only ever written from the server-side Blob `put()` result in `actions/settings.ts`, never from client input.
- Security/timing: both `getSalonSettings()` reads stay inside `afterResponse` (`after()` plus try/catch), so sign-in and reset responses and timing are unchanged and account existence is not revealed; login reuses the single settings read, matching the spec.
- Performance: one extra settings read per password-reset email, after the response; no hot-path or unbounded work added.
- Tests: new `email header` cases cover logo present (escaped `src`/`alt`), no logo (name, no `<img>`), HTML in the name (escaped in heading and alt), and an unchanged text part; the login action test asserts the header reaches `sendEmail`. The reset caller is enforced by the required `salon` type field.
- Quality: `LogoForm` keeps the upload and remove forms separate, the Upload button submits via `form="logo-upload-form"` (Base UI `Button` spreads props to the native button, and `onSubmit` size check still runs), Remove uses the existing `destructive` variant; actions, validation, and messages unchanged. Inline styles in the email HTML follow the existing email pattern, not app UI.

## Findings

- None

## Remaining risk

- Step 3 (closing statement and P&L pages on screen and in print) and step 4 (settings logo look) are manual browser checks; this review did not run a browser, and Check was not required.
- Real email rendering through Resend (remote image blocking, client support for `max-height`) was not exercised; only the generated HTML was verified by unit tests.
- No `Verify` or `Browser tests` command is declared for this project.
