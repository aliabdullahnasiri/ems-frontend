import { OperationRoute } from '../components/operations/OperationRoute';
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

function operation(path: string, section: string, label: string, labelKey: AuthKey, grants: string[], permissions?:string[]): RouteItem {
  return { path, label, labelKey, anyPermission:grants, permissions, icon:ReceiptLongOutlined, element:<OperationRoute section={section} title={labelKey}/> };
}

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
    operation('/payments','payments','Customer payments','paymentsNav',['payment:create','payment:read']),
    operation('/hawalas','hawalas','Hawalas','hawalasNav',['hawala:read','hawala:create']),
    operation('/agent-settlements','agent-settlements','Agent settlements','settlementsNav',['contact:read','agent_settlement:create']),
    {label:'Daily operations',labelKey:'dailyNav',icon:PointOfSaleOutlined,children:[
      operation('/expenses','expenses','Expenses','expensesNav',['report:read','expense:create','settings:update']),
      operation('/cash-transfers','cash-transfers','Cash transfers','transfersNav',['report:read','cash_transfer:create']),
      operation('/day-closings','day-closings','Business-day closing','closingsNav',['report:read','day_closing:create','day_closing:approve'])
    ]},
    {label:'Financial reports',labelKey:'reportsNav',icon:ShowChartOutlined,children:[
      ...(['daily','cash','outstanding','profit','hawala','audit'] as const).map(kind=>operation('/reports/'+kind,kind,kind+' report', `${kind}Report`,['report:read'],kind==='audit'?['audit:read']:undefined))
    ]},
    { label: "Financial setup", labelKey: "financeSetup", icon: AccountBalanceWalletOutlined, children: financePages.map(page => ({
      ...page,
      element: <FinanceRoute section={page.section}/>,
    })) },
  ],
}];

export default routes;
