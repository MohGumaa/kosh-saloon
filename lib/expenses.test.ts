import { describe, expect, it } from "vitest";
import {
  EXPENSE_CATEGORIES,
  OWNER_COST_CATEGORIES,
  SALON_CASH_EXPENSES,
  canSeeOwnerCosts,
  expenseCategoriesFor,
  isOwnerCost,
  activeExpensePeriod,
  dateValue,
  expensePeriodRange,
  dayOf,
  expenseListHref,
  expenseSchema,
  expenseWhere,
  parseExpenseFilters,
  salonToday,
} from "@/lib/expenses";

const TODAY = "2026-10-05";
const schema = expenseSchema(TODAY);
const valid = { title: "October rent", description: "", category: "RENT", amount: "4500", date: "2026-10-01" };

const fieldsWithIssues = (input: Record<string, string>) => {
  const result = schema.safeParse(input);
  return result.success ? [] : [...new Set(result.error.issues.map((issue) => issue.path[0]))];
};

describe("expenseSchema", () => {
  it("accepts a valid expense and normalizes it", () => {
    expect(schema.parse({ ...valid, title: "  October rent  ", amount: "٤٥٠٠٫٥٠" })).toEqual({
      title: "October rent",
      description: null,
      category: "RENT",
      amount: "4500.5",
      date: "2026-10-01",
    });
  });

  it("rejects an empty, overlong, or multi-line title", () => {
    expect(fieldsWithIssues({ ...valid, title: "   " })).toEqual(["title"]);
    expect(fieldsWithIssues({ ...valid, title: "a".repeat(101) })).toEqual(["title"]);
    expect(fieldsWithIssues({ ...valid, title: "rent\nOctober" })).toEqual(["title"]);
    expect(schema.parse({ ...valid, title: "a".repeat(100) }).title).toHaveLength(100);
  });

  it("keeps line breaks in the description and caps it at 500 characters", () => {
    expect(schema.parse({ ...valid, description: " Paid in cash\r\nReceipt in drawer " }).description).toBe(
      "Paid in cash\nReceipt in drawer",
    );
    expect(schema.parse({ ...valid, description: "a".repeat(500) }).description).toHaveLength(500);
    expect(fieldsWithIssues({ ...valid, description: "a".repeat(501) })).toEqual(["description"]);
    expect(fieldsWithIssues({ ...valid, description: "tab\there" })).toEqual(["description"]);
  });

  it.each(EXPENSE_CATEGORIES)("accepts the %s category", (category) => {
    expect(schema.safeParse({ ...valid, category }).success).toBe(true);
  });

  it("rejects an empty or unknown category", () => {
    expect(fieldsWithIssues({ ...valid, category: "" })).toEqual(["category"]);
    expect(fieldsWithIssues({ ...valid, category: "UTILITIES" })).toEqual(["category"]);
  });

  it("rejects a zero, negative, or too precise amount", () => {
    for (const amount of ["0", "-5", "10.555", "", "abc", "123456789"]) {
      expect(fieldsWithIssues({ ...valid, amount }), amount).toEqual(["amount"]);
    }
  });

  it("accepts any real day up to today and rejects the rest", () => {
    expect(schema.safeParse({ ...valid, date: TODAY }).success).toBe(true);
    expect(schema.safeParse({ ...valid, date: "2020-02-29" }).success).toBe(true);
    for (const date of ["2026-10-06", "2026-02-30", "2026-10-5", "05/10/2026", ""]) {
      expect(fieldsWithIssues({ ...valid, date }), date).toEqual(["date"]);
    }
  });
});

describe("salonToday", () => {
  it("gives the calendar day in the salon time zone", () => {
    expect(salonToday(new Date("2026-10-04T20:30:00Z"))).toBe("2026-10-05");
    expect(salonToday(new Date("2026-10-04T19:30:00Z"))).toBe("2026-10-04");
  });

  it("takes the time zone as a parameter", () => {
    expect(salonToday(new Date("2026-10-04T20:30:00Z"), "UTC")).toBe("2026-10-04");
  });
});

