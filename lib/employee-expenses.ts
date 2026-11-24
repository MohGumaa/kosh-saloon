/**
 * Employee expense (deduction) input schemas and tab filters. No database import, so
 * client forms and tests can use them. Permissions are checked separately.
 */
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import {
  DEFAULT_EXPENSE_PERIOD,
  EXPENSE_PERIODS,
  activeExpensePeriod,
  dateValue,
  descriptionSchema,
  expensePeriodRange,
  type ExpensePeriod,
} from "@/lib/expenses";
import { isCalendarDate } from "@/lib/invoices";
import { priceSchema } from "@/lib/services";

import { EMPLOYEE_EXPENSE_CATEGORIES } from "@/lib/form-constants";

export { EMPLOYEE_EXPENSE_CATEGORIES };

export type EmployeeExpenseCategoryValue = (typeof EMPLOYEE_EXPENSE_CATEGORIES)[number];

export const EMPLOYEE_EXPENSE_PAGE_SIZE = 50;

/** An expense id or an employee (user) id. */
export const employeeExpenseIdSchema = z.string().min(1).max(100);

export const employeeExpenseCategorySchema = z.enum(EMPLOYEE_EXPENSE_CATEGORIES);

/**
 * The fields a create or edit submits. `today` is the latest allowed date, a salon day
 * (`salonToday()`). The amount is always positive: signed corrections are settlement
 * adjustments, not deductions.
 */
export function employeeExpenseSchema(today: string) {
  return z.object({
    category: employeeExpenseCategorySchema,
    amount: priceSchema,
    description: descriptionSchema,
    date: z
      .string()
      .trim()
      .refine((value) => isCalendarDate(value) && value <= today),
  });
}

export type EmployeeExpenseInput = z.infer<ReturnType<typeof employeeExpenseSchema>>;

export interface EmployeeExpenseFilters {
  category?: EmployeeExpenseCategoryValue;
  /** Set only when it is not the default and no From or To date is set. */
  period?: ExpensePeriod;
  /** `YYYY-MM-DD`, inclusive. */
  from?: string;
  to?: string;
}

const FILTER_KEYS = ["category", "period", "from", "to"] as const;

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The valid filters in a tab URL. An invalid value is dropped, never an error. */
export function parseEmployeeExpenseFilters(params: SearchParams): EmployeeExpenseFilters {
  const filters: EmployeeExpenseFilters = {};

  const category = employeeExpenseCategorySchema.safeParse(first(params.category));
  if (category.success) filters.category = category.data;

  const from = first(params.from);
  const to = first(params.to);
  const validFrom = from && isCalendarDate(from) ? from : undefined;
  const validTo = to && isCalendarDate(to) ? to : undefined;
  // A backwards range means neither end can be trusted.
  if (!(validFrom && validTo && validFrom > validTo)) {
    if (validFrom) filters.from = validFrom;
    if (validTo) filters.to = validTo;
  }

  const period = EXPENSE_PERIODS.find((key) => key === first(params.period));
  if (period && period !== DEFAULT_EXPENSE_PERIOD && !filters.from && !filters.to) filters.period = period;

  return filters;
}

/**
 * One employee's deductions matching these filters. Without a From or To date, the period
 * applies (this month by default); `today` is the salon day.
 */
export function employeeExpenseWhere(
  employeeId: string,
  filters: EmployeeExpenseFilters,
  today: string,
): Prisma.EmployeeExpenseWhereInput {
  const where: Prisma.EmployeeExpenseWhereInput = { employeeId };
  if (filters.category) where.category = filters.category;
  const period = activeExpensePeriod(filters);
  const range = period ? expensePeriodRange(period, today) : { from: filters.from, to: filters.to };
  if (range && (range.from || range.to)) {
    where.date = {
      ...(range.from && { gte: dateValue(range.from) }),
      ...(range.to && { lte: dateValue(range.to) }),
    };
  }
  return where;
}

/** The employee's Expenses tab with these filters and page; empty values and page 1 are left out. */
export function employeeExpenseListHref(employeeId: string, filters: EmployeeExpenseFilters, page = 1): string {
  const params = new URLSearchParams({ tab: "expenses" });
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  return `/employees/${employeeId}?${params}`;
}
