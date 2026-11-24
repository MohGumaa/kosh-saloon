import Link from "next/link";
import { Plus, Wallet } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DatePicker } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { FormSelect } from "@/components/ui/form-select";
import { resolvePage } from "@/lib/audit";
import { db } from "@/lib/db";
import {
  EMPLOYEE_EXPENSE_CATEGORIES,
  EMPLOYEE_EXPENSE_PAGE_SIZE,
  employeeExpenseListHref,
  employeeExpenseWhere,
  parseEmployeeExpenseFilters,
} from "@/lib/employee-expenses";
import {
  DEFAULT_EXPENSE_PERIOD,
  EXPENSE_PERIODS,
  activeExpensePeriod,
  salonToday,
  type ExpensePeriod,
} from "@/lib/expenses";
import { getSalonSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

const COLUMNS = ["date", "category", "amount", "description", "createdBy"] as const;

const linkClass =
  "rounded-md font-medium text-primary-text underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring";

const chipClass =
  "flex h-9 items-center rounded-xl border px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring";

const activeChipClass = "border-primary bg-primary text-primary-foreground hover:bg-primary-hover";

interface EmployeeExpensesTabProps {
  employeeId: string;
  searchParams: Record<string, string | string[] | undefined>;
  canCreate: boolean;
}

/** One employee's deductions, for a viewer the page has checked holds `employee_expenses.view`. */
export async function EmployeeExpensesTab({ employeeId, searchParams, canCreate }: EmployeeExpensesTabProps) {
  const filters = parseEmployeeExpenseFilters(searchParams);
  const filtered = Object.keys(filters).length > 0;
  const where = employeeExpenseWhere(employeeId, filters, salonToday());
  const activePeriod = activeExpensePeriod(filters);
  // All time with no category: an empty list means nothing was ever recorded.
  const noExpensesAtAll = activePeriod === "all" && !filters.category;
  // A period link keeps the category but replaces any From/To dates.
  const periodHref = (period: ExpensePeriod) =>
    employeeExpenseListHref(employeeId, {
      category: filters.category,
      period: period === DEFAULT_EXPENSE_PERIOD ? undefined : period,
    });
  const clearHref = employeeExpenseListHref(employeeId, {});
  const newHref = `/employees/${employeeId}/expenses/new`;

  const [t, locale, { currency }, total] = await Promise.all([
    getTranslations("employeeExpenses"),
    getLocale(),
    getSalonSettings(),
    db.employeeExpense.count({ where }),
  ]);
  const totalPages = Math.ceil(total / EMPLOYEE_EXPENSE_PAGE_SIZE);
  const page = resolvePage(searchParams.page, totalPages);

  const expenses =
    total === 0
      ? []
      : await db.employeeExpense.findMany({
          where,
          // The id breaks ties, so deductions saved in the same millisecond keep one order across pages.
          orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * EMPLOYEE_EXPENSE_PAGE_SIZE,
          take: EMPLOYEE_EXPENSE_PAGE_SIZE,
          select: {
            id: true,
            category: true,
            amount: true,
            description: true,
            date: true,
            createdBy: { select: { name: true } },
          },
        });

  const price = new Intl.NumberFormat(locale, { style: "currency", currency });
  // A calendar day stored as UTC midnight; formatting it in UTC keeps the same day for every viewer.
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>
        </div>
        {canCreate && (
          <Link
            href={newHref}
            className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-ring"
          >
            <Plus aria-hidden className="size-4" />
            {t("new")}
          </Link>
        )}
      </div>

      <form
        method="get"
        action={`/employees/${employeeId}`}
        aria-label={t("filters.label")}
        className="grid min-w-0 gap-4 rounded-2xl border bg-card p-5 text-card-foreground shadow-card sm:grid-cols-2 lg:grid-cols-4 lg:p-6"
      >
        {/* Keeps the submitted filters on this tab. */}
        <input type="hidden" name="tab" value="expenses" />
        <nav aria-label={t("periods.label")} className="sm:col-span-2 lg:col-span-4">
          <ul className="flex flex-wrap gap-2">
            {EXPENSE_PERIODS.map((period) => {
              const active = activePeriod === period;
              return (
                <li key={period}>
                  <Link
                    href={periodHref(period)}
                    aria-current={active ? "page" : undefined}
                    className={cn(chipClass, active && activeChipClass)}
                  >
                    {t(`periods.${period}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {/* Keeps the chosen period when the form is submitted without dates. */}
        {filters.period && <input type="hidden" name="period" value={filters.period} />}
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="filter-category" className="text-sm font-medium">
            {t("filters.category")}
          </label>
          <FormSelect
            id="filter-category"
            name="category"
            defaultValue={filters.category ?? ""}
            options={[
              { value: "", label: t("filters.all") },
              ...EMPLOYEE_EXPENSE_CATEGORIES.map((category) => ({
                value: category,
                label: t(`categories.${category}`),
              })),
            ]}
          />
        </div>
        {(["from", "to"] as const).map((key) => (
          <div key={key} className="flex flex-col gap-2">
            <label htmlFor={`filter-${key}`} className="text-sm font-medium">
              {t(`filters.${key}`)}
            </label>
            <DatePicker id={`filter-${key}`} name={key} defaultValue={filters[key]} clearable />
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            className="h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-ring"
          >
            {t("filters.apply")}
          </button>
          {filtered && (
            <Link href={clearHref} className={cn(linkClass, "text-sm")}>
              {t("filters.clear")}
            </Link>
          )}
        </div>
      </form>

      {/* min-w-0 lets the card shrink below the table, so the table scrolls instead of widening the page. */}
      <section className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground shadow-card lg:p-6">
        {expenses.length === 0 ? (
          noExpensesAtAll ? (
            <EmptyState
              icon={Wallet}
              title={t("empty.title")}
              description={t(canCreate ? "empty.create" : "empty.view")}
              headingLevel="h3"
              action={
                canCreate && (
                  <Link href={newHref} className={cn(linkClass, "text-sm")}>
                    {t("new")}
                  </Link>
                )
              }
            />
          ) : filtered ? (
            <EmptyState
              icon={Wallet}
              title={t("empty.noMatchTitle")}
              description={t("empty.noMatch")}
              headingLevel="h3"
              action={
                <Link href={clearHref} className={cn(linkClass, "text-sm")}>
                  {t("filters.clear")}
                </Link>
              }
            />
          ) : (
            // The default view is this month, so an empty list may only mean an empty month.
            <EmptyState
              icon={Wallet}
              title={t("empty.monthTitle")}
              description={t("empty.month")}
              headingLevel="h3"
              action={
                <Link href={periodHref("all")} className={cn(linkClass, "text-sm")}>
                  {t("periods.all")}
                </Link>
              }
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-3xl text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    {COLUMNS.map((column) => (
                      <th key={column} scope="col" className="px-3 py-2.5 text-start font-medium">
                        {t(`columns.${column}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {expenses.map((expense) => (
                    <tr key={expense.id}>
                      <th scope="row" className="px-3 py-3 text-start font-medium whitespace-nowrap">
                        <Link href={`/employees/${employeeId}/expenses/${expense.id}`} className={linkClass}>
                          {day.format(expense.date)}
                        </Link>
                      </th>
                      <td className="px-3 py-3 whitespace-nowrap">{t(`categories.${expense.category}`)}</td>
                      <td className="px-3 py-3 tabular-nums whitespace-nowrap">
                        <span dir="ltr">{price.format(expense.amount.toNumber())}</span>
                      </td>
                      <td className="max-w-xs px-3 py-3">
                        {expense.description ? (
                          <span dir="auto" className="block truncate">
                            {expense.description}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">–</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span dir="auto" className="break-words">
                          {expense.createdBy.name}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav
                aria-label={t("pagination.label")}
                className="mt-4 flex items-center justify-between gap-4 border-t pt-4 text-sm"
              >
                {page > 1 ? (
                  <Link href={employeeExpenseListHref(employeeId, filters, page - 1)} className={linkClass}>
                    {t("pagination.previous")}
                  </Link>
                ) : (
                  <span aria-disabled="true" className="text-muted-foreground">
                    {t("pagination.previous")}
                  </span>
                )}
                <span className="text-muted-foreground">{t("pagination.page", { page, total: totalPages })}</span>
                {page < totalPages ? (
                  <Link href={employeeExpenseListHref(employeeId, filters, page + 1)} className={linkClass}>
                    {t("pagination.next")}
                  </Link>
                ) : (
                  <span aria-disabled="true" className="text-muted-foreground">
                    {t("pagination.next")}
                  </span>
                )}
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}
