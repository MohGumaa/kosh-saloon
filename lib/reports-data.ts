/**
 * The report queries. Each loader runs only after its page's `canView…Report` check; a
 * section's queries run only when its `…Sections` flag allows them.
 */
import { Prisma } from "@/generated/prisma/client";
import { bucketExpenses, bucketInvoices, chartBuckets } from "@/lib/dashboard";
import { db } from "@/lib/db";
import { OWNER_COST_EXPENSES, SALON_CASH_EXPENSES, dateValue } from "@/lib/expenses";
import { SALON_TIME_ZONE, salonDayRange } from "@/lib/invoices";
import { paidRevenueWhere, salonMonth } from "@/lib/earnings";
import {
  closingStatement,
  employeePerformanceRows,
  ownerNetProfit,
  performanceFigures,
  profitAndLoss,
  settlementReportTotals,
  type EmployeeReportSections,
  type ExpenseSections,
  type GroupedExpense,
  type GroupedRevenue,
  type RevenueReportRange,
  type RevenueSections,
  type SettlementReportRange,
  type SettlementReportScope,
} from "@/lib/reports";
import { getSalonSettings } from "@/lib/settings";
import { expensesWhere, monthOf, monthPeriod } from "@/lib/settlements";

const STATUSES: ("PAID" | "UNPAID")[] = ["PAID", "UNPAID"];

export async function loadRevenueReport(
  range: Pick<RevenueReportRange, "from" | "to" | "group">,
  sections: RevenueSections,
  timeZone: string = SALON_TIME_ZONE,
) {
  const where = { status: { in: STATUSES }, createdAt: salonDayRange(range.from, range.to, timeZone) };

  const [settings, invoices, byService, byEmployee] = await Promise.all([
    getSalonSettings(),
    db.invoice.findMany({ where, select: { createdAt: true, amount: true, status: true } }),
    db.invoice.groupBy({ by: ["serviceId", "status"], where, _sum: { amount: true }, _count: { _all: true } }),
    sections.byEmployee
      ? db.invoice.groupBy({ by: ["employeeId", "status"], where, _sum: { amount: true }, _count: { _all: true } })
      : null,
  ]);

  const [services, employees] = await Promise.all([
    byService.length === 0
      ? []
      : db.service.findMany({
          where: { id: { in: [...new Set(byService.map((row) => row.serviceId))] } },
          select: { id: true, nameEn: true, nameAr: true, isActive: true },
        }),
    !byEmployee || byEmployee.length === 0
      ? []
      : db.user.findMany({
          where: { id: { in: [...new Set(byEmployee.map((row) => row.employeeId))] } },
          select: { id: true, name: true, image: true, isActive: true },
        }),
  ]);

  const buckets = bucketInvoices(invoices, chartBuckets(range.from, range.to, range.group), range.group, timeZone);
  const totals = buckets.reduce(
    (sum, bucket) => ({
      paid: sum.paid.plus(bucket.paid),
      unpaid: sum.unpaid.plus(bucket.unpaid),
      count: sum.count + bucket.paidCount + bucket.unpaidCount,
    }),
    { paid: new Prisma.Decimal(0), unpaid: new Prisma.Decimal(0), count: 0 },
  );

  return {
    currency: settings.currency,
    totals: { ...totals, gross: totals.paid.plus(totals.unpaid) },
    buckets,
    byService: {
      rows: byService.map((row): GroupedRevenue => ({
        id: row.serviceId,
        status: row.status,
        amount: row._sum.amount,
        count: row._count._all,
      })),
      details: new Map(services.map((service) => [service.id, service])),
    },
    byEmployee: byEmployee && {
      rows: byEmployee.map((row): GroupedRevenue => ({
        id: row.employeeId,
        status: row.status,
        amount: row._sum.amount,
        count: row._count._all,
      })),
      details: new Map(employees.map((employee) => [employee.id, employee])),
    },
  };
}

export type RevenueReportData = Awaited<ReturnType<typeof loadRevenueReport>>;