describe("dateValue and dayOf", () => {
  it("round-trips a calendar day through a UTC midnight Date", () => {
    expect(dateValue("2026-10-01").toISOString()).toBe("2026-10-01T00:00:00.000Z");
    expect(dayOf(dateValue("2026-10-01"))).toBe("2026-10-01");
  });
});

describe("parseExpenseFilters", () => {
  it("keeps every valid filter", () => {
    expect(parseExpenseFilters({ q: " rent ", category: "RENT", from: "2026-09-01", to: "2026-09-30" })).toEqual({
      q: "rent",
      category: "RENT",
      from: "2026-09-01",
      to: "2026-09-30",
    });
  });

  it("drops invalid values without erroring", () => {
    expect(
      parseExpenseFilters({ q: "  ", category: "UTILITIES", from: "2026-02-30", to: "yesterday", page: "2" }),
    ).toEqual({});
    expect(parseExpenseFilters({ q: "a".repeat(101) })).toEqual({});
  });

  it("drops both dates of a backwards range", () => {
    expect(parseExpenseFilters({ from: "2026-10-02", to: "2026-10-01" })).toEqual({});
  });

  it("keeps either date alone and uses the first of repeated values", () => {
    expect(parseExpenseFilters({ from: "2026-10-01" })).toEqual({ from: "2026-10-01" });
    expect(parseExpenseFilters({ to: ["2026-10-01", "2026-10-09"] })).toEqual({ to: "2026-10-01" });
  });

  it("keeps a non-default period, but not the default, an unknown one, or one beside a date", () => {
    expect(parseExpenseFilters({ period: "year" })).toEqual({ period: "year" });
    expect(parseExpenseFilters({ period: "all", category: "RENT" })).toEqual({ period: "all", category: "RENT" });
    expect(parseExpenseFilters({ period: "month" })).toEqual({});
    expect(parseExpenseFilters({ period: "forever" })).toEqual({});
    expect(parseExpenseFilters({ period: "year", from: "2026-10-01" })).toEqual({ from: "2026-10-01" });
  });
});

describe("expensePeriodRange", () => {
  it.each([
    ["month", "2026-10-07", { from: "2026-10-01", to: "2026-10-07" }],
    ["previousMonth", "2026-10-07", { from: "2026-09-01", to: "2026-09-30" }],
    ["previousMonth", "2026-03-31", { from: "2026-02-01", to: "2026-02-28" }],
    ["previousMonth", "2026-01-15", { from: "2025-12-01", to: "2025-12-31" }],
    ["year", "2026-10-07", { from: "2026-01-01", to: "2026-10-07" }],
    ["all", "2026-10-07", null],
  ] as const)("covers %s when today is %s", (period, today, range) => {
    expect(expensePeriodRange(period, today)).toEqual(range);
  });

  it("shows no period while a date is set", () => {
    expect(activeExpensePeriod({})).toBe("month");
    expect(activeExpensePeriod({ period: "year" })).toBe("year");
    expect(activeExpensePeriod({ to: "2026-10-01" })).toBeNull();
  });
});

describe("expenseWhere", () => {
  it("lists this month with no filters", () => {
    expect(expenseWhere({}, TODAY)).toEqual({
      date: { gte: new Date("2026-10-01T00:00:00.000Z"), lte: new Date(`${TODAY}T00:00:00.000Z`) },
    });
  });

  it("lists everything for all time", () => {
    expect(expenseWhere({ period: "all" }, TODAY)).toEqual({});
  });

  it("bounds the date column inclusively and matches the category and search text", () => {
    expect(expenseWhere({ q: "rent", category: "RENT", from: "2026-09-01", to: "2026-09-30" }, TODAY)).toEqual({
      category: "RENT",
      date: { gte: new Date("2026-09-01T00:00:00.000Z"), lte: new Date("2026-09-30T00:00:00.000Z") },
      OR: [
        { title: { contains: "rent", mode: "insensitive" } },
        { description: { contains: "rent", mode: "insensitive" } },
      ],
    });
  });

  it("handles one open end, including the last representable day", () => {
    expect(expenseWhere({ to: "9999-12-31" }, TODAY)).toEqual({ date: { lte: new Date("9999-12-31T00:00:00.000Z") } });
  });
});

