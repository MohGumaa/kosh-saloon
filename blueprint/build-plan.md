Build Plan
List the features that make up Kosh CRM in rough build order.
Each item is one real product slice. Scaffolding and visual prototyping are treated as pre-build work, not features.

Run /feature to spec the next unchecked item, or /feature 2 to pick a specific feature.

Keep completed items checked and append new features as the project grows.
Do not renumber completed features; archived feature specs will refer to their IDs.

Your features
- [x] 1. App shell & foundation - Connect PostgreSQL through Prisma, add shadcn/ui, environment variables, and the base layout with sidebar and header, plus the English/Arabic translation foundation with RTL switching and the Light/Dark/System theme foundation, so every later feature ships translated, RTL-ready, and themed.

- [x] 2. Authentication & sessions - Secure login, logout, password change, password reset by email, login notification emails, sessions, inactive-account protection, and authentication state.

- [x] 3. Roles & permissions - Implement ADMIN, SUPERVISOR, and STAFF roles with default permissions per role, granular permission management, and server-side authorization.

- [x] 4. Audit logging - Provide the audit log that every later feature writes to, recording authentication, user, permission, invoice, expense, percentage, settlement, and financial changes with the responsible user and timestamps, plus an admin audit log view.

- [x] 5. Salon settings - Manage salon name, license number, address, phone, email, logo, tax ID, currency, tax rate, and global employee share percentage.

- [x] 6. Employee management - Create, edit, activate/deactivate, view, and manage employee accounts, profiles, images, roles, and account details.

- [x] 7. Service management - Manage salon services with English/Arabic names, default prices, and active status.

- [x] 8. Invoice & transaction management - Create, view, edit, search, filter, pay, and cancel invoices while associating each transaction with an employee and service.

- [x] 9. Salon expense management - Record and manage salon expenses such as rent, utilities, supplies, maintenance, marketing, and other business costs.

- [x] 10. Employee expense management - Record employee deductions such as cash advances, withdrawals, personal expenses, and other amounts deducted from employee earnings.

- [x] 11. Employee revenue & share calculation - Calculate employee paid revenue, apply the employee's effective share percentage (an optional Admin-set per-employee percentage, otherwise the global one), and calculate employee earnings.

- [x] 12. Monthly employee settlements - Generate monthly settlements showing revenue, share percentage, earnings, expenses, adjustments, final payout, approval status, and payment status.

- [x] 13. Historical settlement protection - Preserve the exact share percentage and financial values used when a settlement was calculated so future global setting changes do not alter historical records, lock paid settlements, and apply corrections as audited adjustments on the next month's settlement.

- [x] 14. Admin dashboard - Build the main salon dashboard with revenue, bills, pending amounts, salon expenses, staff count, employee payouts, latest invoices, and revenue charts.

- [x] 15. Staff personal dashboard - Build a staff-focused dashboard showing personal revenue, paid/unpaid bills, share percentage, earnings, expenses, and current/final payout.

- [x] 16. Revenue reports - Provide daily, weekly, monthly, yearly, and custom-range revenue reports with paid/unpaid breakdowns and revenue by employee and service.

- [x] 17. Expense reports - Provide salon and employee expense reports with categories, date ranges, totals, and financial summaries.

- [x] 18. Employee performance reports - Show employee services, invoices, revenue, earnings, expenses, payout, trends, and service performance.
  - [x] 18a. Employee performance report - The `/reports/employees` report: an all-employees table and a single-employee view with trends and service performance; Staff see only their own.
  - [x] 18b. Employee profile performance tabs - The Performance and Invoices tabs on `/employees/[id]`, reusing the 18a report.

- [x] 19. Settlement reports - Provide monthly settlement reports with employee earnings, expenses, share percentages, approvals, and paid status.

- [x] 20. Security settings - Add the Security settings tab with the password change form from feature 2, the login notification email preference, and session/security controls.

- [x] 21. Notification settings - Add the Notifications settings tab for login notification preferences. Scheduled report and settlement emails are future work.

- [x] 22. English & Arabic translation completion - Review and complete English and Arabic translations across all navigation, forms, tables, messages, reports, and settings.

- [x] 23. RTL review - Verify and fix LTR English and RTL Arabic layouts across navigation, forms, tables, charts, dialogs, and responsive layouts.

- [x] 24. Theme polish - Apply the full Kosh visual style to Light, Dark, and System themes and persist each user's preference.

- [x] 25. Responsive CRM experience - Ensure dashboards, tables, forms, reports, navigation, and financial workflows work across desktop, tablet, and mobile.

- [x] 26. Financial validation & business rules - Validate revenue, share percentage, employee expenses, adjustments, final payout, invoice status, and settlement calculations with automated tests.

- [x] 27. Production deployment & database operations - Prepare PostgreSQL, Prisma migrations, environment variables, storage, backups, monitoring, and Vercel production deployment.

- [x] 28. Production security & permission testing - Test role boundaries, permission escalation, inactive accounts, unauthorized financial actions, session security, and sensitive data access.

