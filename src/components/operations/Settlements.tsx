import { PrintStatement } from "../contacts/PrintStatement";
import { Tabs, Tab, Box, Chip } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import { ShopToolbar } from "./ShopToolbar";
import { useHistoryFilters } from "./useHistoryFilters";
import { WorkspaceTable } from "../shared/WorkspaceTable";
import { downloadPrivate } from "../contacts/downloadPrivate";
import { useAuthText } from "../auth/text";
import { TableFilters, type FilterField } from "../shared/TableFilters";
import { useFieldLabel, useOperationText } from "./operationText";
import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import type {
  AgentObligationData,
  ObligationData,
  PaymentData,
  AgentSettlementData,
  ContactStatementData,
  ExchangeData,
} from "../../api/generated";
import { useResource } from "../shared/useResource";
import { WorkspaceField } from "../shared/WorkspaceForms";
import { RecordPicker } from "../shared/RecordPicker";
import { ChoiceToggle } from "../shared/ChoiceToggle";
import {
  readFields,
  value,
  formatted,
  decimalUnits,
  convertedAllocation,
  decimal,
  scoped,
  type Scope,
  type Directories,
  type Data,
  type Field,
} from "./operationData";
import {
  Grid,
  Details,
  Modal,
  Fields,
  Operation,
  FormAction,
  RefInput,
} from "./controls";