describe("expenseListHref", () => {
  it("keeps the filters and leaves out page 1", () => {
    expect(expenseListHref({})).toBe("/expenses");
    expect(expenseListHref({ category: "RENT", q: "a b" }, 1)).toBe("/expenses?q=a+b&category=RENT");
    expect(expenseListHref({ from: "2026-10-01" }, 3)).toBe("/expenses?from=2026-10-01&page=3");
    expect(expenseListHref({ category: "RENT", period: "previousMonth" }, 2)).toBe(
      "/expenses?category=RENT&period=previousMonth&page=2",
    );
  });
});

describe("owner costs", () => {
  const admin = { role: "ADMIN" };
  const supervisor = { role: "SUPERVISOR" };
  const staff = { role: "STAFF" };
  const shared = ["WATER", "SUPPLIES", "EQUIPMENT", "MAINTENANCE", "MARKETING", "OTHER"];

  it("marks rent, electricity and internet as owner costs", () => {
    expect([...OWNER_COST_CATEGORIES]).toEqual(["RENT", "ELECTRICITY", "INTERNET"]);
    expect(EXPENSE_CATEGORIES.filter(isOwnerCost)).toEqual(["RENT", "ELECTRICITY", "INTERNET"]);
    expect(isOwnerCost("SUPPLIES")).toBe(false);
    expect(isOwnerCost("WATER")).toBe(false);
  });

  it("lets only an ADMIN see them", () => {
    expect(canSeeOwnerCosts(admin)).toBe(true);
    expect(canSeeOwnerCosts(supervisor)).toBe(false);
    expect(canSeeOwnerCosts(staff)).toBe(false);
  });

  it("offers every category to an ADMIN and only the shared ones to anyone else", () => {
    expect(expenseCategoriesFor(admin)).toEqual(EXPENSE_CATEGORIES);
    expect(expenseCategoriesFor(supervisor)).toEqual(shared);
    expect(expenseCategoriesFor(staff)).toEqual(shared);
  });

  it("drops an owner category filter for a viewer who can't see it", () => {
    expect(parseExpenseFilters({ category: "RENT" }, expenseCategoriesFor(supervisor))).toEqual({});
    expect(parseExpenseFilters({ category: "SUPPLIES" }, expenseCategoriesFor(supervisor))).toEqual({
      category: "SUPPLIES",
    });
    expect(parseExpenseFilters({ category: "RENT" }, expenseCategoriesFor(admin))).toEqual({ category: "RENT" });
    expect(parseExpenseFilters({ category: "RENT" })).toEqual({ category: "RENT" });
  });

  it("leaves owner costs out of the list query unless allowed", () => {
    const filters = { q: "bill", category: "SUPPLIES" as const, from: "2026-10-01" };
    const all = expenseWhere(filters, TODAY);
    expect(all.AND).toBeUndefined();
    expect(expenseWhere(filters, TODAY, { ownerCosts: true })).toEqual(all);
    expect(expenseWhere(filters, TODAY, { ownerCosts: false })).toEqual({ ...all, AND: [SALON_CASH_EXPENSES] });
    expect(SALON_CASH_EXPENSES).toEqual({ category: { notIn: ["RENT", "ELECTRICITY", "INTERNET"] } });
  });

  it("still leaves owner costs out when a filter names one", () => {
    expect(expenseWhere({ category: "RENT" }, TODAY, { ownerCosts: false })).toMatchObject({
      category: "RENT",
      AND: [SALON_CASH_EXPENSES],
    });
  });
});
