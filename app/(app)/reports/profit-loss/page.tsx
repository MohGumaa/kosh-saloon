import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, FileBarChart } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { Prisma } from "@/generated/prisma/client";
import { PrintButton } from "@/components/reports/PrintButton";
import { ProfitLossYearSelect } from "@/components/reports/ProfitLossYearSelect";
import { EmptyState } from "@/components/ui/empty-state";
import { requireSession } from "@/lib/auth/current-user";
import { salonMonth } from "@/lib/earnings";
import { canSeeOwnerCosts, dateValue } from "@/lib/expenses";
import { SALON_TIME_ZONE } from "@/lib/invoices";
import { CLOSING_STATEMENT_PATH, parseProfitLossYear, type CategoryTotal } from "@/lib/reports";
import { loadProfitAndLoss } from "@/lib/reports-data";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profitLoss");
  return { title: t("title") };
}

const numberCell = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";

const headCell = "px-3 py-2 text-xs font-medium";

const linkClass =
  "rounded-md font-medium text-primary-text underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring";

const markerClass = "ms-2 rounded-full px-2 py-0.5 text-xs font-normal whitespace-nowrap";

export default async function ProfitLossPage({ searchParams }: PageProps<"/reports/profit-loss">) {
  const { user } = await requireSession();
  // Owner figures: the role alone decides, as for every owner cost.
  if (!canSeeOwnerCosts(user)) redirect("/forbidden");

  const currentMonth = salonMonth();
  const currentYear = Number(currentMonth.slice(0, 4));
  const year = parseProfitLossYear((await searchParams).year, currentYear);
  const locale = await getLocale();
  const [data, t, tExpenses] = await Promise.all([
    loadProfitAndLoss(year, currentMonth),
    getTranslations("profitLoss"),
    getTranslations("expenses"),
  ]);

  const price = new Intl.NumberFormat(locale, { style: "currency", currency: data.currency });
  const count = new Intl.NumberFormat(locale);
  const yearLabel = new Intl.NumberFormat(locale, { useGrouping: false }).format(year);
  // The first of the month at UTC midnight, formatted in UTC, names the same month for every viewer.
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const generatedAt = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: SALON_TIME_ZONE,
  }).format(new Date());

  const money = (amount: Prisma.Decimal, strong = false) => (
    <span dir="ltr" className={cn(strong && "font-semibold", amount.isNegative() && "text-destructive")}>
      {price.format(amount.toNumber())}
    </span>
  );
  const isEmpty =
    data.paidRevenue.isZero() &&
    data.employeeEarnings.isZero() &&
    data.salonExpenses.length === 0 &&
    data.ownerCosts.length === 0;
  const negative = data.netBeforeTax.isNegative();

  const categoryRows = (rows: CategoryTotal[], emptyLabel: string) =>
    rows.length === 0 ? (
      <tr>
        <td colSpan={3} className="px-3 py-2.5 ps-6 text-muted-foreground">
          {emptyLabel}
        </td>
      </tr>
    ) : (
      rows.map((row) => (
        <tr key={row.category} className="break-inside-avoid">
          <th scope="row" className="px-3 py-2.5 ps-6 text-start font-normal">
            {tExpenses(`categories.${row.category}`)}
          </th>
          <td className={numberCell}>{count.format(row.count)}</td>
          <td className={numberCell}>{money(row.total.negated())}</td>
        </tr>
      ))
    );

  const groupHeading = (label: string) => (
    <tr>
      <th scope="rowgroup" colSpan={3} className="px-3 pt-5 pb-1 text-start font-semibold">
        {label}
      </th>
    </tr>
  );

  const subtotal = (label: string, amount: Prisma.Decimal) => (
    <tr className="border-t border-foreground/40 font-medium">
      <th scope="row" className="px-3 py-2.5 text-start">
        {label}
      </th>
      <td />
      <td className={numberCell}>{money(amount.negated(), true)}</td>
    </tr>
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 print:max-w-none print:gap-0">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold lg:text-3xl">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <PrintButton label={t("print")} />
      </div>

      <ProfitLossYearSelect year={year} currentYear={currentYear} firstYear={data.firstYear} />

      {data.provisional && (
        <div
          role="status"
          className="flex gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-sm print:border-black print:bg-white"
        >
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-warning print:text-black" />
          <div className="flex flex-col gap-1">
            <p className="font-semibold">{t("provisional.title")}</p>
            {data.inProgress && <p>{t("provisional.inProgress")}</p>}
            {data.provisionalMonths.length > 0 && (
              <>
                <p>{t("provisional.months")}</p>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {data.provisionalMonths.map((month) => {
                    const label = monthName.format(dateValue(`${month}-01`));
                    return (
                      <li key={month}>
                        <Link href={`${CLOSING_STATEMENT_PATH}?month=${month}`} className={cn(linkClass, "print:hidden")}>
                          {label}
                        </Link>
                        <span className="hidden print:inline">{label}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      <article
        aria-labelledby="profit-loss-title"
        className="min-w-0 rounded-2xl border bg-card p-6 text-card-foreground shadow-card sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-foreground pb-6">
          <div className="flex min-w-0 items-center gap-4">
            {data.salon.logo && (
              <Image
                src={data.salon.logo}
                alt={data.salon.name}
                width={64}
                height={64}
                className="size-16 shrink-0 rounded-lg object-contain"
              />
            )}
            <div className="min-w-0">
              <p dir="auto" className="text-lg font-semibold break-words">
                {data.salon.name}
              </p>
              {data.salon.licenseNumber && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("license")} <span dir="auto">{data.salon.licenseNumber}</span>
                </p>
              )}
            </div>
          </div>
          <div className="text-end">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("sheetLabel")}</p>
            <h2 id="profit-loss-title" className="mt-1 text-xl font-semibold">
              {t("period", { year: yearLabel })}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("generated", { date: generatedAt })}</p>
          </div>
        </header>

        {isEmpty && <EmptyState icon={FileBarChart} description={t("empty")} headingLevel="h3" className="mt-6" />}

        <div className="mt-6 overflow-x-auto print:overflow-visible">
          <table aria-labelledby="profit-loss-title" className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-foreground/70 text-muted-foreground">
                <th scope="col" className={cn(headCell, "text-start")}>
                  {t("columns.item")}
                </th>
                <th scope="col" className={cn(headCell, "text-end")}>
                  {t("columns.entries")}
                </th>
                <th scope="col" className={cn(headCell, "text-end")}>
                  {t("columns.amount")}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="break-inside-avoid">
                <th scope="row" className="px-3 py-2.5 text-start font-semibold">
                  {t("lines.revenue")}
                </th>
                <td className={cn(numberCell, "text-muted-foreground")}>
                  {t("lines.invoices", { count: data.invoiceCount })}
                </td>
                <td className={numberCell}>{money(data.paidRevenue, true)}</td>
              </tr>
              <tr className="break-inside-avoid">
                <th scope="row" className="px-3 py-2.5 text-start font-semibold">
                  {t("lines.employeeEarnings")}
                  <span className="block text-xs font-normal text-muted-foreground">{t("lines.earningsHint")}</span>
                </th>
                <td />
                <td className={numberCell}>{money(data.employeeEarnings.negated(), true)}</td>
              </tr>
            </tbody>
            <tbody>
              {groupHeading(t("lines.salonExpenses"))}
              {categoryRows(data.salonExpenses, t("lines.noSalonExpenses"))}
              {subtotal(t("lines.salonExpensesTotal"), data.salonExpensesTotal)}
            </tbody>
            <tbody>
              {groupHeading(t("lines.ownerCosts"))}
              {categoryRows(data.ownerCosts, t("lines.noOwnerCosts"))}
              {subtotal(t("lines.ownerCostsTotal"), data.ownerCostsTotal)}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-foreground">
                <th scope="row" className="px-3 py-4 text-start text-base font-semibold">
                  {t("lines.net")}
                  {data.provisional && (
                    <span className={cn(markerClass, "bg-warning-soft text-warning")}>{t("provisional.badge")}</span>
                  )}
                </th>
                <td />
                <td
                  className={cn(
                    numberCell,
                    "py-4 text-xl font-semibold",
                    negative ? "text-destructive" : "text-success",
                  )}
                >
                  <span dir="ltr">{price.format(data.netBeforeTax.toNumber())}</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{t("note")}</p>
      </article>
    </div>
  );
}