/**
 * The expense report queries, by each entry's calendar `date`. Runs only after
 * `canViewExpenseReport`; each section's queries run only when `expenseSections` allows them.
 * Without `ownerCosts` (`canSeeOwnerCosts(viewer)`), owner-cost salon expenses are left out.
 */
export async function loadExpenseReport(
  range: Pick<RevenueReportRange, "from" | "to" | "group">,
  sections: ExpenseSections,
  ownerCosts: boolean,
) {
  const where = { date: { gte: dateValue(range.from), lte: dateValue(range.to) } };
  const salonWhere = { ...where, ...(!ownerCosts && SALON_CASH_EXPENSES) };
  const grouped = { _sum: { amount: true }, _count: { _all: true } } as const;

  const [settings, salonRows, salonByCategory, employeeRows, employeeByCategory, byEmployee] = await Promise.all([
    getSalonSettings(),
    sections.salon ? db.salonExpense.findMany({ where: salonWhere, select: { date: true, amount: true } }) : null,
    sections.salon ? db.salonExpense.groupBy({ by: ["category"], where: salonWhere, ...grouped }) : null,
    sections.employee ? db.employeeExpense.findMany({ where, select: { date: true, amount: true } }) : null,
    sections.employee ? db.employeeExpense.groupBy({ by: ["category"], where, ...grouped }) : null,
    sections.byEmployee ? db.employeeExpense.groupBy({ by: ["employeeId"], where, ...grouped }) : null,
  ]);

  const employees =
    !byEmployee || byEmployee.length === 0
      ? []
      : await db.user.findMany({
          where: { id: { in: byEmployee.map((row) => row.employeeId) } },
          select: { id: true, name: true, image: true, isActive: true },
        });

  const keys = chartBuckets(range.from, range.to, range.group);
  const section = (
    rows: { date: Date; amount: Prisma.Decimal }[] | null,
    byCategory: { category: string; _sum: { amount: Prisma.Decimal | null }; _count: { _all: number } }[] | null,
  ) => {
    if (!rows || !byCategory) return null;
    const buckets = bucketExpenses(rows, keys, range.group);
    return {
      total: buckets.reduce((sum, bucket) => sum.plus(bucket), new Prisma.Decimal(0)),
      count: rows.length,
      buckets,
      byCategory: byCategory.map((row): GroupedExpense => ({
        id: row.category,
        amount: row._sum.amount,
        count: row._count._all,
      })),
    };
  };

  return {
    currency: settings.currency,
    keys,
    salon: section(salonRows, salonByCategory),
    employee: section(employeeRows, employeeByCategory),
    byEmployee: byEmployee && {
      rows: byEmployee.map((row): GroupedExpense => ({
        id: row.employeeId,
        amount: row._sum.amount,
        count: row._count._all,
      })),
      details: new Map(employees.map((employee) => [employee.id, employee])),
    },
  };
}

export type ExpenseReportData = Awaited<ReturnType<typeof loadExpenseReport>>;

const PERFORMANCE_EMPLOYEE = { id: true, name: true, image: true, isActive: true, sharePercentage: true } as const;

/**
 * Every employee's figures for the range. Runs only after `employeeReportScope` returned
 * "all"; deductions are queried only when `sections.expenses` allows them.
 */
