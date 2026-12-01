import { useId, useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { FinancialReportData } from "../../api/generated";
import { useLocale } from "../../i18n/locale";
import { RequestState } from "../shared/Contracts";
import { useResource } from "../shared/useResource";
import { useOperationText } from "./operationText";

function ChartCard({
  title,
  detail,
  control,
  children,
}: {
  title: string;
  detail?: string;
  control?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Paper
      component="figure"
      aria-labelledby={id}
      sx={{ m: 0, minWidth: 0, p: { xs: 2, sm: 3 } }}
    >
      <Stack
        direction="row"
        sx={{
          alignItems: "start",
          justifyContent: "space-between",
          gap: 1,
          mb: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography id={id} component="figcaption" variant="h6">
            {title}
          </Typography>
          {detail && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ overflowWrap: "anywhere" }}
            >
              {detail}
            </Typography>
          )}
        </Box>
        {control}
      </Stack>
      {children}
    </Paper>
  );
}

function ExchangeVolume({
  totals,
  shop,
}: {
  totals: FinancialReportData["totals"];
  shop: string;
}) {
  const text = useOperationText();
  const { locale, direction } = useLocale();
  const { palette } = useTheme();
  const [selected, setSelected] = useState("");
  const amounts = new Map<string, { received?: string; paid?: string }>();
  for (const [key, amount] of Object.entries(totals)) {
    const match = /^exchange_(received|paid):([^:]+)$/.exec(key);
    if (
      !match ||
      typeof amount !== "string" ||
      !Number.isFinite(Number(amount))
    )
      continue;
    const [, side, currency] = match;
    const pair = amounts.get(currency) ?? {};
    if (side === "received") pair.received = amount;
    else pair.paid = amount;
    amounts.set(currency, pair);
  }
  const currencies = [...amounts.keys()].sort();
  const currency = amounts.has(selected)
    ? selected
    : amounts.has("AFN")
      ? "AFN"
      : currencies[0];
  const pair = amounts.get(currency);
  const bars = [
    {
      name: text("Received"),
      amount: pair?.received ?? "0",
      fill: palette.primary.main,
    },
    {
      name: text("Paid"),
      amount: pair?.paid ?? "0",
      fill: palette.success.main,
    },
  ].map((row) => ({ ...row, value: Number(row.amount) }));
  const ticks = new Intl.NumberFormat(locale, { notation: "compact" });
  return (
    <ChartCard
      title={text("Exchange volume")}
      detail={shop}
      control={
        currencies.length > 1 ? (
          <Select
            size="small"
            value={currency}
            onChange={(e) => setSelected(e.target.value)}
            inputProps={{ "aria-label": text("Chart currency") }}
          >
            {currencies.map((code) => (
              <MenuItem key={code} value={code}>
                {code}
              </MenuItem>
            ))}
          </Select>
        ) : (
          currency && <Typography variant="body2">{currency}</Typography>
        )
      }
    >
      {pair ? (
        <>
          <Box dir="ltr" aria-hidden="true" sx={{ height: 150 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={bars}
                accessibilityLayer={false}
                margin={{ top: 6, right: 10, left: 6, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={palette.divider}
                  strokeDasharray="3 4"
                />
                <YAxis
                  orientation={direction === "rtl" ? "right" : "left"}
                  width={46}
                  tickCount={4}
                  tick={{ fill: palette.text.secondary, fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(n) => ticks.format(n)}
                />
                <XAxis
                  dataKey="name"
                  reversed={direction === "rtl"}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: palette.text.secondary, fontSize: 13 }}
                />
                <Bar
                  dataKey="value"
                  maxBarSize={64}
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
          <Stack
            direction="row"
            component="ul"
            sx={{
              gap: 2.5,
              flexWrap: "wrap",
              mt: 1,
              mb: 0,
              p: 0,
              listStyle: "none",
            }}
          >
            {bars.map((row) => (
              <Stack
                component="li"
                direction="row"
                key={row.name}
                sx={{ alignItems: "center", gap: 0.75 }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 8,
                    height: 8,
                    bgcolor: row.fill,
                    borderRadius: "50%",
                  }}
                />
                <Typography variant="body2" color="text.secondary">
                  {row.name}
                </Typography>
                <Typography variant="body2" component="bdi" dir="ltr">
                  {row.amount} {currency}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </>
      ) : (
        <Box
          sx={{
            height: 150,
            position: "relative",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Stack
            aria-hidden="true"
            sx={{
              position: "absolute",
              inset: 0,
              justifyContent: "space-between",
              py: 1,
            }}
          >
            {[0, 1, 2, 3].map((line) => (
              <Box
                key={line}
                sx={{
                  borderTop: 1,
                  borderColor: "divider",
                  borderTopStyle: "dashed",
                }}
              />
            ))}
          </Stack>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ position: "relative", bgcolor: "background.paper", px: 1.5 }}
          >
            {text("No exchanges in this period.")}
          </Typography>
        </Box>
      )}
    </ChartCard>
  );
}

function HawalaStatus({
  rows,
}: {
  rows: NonNullable<FinancialReportData["hawalas"]>;
}) {
  const text = useOperationText();
  const { palette } = useTheme();
  const { locale } = useLocale();
  const numbers = new Intl.NumberFormat(locale);
  const states: Record<string, [string, string]> = {
    draft: ["Draft", palette.primary.main],
    confirmed: ["Pending payout", palette.warning.main],
    paid: ["Paid", palette.success.main],
    cancelled: ["Cancelled", palette.error.main],
  };
  const counts = new Map<string, number>();
  for (const { status } of rows)
    counts.set(status, (counts.get(status) ?? 0) + 1);
  const slices = [...counts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([status, value]) => {
      const [name, fill] = states[status] ?? [status, palette.text.secondary];
      return { name: text(name), fill, value };
    });
  return (
    <ChartCard title={text("Hawala status")}>
      <Stack sx={{ alignItems: "center", gap: 2 }}>
        <Box
          aria-hidden="true"
          sx={{
            width: 140,
            height: 140,
            display: "grid",
            placeItems: "center",
          }}
        >
          {rows.length ? (
            <Box sx={{ gridArea: "1 / 1" }}>
              <PieChart width={140} height={140} accessibilityLayer={false}>
                <Pie
                  data={slices}
                  dataKey="value"
                  innerRadius={49}
                  outerRadius={66}
                  startAngle={90}
                  endAngle={-270}
                  stroke={palette.background.paper}
                  isAnimationActive={false}
                />
              </PieChart>
            </Box>
          ) : (
            <Box
              sx={{
                gridArea: "1 / 1",
                width: 132,
                height: 132,
                boxSizing: "border-box",
                borderRadius: "50%",
                border: "17px solid",
                borderColor: "divider",
              }}
            />
          )}
          <Typography
            variant="h4"
            sx={{ gridArea: "1 / 1", pointerEvents: "none" }}
          >
            {numbers.format(rows.length)}
          </Typography>
        </Box>
        {rows.length ? (
          <Stack
            component="ul"
            direction="row"
            sx={{
              m: 0,
              p: 0,
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 1.5,
              listStyle: "none",
            }}
          >
            {slices.map((slice) => (
              <Stack
                component="li"
                direction="row"
                key={slice.name}
                sx={{ gap: 0.75, alignItems: "center" }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 8,
                    height: 8,
                    bgcolor: slice.fill,
                    borderRadius: "50%",
                  }}
                />
                <Typography variant="body2" color="text.secondary">
                  {slice.name}
                </Typography>
                <Typography variant="body2">
                  {numbers.format(slice.value)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {text("No hawalas at this cutoff.")}
          </Typography>
        )}
      </Stack>
    </ChartCard>
  );
}

export default function DashboardCharts({
  shop,
  version,
}: {
  shop: { id: number; name: string };
  version: number;
}) {
  const result = useResource<FinancialReportData>(
    "/dashboard?shop_id=" + shop.id,
    version,
  );
  if (result?.error) return <Alert severity="error">{result.error}</Alert>;
  if (!result?.data) return <RequestState loading />;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: "minmax(0, 2fr) minmax(0, 1fr)",
        },
        gap: 3,
      }}
    >
      <ExchangeVolume
        totals={result.data.totals}
        shop={result.data.shop_name || shop.name}
      />
      <HawalaStatus rows={result.data.hawalas ?? []} />
    </Box>
  );
}