- [ ] 29. Production readiness & QA - Complete end-to-end testing, error handling, loading/empty states, accessibility checks, performance checks, and final production verification.
  - [x] 29a. Error & loading states - Add a global error screen and one for the login pages, loading screens for every app page that loads data, and safe messages for unexpected server-action failures (no internal details shown).
  - [x] 29b. Empty states - Use one consistent empty-state pattern for every list, table, report and tab, with different wording for "nothing here yet" and "no results for these filters", in EN/AR.
  - [x] 29c. Accessibility pass - Check and fix form labels and error announcements, keyboard focus in dialogs and drawers, landmarks and a skip link, icon-only buttons, and contrast in both themes.
  - [x] 29d. Performance pass - Review database queries (repeated per-row queries, missing indexes, unbounded lists), client bundle size, and build output, and fix what the evidence shows.
  - [ ] 29e. End-to-end smoke tests - Browser tests for the main flows per role: login, create an invoice, settlements, reports, and access denied. Requires `/tests browser` first.
  - [ ] 29f. Final production verification - Production checklist in docs/operations.md, run the full checks, and a smoke checklist to run after deploy.

- [x] 30. Invoice date & multiple invoices on create - On the create invoice form, every user who can create invoices (Admin, Supervisor, and Staff for their own invoices) can pick the invoice date (default today, no future dates) and a number of invoices (default 1, up to 20); one save creates that many identical invoices, each with its own sequential number.

- [x] 31. Monthly closing statement - A printable `/reports/closing` page for one completed month, used to do the month-end calculation with the supervisor: total paid revenue, then one line per employee from their saved settlement (share + adjustments earned, minus advances already taken, = final payout still to pay, with status), then salon expenses by category, ending with the net the salon keeps = paid revenue − employee earnings − salon expenses. Employees without a settlement for that month are flagged "not settled" and the net is marked provisional until every active employee is settled. Visible only to users who can view both settlements and salon expenses. EN/AR, RTL, and Print / Save as PDF; nothing new is stored.

- [x] 32. Owner costs & net profit - Track owner-paid costs separately from the month-end closing with the supervisor, and show the owner's real profit before corporate tax.
  - [x] 32a. Owner cost categories - Rent, Electricity, Water and Internet salon expenses are owner costs: only Admin can add, edit, delete or see them. Non-admins never see them in the expense list, expense details, expense reports or the dashboard. The closing statement's "net kept" leaves them out for everyone, so it stays the figure agreed with the supervisor.
    - Update: Water is no longer an owner cost. It is paid from the salon cash, so Admin and Supervisor can both add it (fix "let supervisors add water expenses").
  - [x] 32b. Owner net profit - Admin only. On the monthly closing statement, a section below the shared sheet: net kept − owner costs by category = owner net profit. Plus a yearly Profit & Loss page `/reports/profit-loss?year=YYYY` for the Jan–Dec tax period: paid revenue, employee earnings (salary), salon expenses, owner costs by category, net income before tax. Printable, EN/AR, nothing new stored, no tax amount calculated.

- [x] 33. Company registration & tax details - Record the trade license and UAE corporate tax registration in Settings, and use the salon logo in emails and printable documents.
  - [x] 33a. License & corporate tax details - Admin-editable on the Information tab. License: issue date, expiry date, main license no., DCCI no. New "Corporate tax" panel: effective registration date, tax period (pick the start month; the end month is derived as 12 months later and shown, e.g. January – December), first tax period start date, first tax period end date, first return filing due date. All optional; dates validated (end after start, due date after period end). Audited like other settings changes. EN/AR. Nothing is calculated from them yet; the Profit & Loss page keeps its Jan–Dec year.
  - [x] 33b. Logo in emails & documents - When a logo is uploaded (existing Vercel Blob upload), show it in the header of login-notification and password-reset emails and on the printable closing statement and Profit & Loss pages; fall back to the salon name when no logo is set.

Future features
These should remain outside V1 until the core CRM is stable:

Customer management - Customer profiles, contact information, visit history, invoices, and service history.

Appointments & calendar - Manage customer appointments, employee schedules, availability, and daily salon calendars.

Inventory management - Track salon products, stock levels, purchases, usage, and inventory expenses.

POS & product sales - Sell salon products alongside services and include them in financial reporting.

Tips & additional employee earnings - Track tips and other employee income separately from the standard service-share calculation.

Receipt & invoice printing - Support printable receipts, invoice PDFs, thermal printers, salon branding, and configurable invoice layouts.

Invoice tax calculation - Apply the configured tax rate to invoices and show tax in reports and receipts.

Automated notifications - Send scheduled daily, weekly, and monthly report emails, settlement notifications, and WhatsApp or SMS notifications for reports, appointments, settlements, and other events.

Multi-branch support - Support multiple Kosh salon locations with branch-specific employees, services, transactions, expenses, and reporting.

Customer loyalty & memberships - Add loyalty points, memberships, discounts, packages, and customer rewards.

Online booking - Allow customers to book services and select employees through an online booking interface.

Advanced analytics - Add deeper business analytics, service trends, employee trends, profitability analysis, and customizable reports.

Mobile/PWA experience - Provide an installable mobile-friendly Kosh CRM experience for staff and management.