export async function loadEmployeePerformanceList(
  range: Pick<RevenueReportRange, "from" | "to">,
  sections: EmployeeReportSections,
  locale?: string,
  timeZone: string = SALON_TIME_ZONE,
) {
  const [settings, invoices, expenses] = await Promise.all([
    getSalonSettings(),
    db.invoice.groupBy({
      by: ["employeeId", "status"],
      where: { status: { in: STATUSES }, createdAt: salonDayRange(range.from, range.to, timeZone) },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    sections.expenses
      ? db.employeeExpense.groupBy({
          by: ["employeeId"],
          where: { date: { gte: dateValue(range.from), lte: dateValue(range.to) } },
          _sum: { amount: true },
          _count: { _all: true },
        })
      : [],
  ]);

  const ids = [...new Set([...invoices.map((row) => row.employeeId), ...expenses.map((row) => row.employeeId)])];
  const employees =
    ids.length === 0 ? [] : await db.user.findMany({ where: { id: { in: ids } }, select: PERFORMANCE_EMPLOYEE });

  const rows = employeePerformanceRows(
    invoices.map((row): GroupedRevenue => ({
      id: row.employeeId,
      status: row.status,
      amount: row._sum.amount,
      count: row._count._all,
    })),
    expenses.map((row): GroupedExpense => ({ id: row.employeeId, amount: row._sum.amount, count: row._count._all })),
    new Map(employees.map((employee) => [employee.id, employee])),
    settings.employeeSharePercentage,
    locale,
  );

  const zero = new Prisma.Decimal(0);
  const totals = rows.reduce(
    (sum, row) => ({
      count: sum.count + row.paidCount + row.unpaidCount,
      paid: sum.paid.plus(row.paid),
      unpaid: sum.unpaid.plus(row.unpaid),
      earnings: sum.earnings.plus(row.earnings),
      expenses: sum.expenses.plus(row.expenses),
      payout: sum.payout.plus(row.payout),
    }),
    { count: 0, paid: zero, unpaid: zero, earnings: zero, expenses: zero, payout: zero },
  );

  return { currency: settings.currency, rows, totals };
}

export type EmployeePerformanceListData = Awaited<ReturnType<typeof loadEmployeePerformanceList>>;

/**
 * One employee's figures, trend, and services for the range, or null when the user does not
 * exist. Every query is filtered by `employeeId`, which the page takes from the session in
 * scope "own"; deductions are queried only when `sections.expenses` allows them.
 */
export async function loadEmployeePerformance(
  employeeId: string,
  range: Pick<RevenueReportRange, "from" | "to" | "group">,
  sections: EmployeeReportSections,
  timeZone: string = SALON_TIME_ZONE,
) {
  const where = {
    employeeId,
    status: { in: STATUSES },
    createdAt: salonDayRange(range.from, range.to, timeZone),
  };

  const [employee, settings, invoices, byService, expenses] = await Promise.all([
    db.user.findUnique({ where: { id: employeeId }, select: { ...PERFORMANCE_EMPLOYEE, role: true } }),
    getSalonSettings(),
    db.invoice.findMany({ where, select: { createdAt: true, amount: true, status: true } }),
    db.invoice.groupBy({ by: ["serviceId", "status"], where, _sum: { amount: true }, _count: { _all: true } }),
    sections.expenses
      ? db.employeeExpense.aggregate({
          where: { employeeId, date: { gte: dateValue(range.from), lte: dateValue(range.to) } },
          _sum: { amount: true },
          _count: { _all: true },
        })
      : null,
  ]);
  if (!employee) return null;

  const services =
    byService.length === 0
      ? []
      : await db.service.findMany({
          where: { id: { in: [...new Set(byService.map((row) => row.serviceId))] } },
          select: { id: true, nameEn: true, nameAr: true, isActive: true },
        });

  const serviceRows = byService.map((row): GroupedRevenue => ({
    id: row.serviceId,
    status: row.status,
    amount: row._sum.amount,
    count: row._count._all,
  }));
  // The figures come from the per-status totals, which are the per-service rows summed.
  const byStatus = STATUSES.map((status): GroupedRevenue => {
    const rows = serviceRows.filter((row) => row.status === status);
    return {
      id: employeeId,
      status,
      amount: rows.reduce((sum, row) => sum.plus(row.amount ?? 0), new Prisma.Decimal(0)),
      count: rows.reduce((sum, row) => sum + row.count, 0),
    };
  });

  return {
    currency: settings.currency,
    employee,
    figures: performanceFigures(
      byStatus,
      { amount: expenses?._sum.amount ?? null, count: expenses?._count._all ?? 0 },
      employee.sharePercentage,
      settings.employeeSharePercentage,
    ),
    buckets: bucketInvoices(invoices, chartBuckets(range.from, range.to, range.group), range.group, timeZone),
    byService: { rows: serviceRows, details: new Map(services.map((service) => [service.id, service])) },
  };
}

export type EmployeePerformanceData = NonNullable<Awaited<ReturnType<typeof loadEmployeePerformance>>>;

/** The settled months in range. In scope `own` both queries are limited to the viewer. */
export async function loadSettlementReport(
  range: Pick<SettlementReportRange, "from" | "to">,
  scope: SettlementReportScope,
  viewerId: string,
  locale?: string,
) {
  const owner = scope === "own" ? { employeeId: viewerId } : {};
  const [settings, rows, first] = await Promise.all([
    getSalonSettings(),
    db.employeeSettlement.findMany({
      where: {
        ...owner,
        periodStart: { gte: monthPeriod(range.from).periodStart, lte: monthPeriod(range.to).periodStart },
      },
      select: {
        periodStart: true,
        status: true,
        totalRevenue: true,
        sharePercentage: true,
        employeeShare: true,
        totalExpenses: true,
        totalAdjustments: true,
        finalAmount: true,
        employee: { select: { id: true, name: true, image: true, isActive: true } },
      },
    }),
    db.employeeSettlement.aggregate({ where: owner, _min: { periodStart: true } }),
  ]);

  return {
    currency: settings.currency,
    firstMonth: first._min.periodStart ? monthOf(first._min.periodStart) : null,
    ...settlementReportTotals(rows, locale),
  };
}

const CLOSING_EMPLOYEE = { id: true, name: true, image: true, isActive: true } as const;

/** The stored settlement figures both closing views read. */
const SETTLEMENT_FIGURES = {
  status: true,
  totalRevenue: true,
  sharePercentage: true,
  employeeShare: true,
  totalExpenses: true,
  totalAdjustments: true,
  finalAmount: true,
} as const;

const groupedExpenses = (
  rows: readonly { category: string; _sum: { amount: Prisma.Decimal | null }; _count: { _all: number } }[],
): GroupedExpense[] => rows.map((row) => ({ id: row.category, amount: row._sum.amount, count: row._count._all }));

/** The salon details a printable document shows in its header and footer. */
const documentSalon = (settings: Awaited<ReturnType<typeof getSalonSettings>>) => ({
  name: settings.name,
  licenseNumber: settings.licenseNumber,
  logo: settings.logo,
  address: settings.address,
  phone: settings.phone,
  email: settings.email,
  taxId: settings.taxId,
});

/**
 * One completed month's closing statement. Runs only after `canViewClosingStatement`; the
 * number of queries does not depend on the number of employees. `ownerCosts` (Admin only)
 * adds one query and the owner net profit below the shared figures.
 */
export async function loadClosingStatement(month: string, locale: string | undefined, ownerCosts: boolean) {
  const { periodStart, periodEnd } = monthPeriod(month);
  const paid = paidRevenueWhere(month);
  const dates = { gte: periodStart, lte: periodEnd };

  const [settings, revenue, revenueByEmployee, expensesByEmployee, settlements, salonByCategory, first, ownerByCategory] =
    await Promise.all([
      getSalonSettings(),
      db.invoice.aggregate({ where: paid, _sum: { amount: true }, _count: { _all: true } }),
      db.invoice.groupBy({ by: ["employeeId"], where: paid, _sum: { amount: true } }),
      db.employeeExpense.groupBy({ by: ["employeeId"], where: expensesWhere(month) }),
      db.employeeSettlement.findMany({
        where: { periodStart },
        select: { ...SETTLEMENT_FIGURES, employee: { select: CLOSING_EMPLOYEE } },
      }),
      db.salonExpense.groupBy({
        by: ["category"],
        // Owner costs (rent, utilities) are paid by the owner, not from the salon cash, for every viewer.
        where: { date: dates, ...SALON_CASH_EXPENSES },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      db.employeeSettlement.aggregate({ _min: { periodStart: true } }),
      ownerCosts
        ? db.salonExpense.groupBy({
            by: ["category"],
            where: { date: dates, ...OWNER_COST_EXPENSES },
            _sum: { amount: true },
            _count: { _all: true },
          })
        : null,
    ]);

  // The same rule `generateSettlements` uses: paid invoices or employee expenses in the month.
  const settled = new Set(settlements.map((row) => row.employee.id));
  const unsettledIds = [
    ...new Set([...revenueByEmployee, ...expensesByEmployee].map((row) => row.employeeId)),
  ].filter((id) => !settled.has(id));
  const unsettled =
    unsettledIds.length === 0
      ? []
      : await db.user.findMany({ where: { id: { in: unsettledIds } }, select: CLOSING_EMPLOYEE });

  const statement = closingStatement({
    paidRevenue: revenue._sum.amount ?? new Prisma.Decimal(0),
    invoiceCount: revenue._count._all,
    paidByEmployee: new Map(
      revenueByEmployee.map((row) => [row.employeeId, row._sum.amount ?? new Prisma.Decimal(0)]),
    ),
    expectedEmployees: unsettled,
    settlements,
    salonExpensesByCategory: groupedExpenses(salonByCategory),
    locale,
  });

  return {
    currency: settings.currency,
    salon: documentSalon(settings),
    firstMonth: first._min.periodStart ? monthOf(first._min.periodStart) : null,
    ...statement,
    owner: ownerByCategory
      ? ownerNetProfit({ net: statement.net, ownerCostsByCategory: groupedExpenses(ownerByCategory) })
      : null,
  };
}

export type ClosingStatementData = Awaited<ReturnType<typeof loadClosingStatement>>;

/**
 * The owner's yearly Profit & Loss. Runs only for an ADMIN (`canSeeOwnerCosts`). The number
 * of queries does not depend on months or employees; paid invoices are read as rows and put
 * into salon months here, as the dashboard chart does.
 */
export async function loadProfitAndLoss(year: number, currentMonth: string) {
  const lastMonth = String(year) === currentMonth.slice(0, 4) ? currentMonth : `${year}-12`;
  const { periodStart } = monthPeriod(`${year}-01`);
  const { periodStart: lastPeriod, periodEnd } = monthPeriod(lastMonth);
  const dates = { gte: periodStart, lte: periodEnd };

  const [settings, invoices, employeeExpenses, settlements, byCategory, first] =
    await Promise.all([
      getSalonSettings(),
      db.invoice.findMany({
        where: { status: "PAID", createdAt: salonDayRange(`${year}-01-01`, periodEnd.toISOString().slice(0, 10)) },
        select: { employeeId: true, createdAt: true, amount: true },
      }),
      db.employeeExpense.findMany({ where: { date: dates }, select: { employeeId: true, date: true } }),
      db.employeeSettlement.findMany({
        where: { periodStart: { gte: periodStart, lte: lastPeriod } },
        select: { ...SETTLEMENT_FIGURES, employeeId: true, periodStart: true },
      }),
      // Every category, owner costs included: the page is Admin only.
      db.salonExpense.groupBy({
        by: ["category"],
        where: { date: dates },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      db.invoice.aggregate({ where: { status: "PAID" }, _min: { createdAt: true } }),
    ]);

  return {
    currency: settings.currency,
    salon: documentSalon(settings),
    firstYear: first._min.createdAt ? Number(salonMonth(first._min.createdAt).slice(0, 4)) : null,
    ...profitAndLoss({
      year,
      currentMonth,
      paidInvoices: invoices.map((row) => ({
        employeeId: row.employeeId,
        month: salonMonth(row.createdAt),
        amount: row.amount,
      })),
      employeeExpenses: employeeExpenses.map((row) => ({ employeeId: row.employeeId, month: monthOf(row.date) })),
      settlements: settlements.map(({ periodStart: start, ...row }) => ({ ...row, month: monthOf(start) })),
      expensesByCategory: groupedExpenses(byCategory),
    }),
  };
}

export type ProfitAndLossData = Awaited<ReturnType<typeof loadProfitAndLoss>>;
