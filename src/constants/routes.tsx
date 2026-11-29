import { ExchangeRoute } from '../components/exchange/ExchangeRoute';
import { ContactsRoute } from "../components/contacts/ContactsRoute";
import { ShowChartOutlined, BadgeOutlined, PeopleOutlined, AccountBalanceWalletOutlined, CurrencyExchangeOutlined, DashboardRounded, PointOfSaleOutlined, ReceiptLongOutlined } from "@mui/icons-material";

import type { AuthKey } from "../components/auth/text";
import { FinanceRoute } from "../components/shared/FinanceRoute";
import { ShellHome } from "../components/shared/ShellHome";

export interface RouteItem {
  label: string;
  path?: string;
  icon: React.ElementType;
  permissions?: readonly string[];
  anyPermission?: readonly string[];
  labelKey?: AuthKey;
  children?: RouteItem[];
  element?: React.ReactNode;
}

export interface RouteGroup {
  title?: string;
  layout: "dashboard" | "auth";
  pages: RouteItem[];
}

export function canAccessRoute(route: RouteItem, grants: readonly string[] = []) {
  return (route.permissions?.every(permission => grants.includes(permission)) ?? true) &&
    (route.anyPermission?.some(permission => grants.includes(permission)) ?? true);
}

const financePages = [
  { section: "currencies", path: "/financial-setup/currencies", label: "Currencies", labelKey: "financeCurrencies", icon: CurrencyExchangeOutlined, permissions: ["settings:read"] },
  { section: "cashboxes", path: "/financial-setup/cashboxes", label: "Cashboxes", labelKey: "financeCashboxes", icon: PointOfSaleOutlined, permissions: ["settings:read"], anyPermission: ["cashbox:read", "cashbox:manage"] },
  { section: "ledger", path: "/financial-setup/ledger", label: "Ledger history", labelKey: "financeHistory", icon: ReceiptLongOutlined, permissions: ["settings:read", "report:read"] },
] as const;

export const routes: RouteGroup[] = [{
  layout: "dashboard",
  pages: [
    { label: "Dashboard", path: "/dashboard", icon: DashboardRounded, element: <ShellHome /> },
    { label: "Exchange counter", labelKey: "exchangeCounter", icon: CurrencyExchangeOutlined, children: [
      { label: "Rate history", labelKey: "rateHistory", path: "/exchanges/rates", icon: ShowChartOutlined,
        anyPermission: ["exchange:read", "settings:update"], element: <ExchangeRoute section="rateHistory"/> },
      { label: "Exchange history", labelKey: "tradeHistory", path: "/exchanges/history", icon: ReceiptLongOutlined,
        anyPermission: ["exchange:read", "exchange:create"], element: <ExchangeRoute section="tradeHistory"/> },
    ] },
    { label: "Customers", labelKey: "customersLabel", path: "/customers", icon: PeopleOutlined, permissions: ["contact:read"],
      element: <ContactsRoute role="customer"/> },
    { label: "Agents", labelKey: "agentsLabel", path: "/agents", icon: BadgeOutlined, permissions: ["contact:read"],
      element: <ContactsRoute role="agent"/> },
    { label: "Financial setup", labelKey: "financeSetup", icon: AccountBalanceWalletOutlined, children: financePages.map(page => ({
      ...page,
      element: <FinanceRoute section={page.section}/>,
    })) },
  ],
}];

export default routes;
