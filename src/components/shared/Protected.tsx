import { Alert } from "@mui/material";
import type { ReactNode } from "react";
import { canAccessRoute, type RouteItem } from "@/constants/routes";
import { useSession } from "@/context/Session";
import { useLocale } from "@/i18n/locale";

export function Protected({ route, children }: { route: RouteItem; children: ReactNode }) {
 const { context } = useSession();
 const { t } = useLocale();
 return canAccessRoute(route, context?.permissions) ? children : <Alert severity="warning">{t("denied")}</Alert>;
}