type Debt = AgentObligationData | ObligationData;
function allocations(debts: Debt[], form: FormData) {
  let total = 0n;
  const items = debts.flatMap((d) => {
    const raw = value(form, "allocate_" + d.id);
    if (!raw) return [];
    const n = decimalUnits(raw);
    if (n === 0n) return [];
    const precision = d.remaining_amount.split(".")[1]?.length ?? 0;
    if ((decimal(raw).split(".")[1]?.length ?? 0) > precision)
      throw new Error("Allocation exceeds " + d.currency + " precision.");
    if (n > decimalUnits(d.remaining_amount))
      throw new Error(
        "Allocation exceeds the remaining " +
          d.currency +
          " on obligation #" +
          d.id,
      );
    total += n;
    return [{ obligation_id: d.id, amount: decimal(raw) }];
  });
  if (!items.length || items.length > 50)
    throw new Error(
      "Allocate a positive amount to between 1 and 50 obligations.",
    );
  return { items, total };
}
export function Settlements({
  s,
  dirs,
  agent,
}: {
  s: Scope;
  dirs: Directories;
  agent: boolean;
}) {
  const text = useOperationText();
  const resource = agent ? "agent-settlements" : "payments",
    grant = agent ? "agent_settlement" : "payment",
    party = agent ? "agent_id" : "customer_id";
  const [id, setId] = useState(""),
    [uuid, setUuid] = useState(""),
    [receipt, setReceipt] = useState<Data>();
  const contact = dirs.contacts?.find((c) => String(c.id) === id);
  const partyUuid = contact?.uuid ?? uuid;
  const history = useResource<(PaymentData | AgentSettlementData)[]>(
    s.can(agent ? "contact:read" : "payment:read")
      ? scoped(s, "/" + resource)
      : "",
    s.revision,
    true,
  );
  const debts = useResource<Debt[]>(
    s.can("contact:read") && id && partyUuid
      ? "/contacts/" +
          encodeURIComponent(partyUuid) +
          "/" +
          (agent ? "agent-outstanding" : "outstanding")
      : "",
    s.revision,
    true,
  );
  const rows = history?.data?.map((p) => ({
    ...("receipt" in p ? p.receipt : p.details),
    ...p,
  }));
  const title = text(agent ? "Settlement history" : "Payment history");
  const [choosing, setChoosing] = useState(false),
    [startEntry, setStartEntry] = useState(false);
  const [tab, setTab] = useState("history");
  const auth = useAuthText();
  const [manualId, setManualId] = useState(""),
    [manualUuid, setManualUuid] = useState("");
  function selectParty(next: string, selectedUuid: string, entry: boolean) {
    setId(next);
    setUuid(selectedUuid);
    setStartEntry(entry);
    setChoosing(false);
    if (!next || entry) setTab(next ? "debts" : "history");
  }
  const options = (dirs.contacts ?? [])
    .filter((c) => (agent ? c.is_agent : c.is_customer))
    .map((c) => ({ value: String(c.id), label: c.name, uuid: c.uuid }));
  const known = new Set(options.map((o) => o.value));
  for (const record of rows ?? []) {
    const row: Data = record,
      key = String(row[party] ?? "");
    if (key && !known.has(key)) {
      options.push({
        value: key,
        label: String(row[agent ? "agent_name" : "customer_name"] ?? key),
        uuid: "",
      });
      known.add(key);
    }
  }
  const partyField: FilterField = {
    key: party,
    type: "select",
    label: text(agent ? "Agent id" : "Customer id"),
    allLabel: auth("pickerAll"),
    options,
    allowNumericId: !dirs.contacts,
  };
  const partyFilter = {
    field: partyField,
    value: id,
    apply: (next: string) =>
      selectParty(
        next,
        options.find((o) => o.value === next)?.uuid ?? "",
        false,
      ),
  };
  const historyFilter = useHistoryFilters(
    id ? rows?.filter((row) => String((row as Data)[party]) === id) : rows,
    title,
    ["direction", "currency"],
    ["reference", "amount", agent ? "agent_name" : "customer_name"],
    partyFilter,
  );
  const hasContact = !!(id && partyUuid && s.can("contact:read"));
  const view = hasContact ? tab : "history";
  const debtTitle = text("Open obligations");
  const debtFilter = useHistoryFilters(
    debts?.data,
    debtTitle,
    ["currency", "direction"],
    ["id", "remaining_amount", "original_amount"],
    partyFilter,
  );
  const path = "/" + resource;
  const partyPicker = (
    <>
      <Box id="operation-party-picker" sx={{ width: "100%", maxWidth: 440 }}>
        <RefInput
          name={party}
          initial={manualId}
          dirs={dirs}
          onChange={(next) => {
            setManualId(next);
            setManualUuid("");
            const selected = dirs.contacts?.find((c) => String(c.id) === next);
            if (selected) selectParty(next, selected.uuid, true);
          }}
        />
      </Box>
      {manualId && (
        <>
          <WorkspaceField
            name="uuid"
            label={text("Contact UUID")}
            value={manualUuid}
            onChange={(e) => setManualUuid(e.target.value.trim())}
          />
          <Button
            disabled={!manualUuid}
            onClick={() => selectParty(manualId, manualUuid, true)}
          >
            {auth("submit")}
          </Button>
        </>
      )}
    </>
  );
  return (
    <Stack spacing={2.5}>
      <ShopToolbar
        shop={s.name}
        title={
          view === "history"
            ? title
            : view === "debts"
              ? debtTitle
              : text("Agent statement")
        }
        count={
          view === "debts"
            ? debtFilter.rows?.length
            : view === "history"
              ? historyFilter.rows?.length
              : undefined
        }
      >
        {view === "history"
          ? historyFilter.control
          : view === "debts"
            ? debtFilter.control
            : null}
        {s.can(grant + ":create") && s.can("contact:read") && !hasContact && (
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => {
              setManualId(id);
              setManualUuid(uuid);
              setChoosing(true);
            }}
          >
            {text(agent ? "Record agent settlement" : "Record payment")}
          </Button>
        )}
        {s.can(grant + ":create") &&
          id &&
          partyUuid &&
          s.can("contact:read") && (
            <SettlementForm
              key={id}
              startEntry={startEntry}
              {...{ s, dirs, agent, id, path }}
              debts={debts?.data ?? []}
              show={setReceipt}
            />
          )}
      </ShopToolbar>
      {id && (
        <Chip
          variant="outlined"
          size="small"
          sx={{ alignSelf: "flex-start", maxWidth: "100%" }}
          label={
            partyField.label +
            " · " +
            (contact?.name ?? options.find((o) => o.value === id)?.label ?? id)
          }
          onDelete={() => partyFilter.apply("")}
        />
      )}
      {choosing && (
        <Modal
          title={agent ? "Record agent settlement" : "Record payment"}
          description={text(agent ? "Agent id" : "Customer id")}
          close={() => setChoosing(false)}
        >
          {partyPicker}
        </Modal>
      )}
      {(history?.error || debts?.error) && (
        <Alert severity="error">{history?.error || debts?.error}</Alert>
      )}
      {hasContact && (
        <Tabs
          aria-label={title}
          variant="scrollable"
          value={view}
          onChange={(_, v) => setTab(v)}
        >
          <Tab value="debts" label={debtTitle} />
          {history?.data && <Tab value="history" label={title} />}
          {agent && <Tab value="statement" label={text("Agent statement")} />}
        </Tabs>
      )}
      {view === "debts" && debtFilter.rows && (
        <Grid
          bare
          title="Open obligations"
          keys={[
            "id",
            "currency",
            "direction",
            "original_amount",
            agent ? "settled_amount" : "paid_amount",
            "remaining_amount",
            "remaining_book_afn",
          ]}
          rows={debtFilter.rows}
        />
      )}
      {view === "statement" &&
        agent &&
        id &&
        partyUuid &&
        s.can("contact:read") && (
          <Statement key={partyUuid} s={s} uuid={partyUuid} />
        )}
      {view === "history" && historyFilter.rows && (
        <Grid
          bare
          title={agent ? "Settlement history" : "Payment history"}
          rows={historyFilter.rows}
          keys={[
            "reference",
            agent ? "agent_name" : "customer_name",
            "direction",
            "currency",
            "amount",
            "book_afn",
            "reversal_entry_id",
          ]}
          action={(r) => (
            <Button onClick={() => setReceipt(r)}>
              {text("View receipt")}
            </Button>
          )}
        />
      )}
      {receipt && (
        <Modal
          title={String(receipt.reference ?? "Receipt")}
          description={s.name}
          close={() => setReceipt(undefined)}
        >
          <article className="receipt operation-receipt">
            <Typography variant="h6">
              {s.name} · {text(agent ? "Agent settlement" : "Payment receipt")}
            </Typography>
            <Details
              data={(receipt.receipt ?? receipt.details ?? receipt) as Data}
            />
          </article>
          <Button onClick={() => window.print()}>
            {text("Print receipt")}
          </Button>
          {s.owner &&
          s.can(grant + ":reverse") &&
          receipt.uuid &&
          !receipt.reversal_entry_id ? (
            <FormAction
              s={s}
              dirs={dirs}
              title="Reverse settlement"
              path={path + "/" + receipt.uuid + "/reverse"}
              fields={["reason"]}
              extra={{ owner_approved: true }}
              done={() => setReceipt(undefined)}
            />
          ) : null}
        </Modal>
      )}
    </Stack>
  );
}
function SettlementForm({
  startEntry,
  s,
  dirs,
  agent,
  id,
  path,
  debts,
  show,
}: {
  startEntry: boolean;
  s: Scope;
  dirs: Directories;
  agent: boolean;
  id: string;
  path: string;
  debts: Debt[];
  show: (r: Data) => void;
}) {
  const text = useOperationText();
  const [direction, setDir] = useState("receive"),
    [currency, setCur] = useState(""),
    [method, setMethod] = useState("cash");
  const [mode, setMode] = useState("same"),
    [bridge, setBridge] = useState("");
  const dir = direction === "receive" ? "receivable" : "payable";
  const bridgeRows = debts.filter(
    (r): r is ObligationData =>
      "exchange_id" in r &&
      r.exchange_id != null &&
      r.direction === dir &&
      String(r.currency_id) === currency &&
      debts.some(
        (o) =>
          "exchange_id" in o &&
          o.exchange_id === r.exchange_id &&
          o.direction !== dir,
      ),
  );
  const selected = bridgeRows.find((r) => String(r.exchange_id) === bridge);
  const other =
    selected &&
    debts.find(
      (r) =>
        "exchange_id" in r &&
        r.exchange_id === selected.exchange_id &&
        r.direction !== dir,
    );
  const eligible = debts.filter(
    (r) =>
      r.direction === dir &&
      (mode === "bridge"
        ? other &&
          r.currency_id === other.currency_id &&
          "exchange_id" in r &&
          r.exchange_id !== selected?.exchange_id
        : String(r.currency_id) === currency),
  );
  const common: Field[] = [
    "reason",
    ...(agent ? ["external_reference", "evidence_reference"] : []),
  ];
  const bridgeFields: Field[] = [
    "cashbox_id",
    "base_currency_id",
    "quote_currency_id",
    { name: "side", choices: ["buy", "sell"] },
    "amount",
    "rate",
    { name: "incoming_afn_rate", optional: true },
    { name: "outgoing_afn_rate", optional: true },
    "reason",
  ];
  return (
    <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
      {!agent && s.can("exchange:create") && (
        <Operation
          s={s}
          title="Create unpaid exchange"
          path="/exchanges"
          build={(f) => {
            const body = readFields(f, bridgeFields);
            if (body.base_currency_id === body.quote_currency_id)
              throw new Error("Choose two different currencies.");
            return {
              ...body,
              contact_id: Number(id),
              incoming_cash_amount: "0",
              outgoing_cash_amount: "0",
            };
          }}
          done={(r) => {
            const e = r as ExchangeData;
            setMode("bridge");
            setBridge(String(e.id));
            const leg = e.obligations?.find((d) => d.direction === dir);
            if (leg) setCur(String(leg.currency_id));
          }}
        >
          <Typography>
            {text(
              "Use a fully unpaid exchange for a different-currency payment. Buying receives the base currency. Selling pays it. After posting, use its exchange ID in the payment form. Open bridge legs remain available after a reload.",
            )}
          </Typography>
          <Fields fields={bridgeFields} dirs={dirs} />
        </Operation>
      )}
      <Operation
        primary
        initiallyOpen={startEntry}
        title={agent ? "Record agent settlement" : "Record payment"}
        s={s}
        path={path}
        build={(f) => {
          const { items, total } = allocations(eligible, f);
          const amount =
            mode === "bridge" ? decimal(value(f, "amount")) : formatted(total);
          if (
            mode === "bridge" &&
            (!selected ||
              !other ||
              decimalUnits(amount) <= 0n ||
              decimalUnits(amount) > decimalUnits(selected.remaining_amount))
          )
            throw new Error(
              "Check the payment amount and both unpaid exchange legs.",
            );
          if (
            mode === "bridge" &&
            selected &&
            other &&
            "paid_amount" in other
          ) {
            const expected = convertedAllocation(selected, other, amount);
            if (total !== expected)
              throw new Error(
                "Allocate exactly " +
                  formatted(expected) +
                  " " +
                  other.currency +
                  " for this payment.",
              );
          }
          return {
            ...readFields(f, common),
            [agent ? "agent_id" : "contact_id"]: Number(id),
            currency_id: Number(currency),
            direction,
            amount,
            allocations: items,
            ...(agent ? { method } : {}),
            ...(method === "cash"
              ? { cashbox_id: Number(value(f, "cashbox_id")) }
              : {}),
            ...(mode === "bridge"
              ? { settlement_exchange_id: Number(bridge) }
              : {}),
          };
        }}
        done={(r) => show((r.payment ?? r) as Data)}
      >
        <ChoiceToggle
          label={text("Cash direction")}
          name="direction"
          value={direction}
          onChange={setDir}
          options={[
            { value: "receive", label: text("Receive") },
            { value: "pay", label: text("Pay") },
          ]}
        />
        <RefInput
          key={currency ? "chosen" : "empty"}
          name="currency_id"
          dirs={dirs}
          initial={currency}
          onChange={setCur}
        />
        {agent ? (
          <ChoiceToggle
            name="method"
            label={text("Settlement method")}
            value={method}
            onChange={setMethod}
            options={["cash", "bank", "other"].map((v) => ({
              value: v,
              label: v,
            }))}
          />
        ) : (
          <ChoiceToggle
            label={text("Settlement currency")}
            name="mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "same", label: text("Same currency") },
              { value: "bridge", label: text("Use unpaid exchange") },
            ]}
          />
        )}
        {method === "cash" && <RefInput name="cashbox_id" dirs={dirs} />}
        {mode === "bridge" && (
          <>
            <RecordPicker
              name="bridge"
              label={text("Unpaid exchange")}
              required
              options={bridgeRows.map((r) => ({
                value: String(r.exchange_id),
                label: "Exchange #" + r.exchange_id,
                detail: r.remaining_amount + " " + r.currency,
              }))}
              value={bridge}
              onChange={setBridge}
            />
            <WorkspaceField
              required
              name="amount"
              label={text("Cash amount in payment currency")}
            />
          </>
        )}
        {eligible.map((d) => (
          <AllocationField key={d.id} debt={d} />
        ))}
        {!eligible.length && (
          <Typography color="text.secondary">
            {text("Choose a currency and direction with open obligations.")}
          </Typography>
        )}
        <Fields fields={common} dirs={dirs} />
      </Operation>
    </Stack>
  );
}
function AllocationField({ debt }: { debt: Debt }) {
  const text = useOperationText();
  const [amount, setAmount] = useState("");
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={1}
      sx={{ alignItems: { sm: "flex-start" } }}
    >
      <WorkspaceField
        name={"allocate_" + debt.id}
        label={
          text("Allocate") +
          " " +
          debt.currency +
          " · " +
          text("Obligation") +
          " #" +
          debt.id
        }
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        helperText={
          text("Remaining") + " " + debt.remaining_amount + " " + debt.currency
        }
        htmlInput={{ inputMode: "decimal" }}
      />
      <Button
        sx={{ flexShrink: 0 }}
        onClick={() => setAmount(debt.remaining_amount)}
      >
        {text("Allocate remaining")}
      </Button>
    </Stack>
  );
}
function Statement({ s, uuid }: { s: Scope; uuid: string }) {
  const text = useOperationText();
  const label = useFieldLabel();
  const [model, setModel] = useState({ page: 0, pageSize: 25 }),
    [dates, setDates] = useState<Record<string, string>>({}),
    [error, setError] = useState("");
  const params = new URLSearchParams({ agent_uuid: uuid });
  for (const key of ["date_from", "date_to"])
    if (dates[key]) params.set(key, dates[key]);
  const path = "/agent-settlements/statement?" + params;
  const result = useResource<ContactStatementData>(
    path +
      "&limit=" +
      model.pageSize +
      "&offset=" +
      model.page * model.pageSize,
    s.revision,
  );
  return (
    <Stack spacing={2}>
      <WorkspaceTable
        label={text("Agent statement")}
        rows={result?.data?.movements}
        getRowId={(r) => r.line_id}
        serverPagination={{
          model,
          onChange: setModel,
          rowCount: result?.data?.total_movements,
          hasNextPage:
            !!result?.data &&
            (model.page + 1) * model.pageSize < result.data.total_movements,
        }}
        renderHeader={() => (
          <Stack
            direction="row"
            sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
          >
            <Typography variant="h6" sx={{ flex: 1 }}>
              {text("Agent statement")}
            </Typography>
            <TableFilters
              advanced
              label={text("Agent statement")}
              fields={[
                { key: "date_from", label: label("from"), type: "date" },
                { key: "date_to", label: label("to"), type: "date" },
              ]}
              values={dates}
              onChange={(values) => {
                setDates(values);
                setModel({ ...model, page: 0 });
              }}
            />
            {s.can("report:read") && result?.data && <PrintStatement key={path} endpoint={path} />}
            {s.can("report:read") && (
              <Button
                onClick={() =>
                  downloadPrivate(
                    path + "&format=csv",
                    "agent-statement.csv",
                  ).catch((e) => setError(e.message))
                }
              >
                {text("Download CSV")}
              </Button>
            )}
          </Stack>
        )}
        columns={[
          "created_at",
          "action",
          "currency",
          "direction",
          "amount",
          "book_afn",
          "running_net_receivable",
        ].map((field) => ({
          field,
          headerName: label(field),
          minWidth: 135,
          flex: 1,
        }))}
      />
      {(result?.error || error) && (
        <Alert severity="error">{result?.error || error}</Alert>
      )}
      {result?.data && (
        <Grid
          title="Closing balances"
          rows={result.data.closing_balances}
          keys={["currency", "receivable", "payable", "net_receivable"]}
        />
      )}
    </Stack>
  );
}
