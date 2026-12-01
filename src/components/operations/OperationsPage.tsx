import { lazy, Suspense, useState } from "react";
import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import { sessionVersion } from "../../api/client";
import type { OrganizationData } from "../../api/generated";
import { workingShop } from "../../context/shopSelection";
import { useSession } from "../../context/Session";
import { ValidatedForm } from "../shared/ValidatedForm";
import { WorkspaceField } from "../shared/WorkspaceForms";
import type { FinanceShop } from "../shared/ShopSettings";
import { useResource } from "../shared/useResource";
import { normalizeDigits } from "../shared/financeValues";
import { Settlements } from "./Settlements";
import { Hawalas } from "./Hawalas";
import { Closings, Daily } from "./Daily";
import { Reports } from "./Reports";
import { value, useDirectories, type Scope } from "./operationData";
import { useAuthText, type AuthKey } from "../auth/text";

import { RequestState } from "../shared/Contracts";

const DashboardCharts = lazy(() => import("./DashboardCharts"));

export default function OperationsPage({
  section,
  title,
}: {
  section: string;
  title: AuthKey;
}) {
  const { context } = useSession(),
    t = useAuthText();
  const can = (p: string) => !!context?.permissions.includes(p);
  const [manual, setManual] = useState(0),
    [revision, setRevision] = useState(0);
  const list = can("settings:read"),
    version = sessionVersion();
  const shops = useResource<FinanceShop[]>(list ? "/shops" : "", version, true);
  const chosen = workingShop(
    shops?.data ?? [],
    context?.user_id,
    context?.organization_id,
  );
  const shop = list
    ? chosen
    : manual
      ? { id: manual, uuid: "", name: "#" + manual }
      : undefined;
  const needsOwner = context?.permissions.some(
    (p) =>
      p.endsWith(":reverse") ||
      p === "hawala:cancel" ||
      p === "day_closing:approve",
  );
  const org = useResource<OrganizationData>(
    section !== "dashboard" && needsOwner ? "/auth/organization" : "",
    version,
  );
  return (
    <Stack spacing={2.5}>
      {section !== "dashboard" && (
        <Typography component="h1" variant="h4">
          {t(title)}
        </Typography>
      )}
      {!list && (
        <ValidatedForm
          onSubmit={(e) =>
            setManual(
              Number(
                normalizeDigits(value(new FormData(e.currentTarget), "shop")),
              ),
            )
          }
        >
          <Stack direction="row" spacing={1}>
            <WorkspaceField
              name="shop"
              label={t("shopNumber")}
              required
              htmlInput={{ inputMode: "numeric", "data-positive-id": true }}
            />
            <Button type="submit">{t("openShop")}</Button>
          </Stack>
        </ValidatedForm>
      )}
      {shops?.error && <Alert severity="error">{shops.error}</Alert>}
      {list && shops?.data && !shop && (
        <Button component={Link} to="/organizations?section=shops">
          {t("chooseWorkingShop")}
        </Button>
      )}
      {shop && section === "dashboard" && (
        <Suspense fallback={<RequestState loading />}>
          <DashboardCharts key={shop.id} shop={shop} version={version} />
        </Suspense>
      )}
      {shop && section !== "dashboard" && (
        <Paper sx={{ p: { xs: 2, md: 3 }, minWidth: 0, borderRadius: "24px" }}>
          <Content
            key={[version, shop.id, section].join("/")}
            section={section}
            s={{
              shop: shop.id,
              uuid: shop.uuid,
              name: shop.name,
              revision,
              refresh: () => setRevision((n) => n + 1),
              can,
              owner: !!org?.data && org.data.owner_id === context?.user_id,
            }}
          />
        </Paper>
      )}
    </Stack>
  );
}
function Content({ s, section }: { s: Scope; section: string }) {
  const dirs = useDirectories(s);
  return (
    <>
      {dirs.error && <Alert severity="error">{dirs.error}</Alert>}
      {section === "payments" || section === "agent-settlements" ? (
        <Settlements
          s={s}
          dirs={dirs}
          agent={section === "agent-settlements"}
        />
      ) : section === "hawalas" ? (
        <Hawalas s={s} dirs={dirs} />
      ) : section === "day-closings" ? (
        <Closings s={s} dirs={dirs} />
      ) : ["expenses", "cash-transfers"].includes(section) ? (
        <Daily s={s} dirs={dirs} section={section} />
      ) : (
        <Reports s={s} dirs={dirs} kind={section} />
      )}
    </>
  );
}
