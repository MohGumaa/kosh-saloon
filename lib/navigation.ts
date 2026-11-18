import {
  FileText,
  LayoutDashboard,
  Scissors,
  ScrollText,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";

export interface NavItem {
  /** Translation key under the `nav` namespace. */
  key: string;
  icon?: LucideIcon;
  /** Omitted until the feature that builds the route enables the item. */
  href?: string;
  /** The item is hidden unless the user holds one of these; none means everyone sees it. */
  permissions?: PermissionKey[];
  /** Shown to an ADMIN only, whatever permissions another user holds. */
  adminOnly?: boolean;
}

export interface NavGroup {
  /** Translation key under `nav.groups`, or none for the ungrouped top items. */
  key?: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  { items: [{ key: "dashboard", icon: LayoutDashboard, href: "/dashboard" }] },
  {
    key: "transactions",
    items: [
      { key: "invoices", icon: FileText, href: "/transactions", permissions: ["invoices.view"] },
      { key: "salonExpenses", icon: Wallet, href: "/expenses", permissions: ["expenses.view"] },
    ],
  },
  {
    key: "manage",
    items: [
      { key: "employees", icon: Users, href: "/employees", permissions: ["employees.view"] },
      { key: "services", icon: Scissors, href: "/services", permissions: ["services.view"] },
    ],
  },
  {
    key: "reports",
    items: [
      { key: "revenue", href: "/reports/revenue", permissions: ["reports.view"] },
      { key: "expenses", href: "/reports/expenses", permissions: ["reports.view"] },
      {
        key: "employeePerformance",
        href: "/reports/employees",
        permissions: ["reports.view_all_employees", "reports.view_own_performance"],
      },
      { key: "employeeEarnings", permissions: ["reports.view"] },
      { key: "settlements", href: "/reports/settlements", permissions: ["settlements.view"] },
      // The page also requires reports.view and settlements.view, and never shows to Staff.
      { key: "closingStatement", href: "/reports/closing", permissions: ["expenses.view"] },
      // Owner figures: the role alone decides, as for every owner cost.
      { key: "profitLoss", href: "/reports/profit-loss", adminOnly: true },
    ],
  },
  {
    key: "system",
    items: [
      { key: "settings", icon: Settings, href: "/settings", permissions: ["settings.view"] },
      { key: "auditLog", icon: ScrollText, href: "/audit-log", adminOnly: true },
    ],
  },
];

/** Keys of the items a user with this role and these permissions may see. Computed on the server. */
export function visibleNavKeys(permissions: ReadonlySet<PermissionKey>, role: SessionUser["role"]): string[] {
  return NAVIGATION.flatMap((group) => group.items)
    .filter((item) => !item.adminOnly || role === "ADMIN")
    .filter((item) => !item.permissions || item.permissions.some((key) => permissions.has(key)))
    .map((item) => item.key);
}

/** The navigation limited to those keys; a group with no visible items is dropped with its heading. */
export function visibleNavGroups(navKeys: readonly string[]): NavGroup[] {
  return NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter((item) => navKeys.includes(item.key)),
  })).filter((group) => group.items.length > 0);
}
