import { ShopToolbar } from "./ShopToolbar";
import { useAuthText } from "../auth/text";
import { ModalHeader } from "../shared/WorkspaceForms";
import { TuneRounded, DownloadOutlined } from "@mui/icons-material";
import { Dialog, DialogContent, Tab, Tabs, Box } from "@mui/material";
import { useOperationText } from "./operationText";
import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import type { FinancialReportData, ClosingData } from "../../api/generated";
import { useResource } from "../shared/useResource";
import { ValidatedForm } from "../shared/ValidatedForm";
import { ChoiceToggle } from "../shared/ChoiceToggle";
import { RecordPicker } from "../shared/RecordPicker";
import { WorkspaceField } from "../shared/WorkspaceForms";
import { downloadPrivate } from "../contacts/downloadPrivate";
import { scoped, value, type Scope, type Directories } from "./operationData";
import { Grid, RefInput, Details } from "./controls";

export function Reports({
  s,
  dirs,
  kind,
}: {
  s: Scope;
  dirs: Directories;
  kind: string;
}) {
  const text = useOperationText();
  const [filter, setFilter] = useState(""),
    [time, setTime] = useState("range"),
    [closing, setClosing] = useState(""),
    [error, setError] = useState("");
  const path = scoped(s, "/reports/" + kind);
  const query = path + (filter ? "&" + filter : "");
  const report = useResource<FinancialReportData>(query, s.revision);
  const closings = useResource<ClosingData[]>(
    time === "closing" ? scoped(s, "/day-closings") : "",
    s.revision,
    true,
  );
  const data = report?.data;
  const auth = useAuthText(),
    [open, setOpen] = useState(false),
    [tab, setTab] = useState("totals");
  const applied = new URLSearchParams(filter);
  const [appliedTime, setAppliedTime] = useState("range"),
    [appliedInputs, setAppliedInputs] = useState<Record<string, string>>({});
  const titles = {
    outstanding: "outstandingReport",
    hawala: "hawalaReport",
    cash: "cashReport",
    profit: "profitReport",
    audit: "auditReport",
    daily: "dailyReport",
  } as const;
  const dates = kind !== "outstanding";
  return (
    <Stack spacing={2.5}>
      <ShopToolbar
        shop={data?.shop_name ?? s.name}
        title={auth(titles[kind as keyof typeof titles])}
        count={data?.rows.length}
      >
        <Button
          variant="outlined"
          startIcon={<TuneRounded />}
          onClick={() => {
            setTime(appliedTime);
            setClosing(applied.get("closing_id") ?? "");
            setError("");
            setOpen(true);
          }}
        >
          {auth("advancedTableFilters")}
        </Button>
        {data && (
          <Button
            variant="contained"
            startIcon={<DownloadOutlined />}
            onClick={async () => {
              const params = new URLSearchParams(filter);
              params.set("cutoff", data.cutoff);
              params.set("format", "csv");
              try {
                await downloadPrivate(path + "&" + params, kind + ".csv");
              } catch (e) {
                setError(String(e));
              }
            }}
          >
            {text("Download CSV")}
          </Button>
        )}
      </ShopToolbar>
      {kind === "cash" && (
        <Typography variant="body2" color="text.secondary">
          {text(
            "Choose a start to see cash movement during a period. Leave it empty for balances through the cutoff.",
          )}
        </Typography>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby="report-filter-title"
        fullWidth
        maxWidth="sm"
      >
        <ModalHeader
          id="report-filter-title"
          title={auth("advancedTableFilters")}
          description={auth("filterDialogDescription")}
          onClose={() => setOpen(false)}
        />
        <DialogContent dividers>
          <ValidatedForm
            onSubmit={(e) => {
              const f = new FormData(e.currentTarget),
                p = new URLSearchParams();
              setError("");
              if (time === "day") {
                const day = value(f, "day"),
                  start = day + "T00:00:00+04:30",
                  end = day + "T23:59:59.999999+04:30",
                  now = new Date();
                if (Date.parse(start) > now.getTime()) {
                  setError("Choose a day that has started in Kabul.");
                  return;
                }
                p.set("start", start);
                p.set(
                  "cutoff",
                  Date.parse(end) > now.getTime() ? now.toISOString() : end,
                );
              } else if (time === "closing") p.set("closing_id", closing);
              for (const k of [
                "start",
                "cutoff",
                "currency_id",
                "cashbox_id",
                "cashier_id",
                "contact_id",
              ]) {
                const v = value(f, k);
                if (v)
                  p.set(k, ["start", "cutoff"].includes(k) ? v + "+04:30" : v);
              }
              if (p.has("cutoff") && Date.parse(p.get("cutoff")!) > Date.now())
                p.set("cutoff", new Date().toISOString());
              if (
                p.has("start") &&
                Date.parse(p.get("start")!) >
                  Date.parse(p.get("cutoff") ?? new Date().toISOString())
              ) {
                setError("Start must be on or before the cutoff.");
                return;
              }
              setAppliedTime(time);
              setAppliedInputs(
                Object.fromEntries(
                  [
                    "day",
                    "start",
                    "cutoff",
                    "currency_id",
                    "cashier_id",
                    "contact_id",
                    "cashbox_id",
                  ].map((k) => [k, value(f, k)]),
                ),
              );
              setOpen(false);
              setFilter(p.toString());
              s.refresh();
            }}
          >
            <Stack spacing={2} sx={{ mt: 2 }}>
              <ChoiceToggle
                label={text("Reporting period")}
                name="time"
                value={time}
                onChange={setTime}
                options={[
                  { value: "range", label: text("Through cutoff") },
                  { value: "day", label: text("Kabul day") },
                  { value: "closing", label: text("Saved closing") },
                ]}
              />
              {time === "day" ? (
                <WorkspaceField
                  type="date"
                  name="day"
                  defaultValue={appliedInputs.day ?? ""}
                  required
                  label={text("Kabul day")}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              ) : (
                <>
                  {time === "closing" ? (
                    <RecordPicker
                      name="closing_id"
                      label={text("Saved closing")}
                      options={(closings?.data ?? []).map((c) => ({
                        value: String(c.id),
                        label: "#" + c.id + " · " + c.cutoff,
                      }))}
                      value={closing}
                      onChange={setClosing}
                      required
                    />
                  ) : (
                    <WorkspaceField
                      type="datetime-local"
                      name="cutoff"
                      defaultValue={appliedInputs.cutoff ?? ""}
                      label={text("Cutoff (Kabul)")}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  )}
                  {dates && (
                    <WorkspaceField
                      type="datetime-local"
                      name="start"
                      defaultValue={appliedInputs.start ?? ""}
                      label={text("Start (Kabul)")}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  )}
                </>
              )}
              {["currency_id", "cashbox_id", "cashier_id", "contact_id"].map(
                (k) => (
                  <RefInput
                    key={k}
                    name={k}
                    initial={appliedInputs[k] ?? ""}
                    dirs={dirs}
                    required={false}
                  />
                ),
              )}
              {error && <Alert severity="error">{text(error)}</Alert>}
              <Stack
                direction="row"
                sx={{ gap: 1, justifyContent: "flex-end", flexWrap: "wrap" }}
              >
                <Button
                  onClick={() => {
                    setFilter("");
                    setAppliedInputs({});
                    setAppliedTime("range");
                    setOpen(false);
                    setError("");
                  }}
                >
                  {auth("clearTableFilters")}
                </Button>
                <Button onClick={() => setOpen(false)}>{auth("cancel")}</Button>
                <Button variant="contained" type="submit">
                  {text("Apply filters")}
                </Button>
              </Stack>
            </Stack>
          </ValidatedForm>
        </DialogContent>
      </Dialog>
      {(report?.error || closings?.error || error) && (
        <Alert severity="error">
          {report?.error || closings?.error || text(error)}
        </Alert>
      )}
      {!report && (
        <Typography role="status">{text("Loading report…")}</Typography>
      )}
      {data && (
        <>
          <Typography variant="body2" color="text.secondary">
            {text("Cutoff")} · {data.cutoff}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {data.valuation_basis}
          </Typography>
          {kind === "audit" && (
            <Typography variant="body2" color="text.secondary">
              {text(
                "Audit events follow the period and cashier. Currency, contact, and cashbox filters apply to ledger lines.",
              )}
            </Typography>
          )}
          {kind === "hawala" && (
            <Typography variant="body2" color="text.secondary">
              {text(
                "Hawala status and remaining refunds are as of the cutoff, filtered by agent and currency.",
              )}
            </Typography>
          )}
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label={text("Report totals")}
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab value="totals" label={text("Report totals")} />
            <Tab value="ledger" label={text("Posted ledger lines")} />
            {kind === "hawala" && (
              <Tab
                value="hawala"
                label={text("Hawala status and refund liabilities")}
              />
            )}
            {kind === "audit" && (
              <Tab value="audit" label={text("Audit events")} />
            )}
          </Tabs>
          <Box role="tabpanel">
            {tab === "totals" && <ReportTotals data={data} />}
            {kind === "hawala" && tab === "hawala" && (
              <Grid
                title="Hawala status and refund liabilities"
                rows={data.hawalas ?? []}
                keys={[
                  "hawala_id",
                  "status",
                  "refund_currency",
                  "refund_remaining",
                ]}
              />
            )}
            {tab === "audit" && (
              <Grid
                title="Audit events"
                rows={data.audit_events ?? []}
                keys={[
                  "created_at",
                  "user_id",
                  "action",
                  "record_type",
                  "record_id",
                  "reason",
                ]}
              />
            )}
            {tab === "ledger" && (
              <Grid
                bare
                title="Posted ledger lines"
                rows={data.rows}
                keys={[
                  "posted_at",
                  "entry_id",
                  "action",
                  "account_code",
                  "currency",
                  "amount",
                  "book_afn",
                  "conversion_rate",
                  "role",
                  "direction",
                  "cashbox_id",
                  "user_id",
                ]}
              />
            )}
          </Box>
          <details>
            <summary>{text("Report metadata")}</summary>
            <Details
              data={{
                generated_at: data.generated_at,
                start: data.start,
                cutoff: data.cutoff,
                filters: data.filters,
              }}
            />
          </details>
        </>
      )}
    </Stack>
  );
}

function ReportTotals({ data }: { data: FinancialReportData }) {
  const rows = Object.entries(data.totals).map(([key, amount]) => ({
    key,
    metric: key.replace(/_/g, " ").replace(/:/g, " · "),
    amount,
  }));
  const gross = rows.filter((r) =>
    /^(receivable|payable):(customer|agent):/.test(r.key),
  );
  const liabilities = rows.filter(
    (r) => r.key === "pending_hawala_count" || r.key.startsWith("refund_due:"),
  );
  const separated = new Set([...gross, ...liabilities]);
  return (
    <Stack spacing={2.5}>
      <Grid
        bare
        title="Report totals"
        rows={rows.filter((r) => !separated.has(r))}
        keys={["metric", "amount"]}
      />
      {!!gross.length && (
        <Grid
          title="Gross receivables and payables"
          rows={gross}
          keys={["metric", "amount"]}
        />
      )}
      {!!liabilities.length && (
        <Grid
          title="Pending hawalas and refund liabilities"
          rows={liabilities}
          keys={["metric", "amount"]}
        />
      )}
    </Stack>
  );
}
