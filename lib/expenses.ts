/**
 * Salon expense input schemas, list filters, and the salon's current day. No database
 * import, so client forms and tests can use them. Permissions are checked separately.
 */
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { SINGLE_LINE_TEXT } from "@/lib/auth/validation";
import { SALON_TIME_ZONE, isCalendarDate } from "@/lib/invoices";
import { priceSchema } from "@/lib/services";

import { DESCRIPTION_MAX, EXPENSE_CATEGORIES, TITLE_MAX } from "@/lib/form-constants";

export { DESCRIPTION_MAX, EXPENSE_CATEGORIES, TITLE_MAX };

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_PAGE_SIZE = 50;

export const expenseIdSchema = z.string().min(1).max(100);

export const expenseCategorySchema = z.enum(EXPENSE_CATEGORIES);

/**
 * Costs the owner pays personally, not from the salon cash the supervisor manages. Only an
 * ADMIN can add, edit, delete or see them, and the closing statement leaves them out.
 * WATER is paid from the salon cash, so it is a shared category.
 */
export const OWNER_COST_CATEGORIES = ["RENT", "ELECTRICITY", "INTERNET"] as const satisfies readonly ExpenseCategoryValue[];

export function isOwnerCost(category: string): boolean {
  return (OWNER_COST_CATEGORIES as readonly string[]).includes(category);
}

/** The role alone decides it; no permission key grants it. */
export function canSeeOwnerCosts(user: { role: string }): boolean {
  return user.role === "ADMIN";
}

/** The categories this user can see, pick and filter by, in the usual order. */
export function expenseCategoriesFor(user: { role: string }): readonly ExpenseCategoryValue[] {
  return canSeeOwnerCosts(user) ? EXPENSE_CATEGORIES : EXPENSE_CATEGORIES.filter((category) => !isOwnerCost(category));
}

/** Salon expenses paid from the salon cash: every category except the owner costs. */
export const SALON_CASH_EXPENSES = {
  category: { notIn: [...OWNER_COST_CATEGORIES] },
} satisfies Prisma.SalonExpenseWhereInput;

/** The owner costs alone: rent and utilities paid by the owner. Admin only. */
export const OWNER_COST_EXPENSES = {
  category: { in: [...OWNER_COST_CATEGORIES] },
} satisfies Prisma.SalonExpenseWhereInput;

/** Like `SINGLE_LINE_TEXT`, but line breaks are allowed. */
export const MULTI_LINE_TEXT = /^(?:[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]|[‌‍\n])*$/u;

/** An optional note, shared with employee expenses: empty becomes `null`. */
export const descriptionSchema = z
  .string()
  .transform((value) => value.replace(/\r\n?/g, "\n").trim())
  .pipe(z.string().max(DESCRIPTION_MAX).regex(MULTI_LINE_TEXT))
  .transform((value) => (value === "" ? null : value));

/** The calendar day it is in the time zone at this instant, as `YYYY-MM-DD`. */
export function salonToday(now: Date = new Date(), timeZone: string = SALON_TIME_ZONE): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * The fields a create or edit submits. `today` is the latest allowed date, a salon day
 * (`salonToday()`); `YYYY-MM-DD` strings compare in calendar order.
 */
export function expenseSchema(today: string) {
  return z.object({
    title: z.string().trim().min(1).max(TITLE_MAX).regex(SINGLE_LINE_TEXT),
    description: descriptionSchema,
    category: expenseCategorySchema,
    amount: priceSchema,
    date: z
      .string()
      .trim()
      .refine((value) => isCalendarDate(value) && value <= today),
  });
}

export type ExpenseInput = z.infer<ReturnType<typeof expenseSchema>>;

/** The `@db.Date` value for a calendar day: midnight UTC. */
export function dateValue(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** The calendar day a `@db.Date` value holds, as `YYYY-MM-DD`. */
export function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Quick date ranges for the list. A From or To date replaces the period. */
export const EXPENSE_PERIODS = ["month", "previousMonth", "year", "all"] as const;

export type ExpensePeriod = (typeof EXPENSE_PERIODS)[number];

export const DEFAULT_EXPENSE_PERIOD = "month" satisfies ExpensePeriod;

export interface ExpenseFilters {
  q?: string;
  category?: ExpenseCategoryValue;
  /** Set only when it is not the default and no From or To date is set. */
  period?: ExpensePeriod;
  /** `YYYY-MM-DD`, inclusive. */
  from?: string;
  to?: string;
}

export const FILTER_KEYS = ["q", "category", "period", "from", "to"] as const;

/** The inclusive salon days a period covers, or `null` for no date limit. */
export function expensePeriodRange(period: ExpensePeriod, today: string): { from: string; to: string } | null {
  switch (period) {
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "previousMonth": {
      // Day 0 of this month is the last day of the previous one.
      const lastDay = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 0));
      const to = dayOf(lastDay);
      return { from: `${to.slice(0, 7)}-01`, to };
    }
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case "all":
      return null;
  }
}

/** The period the list shows: none while a From or To date is set. */
export function activeExpensePeriod(filters: Pick<ExpenseFilters, "period" | "from" | "to">): ExpensePeriod | null {
  return filters.from || filters.to ? null : (filters.period ?? DEFAULT_EXPENSE_PERIOD);
}

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const qSchema = z.string().trim().min(1).max(100).regex(SINGLE_LINE_TEXT);

/**
 * The valid filters in a list URL. An invalid value is dropped, never an error; so is a
 * category outside `categories` (the ones the viewer may see).
 */
export function parseExpenseFilters(
  params: SearchParams,
  categories: readonly ExpenseCategoryValue[] = EXPENSE_CATEGORIES,
): ExpenseFilters {
  const filters: ExpenseFilters = {};

  const q = qSchema.safeParse(first(params.q) ?? "");
  if (q.success) filters.q = q.data;

  const category = expenseCategorySchema.safeParse(first(params.category));
  if (category.success && categories.includes(category.data)) filters.category = category.data;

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
 * The list query for these filters. Without a From or To date, the period applies (this month
 * by default); `today` is the salon day. Without `ownerCosts`, owner-cost categories are
 * always left out, even if a category filter names one.
 */
export function expenseWhere(
  filters: ExpenseFilters,
  today: string,
  { ownerCosts = true }: { ownerCosts?: boolean } = {},
): Prisma.SalonExpenseWhereInput {
  const where: Prisma.SalonExpenseWhereInput = {};
  if (filters.category) where.category = filters.category;
  if (!ownerCosts) where.AND = [SALON_CASH_EXPENSES];
  const period = activeExpensePeriod(filters);
  const range = period ? expensePeriodRange(period, today) : { from: filters.from, to: filters.to };
  if (range && (range.from || range.to)) {
    where.date = {
      ...(range.from && { gte: dateValue(range.from) }),
      ...(range.to && { lte: dateValue(range.to) }),
    };
  }
  if (filters.q) {
    const contains = { contains: filters.q, mode: "insensitive" } as const;
    where.OR = [{ title: contains }, { description: contains }];
  }
  return where;
}

/** A list URL with these filters and page; empty values and page 1 are left out. */
export function expenseListHref(filters: ExpenseFilters, page = 1): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/expenses?${query}` : "/expenses";
}
