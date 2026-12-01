import { Tabs, Tab } from "@mui/material";
import { ShopToolbar } from "./ShopToolbar";
import { useHistoryFilters } from "./useHistoryFilters";
import { useOperationText } from "./operationText";
import { useRef, useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import type {
  CategoryData,
  ClosingData,
  DayData,
  OperationData,
} from "../../api/generated";
import { request } from "../../api/client";
import { useResource } from "../shared/useResource";
import { WorkspaceField } from "../shared/WorkspaceForms";
import { downloadPrivate } from "../contacts/downloadPrivate";
import {
  decimal,
  decimalUnits,
  formatted,
  readFields,
  scoped,
  value,
  type Data,
  type Directories,
  type Field,
  type Scope,
} from "./operationData";
import {
  Details,
  Fields,
  FormAction,
  Grid,
  Modal,
  Operation,
  RefInput,
} from "./controls";

const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kabul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function Daily({
  s,
  dirs,
  section,
}: {
  s: Scope;
  dirs: Directories;
  section: string;
}) {
  const text = useOperationText();
  const expense = section === "expenses",
    path = expense ? "/expenses" : "/cash-transfers",
    perm = expense ? "expense" : "cash_transfer";
  const [selected, setSelected] = useState<Data>(),
    [category, setCategory] = useState<CategoryData>();
  const categories = useResource<CategoryData[]>(
    expense && s.can("report:read") ? scoped(s, "/expense-categories") : "",
    s.revision,
    true,
  );
  const list = useResource<OperationData[]>(
    s.can("report:read") ? scoped(s, path) : "",
    s.revision,
    true,
  );
  const uploads = useRef(new WeakMap<File, number>());
  const choices = { ...dirs, categories: categories?.data };
  const fields: Field[] = expense
    ? [
        "category_id",
        "cashbox_id",
        "currency_id",
        "amount",
        "payee",
        "explanation",
        { name: "attachment_id", optional: true },
      ]
    : [
        "source_cashbox_id",
        "destination_cashbox_id",
        "currency_id",
        "amount",
        "reason",
      ];
  const catFields: Field[] = [
    "name",
    { name: "is_active", check: true, optional: true, initial: true },
  ];
  const [tab, setTab] = useState("history");
  const title = text(expense ? "Expense history" : "Cash transfers");
  const history = useHistoryFilters(
    list?.data,
    title,
    expense
      ? ["currency", "category_id"]
      : ["currency", "source_cashbox_id", "destination_cashbox_id"],
    expense ? ["payee", "explanation", "amount"] : ["reason", "amount"],
  );
  const cats = useHistoryFilters(
    categories?.data,
    text("Expense categories"),
    ["is_active"],
    ["name"],
  );
  const categoryTab = expense && tab === "categories";
  return (
    <Stack spacing={2.5}>
      <ShopToolbar
        shop={s.name}
        title={categoryTab ? text("Expense categories") : title}
        count={(categoryTab ? cats : history).rows?.length}
      >
        {(categoryTab ? cats : history).control}
        {expense && s.can("settings:update") && (
          <FormAction
            s={s}
            dirs={choices}
            fields={catFields}
            title="New expense category"
            done={() => setTab("categories")}
            path="/expense-categories"
            method="POST"
          />
        )}

        {s.can(perm + ":create") && (
          <Operation
            s={s}
            primary
            title={expense ? "Record expense" : "Transfer cash"}
            path={path}
            done={setSelected}
            build={async (f) => {
              const body = readFields(f, fields);
              if (decimalUnits(String(body.amount)) <= 0n)
                throw new Error("Enter a positive amount.");
              if (
                !expense &&
                body.source_cashbox_id === body.destination_cashbox_id
              )
                throw new Error("Choose different cashboxes.");
              if (expense) {
                body.expense_date = today();
                const file = f.get("file");
                if (file instanceof File && file.size) {
                  if (body.attachment_id)
                    throw new Error(
                      "Choose either a file or an existing attachment.",
                    );
                  const existing = uploads.current.get(file);
                  if (existing) {
                    body.attachment_id = existing;
                    return body;
                  }
                  const upload = new FormData();
                  upload.set("shop_uuid", s.uuid || value(f, "shop_uuid"));
                  upload.set("file", file);
                  const result = await request<{ data: { id: number } }>(
                    "/files",
                    { method: "POST", body: upload },
                  );
                  uploads.current.set(file, result.data.id);
                  body.attachment_id = result.data.id;
                }
              }
              return body;
            }}
          >
            <Fields fields={fields} dirs={choices} />
            {expense && (
              <Typography>
                {text("Kabul business date")} · {today()}
              </Typography>
            )}
            {expense && s.can("attachment:manage") && (
              <>
                {!s.uuid && (
                  <WorkspaceField
                    name="shop_uuid"
                    label={text("Shop UUID for evidence upload")}
                  />
                )}
                <WorkspaceField
                  name="file"
                  label={text("Upload evidence")}
                  type="file"
                  slotProps={{ inputLabel: { shrink: true } }}
                  htmlInput={{ accept: "image/png,image/jpeg,application/pdf" }}
                />
              </>
            )}
          </Operation>
        )}
      </ShopToolbar>
      {!expense && (
        <Typography color="text.secondary">
          {text(
            "A transfer moves one currency between cashboxes at its existing book value. Its profit effect is zero.",
          )}
        </Typography>
      )}
      {(list?.error || categories?.error) && (
        <Alert severity="error">{list?.error || categories?.error}</Alert>
      )}
      {expense && s.can("report:read") && (
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          aria-label={title}
          variant="scrollable"
        >
          <Tab value="history" label={title} />
          <Tab value="categories" label={text("Expense categories")} />
        </Tabs>
      )}
      {!categoryTab && history.rows && (
        <Grid
          bare
          title={expense ? "Expense history" : "Cash transfers"}
          rows={history.rows}
          keys={
            expense
              ? [
                  "expense_date",
                  "payee",
                  "currency",
                  "amount",
                  "book_afn",
                  "category_id",
                  "reversal_entry_id",
                ]
              : [
                  "source_cashbox_id",
                  "destination_cashbox_id",
                  "currency",
                  "amount",
                  "book_afn",
                  "reversal_entry_id",
                ]
          }
          action={(r) => (
            <Button onClick={() => setSelected(r)}>{text("View")}</Button>
          )}
        />
      )}
      {categoryTab && cats.rows && (
        <Grid
          bare
          title="Expense categories"
          rows={cats.rows}
          keys={["name", "is_active"]}
          action={
            s.can("settings:update")
              ? (r) => (
                  <Button onClick={() => setCategory(r as CategoryData)}>
                    {text("View")}
                  </Button>
                )
              : undefined
          }
        />
      )}
      {category && (
        <Modal
          title={category.name}
          description="Expense category"
          close={() => setCategory(undefined)}
        >
          <FormAction
            s={s}
            dirs={dirs}
            title="Edit category"
            fields={catFields}
            defaults={category}
            path={"/expense-categories/" + category.uuid}
            method="PATCH"
            done={() => setCategory(undefined)}
          />
        </Modal>
      )}
      {selected && (
        <Modal
          title={expense ? "Expense receipt" : "Transfer receipt"}
          description={s.name}
          close={() => setSelected(undefined)}
        >
          <Details data={selected} />
          {s.owner &&
            s.can(perm + ":reverse") &&
            !selected.reversal_entry_id && (
              <FormAction
                s={s}
                dirs={dirs}
                title="Reverse posting"
                fields={["reason"]}
                path={path + "/" + selected.uuid + "/reverse"}
                done={() => setSelected(undefined)}
              />
            )}
        </Modal>
      )}
    </Stack>
  );
}
export function Closings({ s, dirs }: { s: Scope; dirs: Directories }) {
  const text = useOperationText();
  const read = s.can("report:read"),
    write = s.can("day_closing:create");
  const day = useResource<DayData | null>(
    read ? scoped(s, "/business-days/current") : "",
    s.revision,
  );
  const list = useResource<ClosingData[]>(
    read ? scoped(s, "/day-closings") : "",
    s.revision,
    true,
  );
  const [closing, select] = useState<ClosingData>(),
    [error, setError] = useState("");
  const [added, setAdded] = useState(0);
  const expected = (dirs.boxes ?? []).flatMap((b) =>
    b.balances.flatMap((c) => {
      const cur = dirs.currencies?.find((i) => i.code === c.currency);
      return cur
        ? [
            {
              box: b.id,
              currency: cur.id,
              code: c.currency,
              expected: c.amount,
            },
          ]
        : [];
    }),
  );
  const title = text("Saved closings");
  const history = useHistoryFilters(
    list?.data,
    title,
    ["confirmed"],
    ["id", "cutoff", "reason"],
  );
  return (
    <Stack spacing={2.5}>
      <ShopToolbar shop={s.name} title={title} count={history.rows?.length}>
        {history.control}
        {write &&
          (!read ||
            (day &&
              (!day.data ||
                (day.data.status === "closed" && day.data.day < today())))) && (
            <FormAction
              s={s}
              dirs={dirs}
              primary
              title="Open business day"
              fields={[]}
              extra={{ day: today() }}
              path="/business-days/open"
            />
          )}
        {write && (!read || day?.data?.status === "open") && (
          <Operation
            s={s}
            primary={!!day?.data}
            title="Count and close day"
            path="/day-closings"
            done={(r) => {
              select(r as ClosingData);
              setAdded(0);
            }}
            build={(f) => {
              let discrepancy = false;
              const counts = Array.from(
                { length: expected.length + added },
                (_, i) => {
                  const row = expected[i],
                    cashbox_id = row?.box ?? Number(value(f, "box" + i)),
                    currency_id =
                      row?.currency ?? Number(value(f, "currency" + i));
                  const counted = decimal(value(f, "count" + i)),
                    n = decimalUnits(counted),
                    over = decimal(value(f, "over" + i));
                  if (row) {
                    const diff = n - decimalUnits(row.expected);
                    discrepancy ||= diff !== 0n;
                    if (
                      diff > 0n &&
                      row.code !== "AFN" &&
                      (!over || decimalUnits(over) <= 0n)
                    )
                      throw new Error(
                        "Enter the AFN book value of the foreign overage.",
                      );
                  }
                  return {
                    cashbox_id,
                    currency_id,
                    counted,
                    ...(over ? { overage_book_afn: over } : {}),
                  };
                },
              );
              if (
                new Set(counts.map((c) => c.cashbox_id + "/" + c.currency_id))
                  .size !== counts.length
              )
                throw new Error("Count each cashbox and currency once.");
              const reason = value(f, "reason");
              if (discrepancy && !reason)
                throw new Error("Explain the count discrepancy.");
              return { counts, ...(reason ? { reason } : {}) };
            }}
          >
            {expected.map((r, i) => (
              <Count
                key={r.box + "-" + r.currency}
                index={i}
                expected={r.expected}
                title={"Cashbox #" + r.box + " · " + r.code}
              />
            ))}
            {Array.from({ length: added }, (_, j) => {
              const i = j + expected.length;
              return (
                <Stack key={i} spacing={2}>
                  <RefInput
                    name="cashbox_id"
                    inputName={"box" + i}
                    dirs={dirs}
                  />
                  <RefInput
                    name="currency_id"
                    inputName={"currency" + i}
                    dirs={dirs}
                  />
                  <Count index={i} title="Additional cash count" />
                </Stack>
              );
            })}
            <Button onClick={() => setAdded((v) => v + 1)}>
              {text("Add cashbox and currency")}
            </Button>
            {added > 0 && (
              <Button onClick={() => setAdded((v) => v - 1)}>
                {text("Remove last count")}
              </Button>
            )}
            <WorkspaceField
              name="reason"
              label={text("Discrepancy explanation")}
            />
          </Operation>
        )}
      </ShopToolbar>
      <Typography variant="subtitle1">
        {day?.data
          ? day.data.day + " · " + day.data.status
          : "Business day · " + today()}
      </Typography>
      {(day?.error || list?.error || error) && (
        <Alert severity="error">{day?.error || list?.error || error}</Alert>
      )}
      {history.rows && (
        <Grid
          bare
          title="Saved closings"
          rows={history.rows}
          keys={[
            "id",
            "business_day_id",
            "cutoff",
            "confirmed",
            "adjustment_entry_id",
          ]}
          action={(r) => (
            <Button onClick={() => select(r as ClosingData)}>
              {text("View closing")}
            </Button>
          )}
        />
      )}
      {closing && (
        <Modal
          title={"Closing #" + closing.id}
          description={closing.cutoff}
          close={() => select(undefined)}
        >
          <Grid
            title="Cash count"
            rows={closing.counts}
            keys={[
              "cashbox_id",
              "currency",
              "expected",
              "counted",
              "difference",
              "adjustment_book_afn",
            ]}
          />
          <Details
            data={{
              reason: closing.reason,
              confirmed: closing.confirmed,
              adjustment_entry_id: closing.adjustment_entry_id,
            }}
          />
          {s.owner && s.can("day_closing:approve") && !closing.confirmed && (
            <FormAction
              s={s}
              dirs={dirs}
              title="Approve closing"
              fields={[]}
              extra={{ owner_approved: true }}
              path={"/day-closings/" + closing.uuid + "/confirm"}
              done={(r) => select(r as ClosingData)}
            />
          )}
          <article className="receipt operation-receipt print-only">
            <Typography variant="h5">
              {s.name} · Closing #{closing.id}
            </Typography>
            <Details data={closing} />
          </article>
          <Button onClick={() => window.print()}>
            {text("Print closing")}
          </Button>
          {read && (
            <Button
              onClick={() =>
                downloadPrivate(
                  scoped(s, "/day-closings/" + closing.uuid + "/export"),
                  "closing.csv",
                ).catch((e) => setError(e.message))
              }
            >
              {text("Download CSV")}
            </Button>
          )}
        </Modal>
      )}
    </Stack>
  );
}
function Count({
  index,
  title,
  expected,
}: {
  index: number;
  title: string;
  expected?: string;
}) {
  const text = useOperationText();
  const [count, set] = useState("");
  let diff = "";
  try {
    if (expected !== undefined && count)
      diff = formatted(decimalUnits(count) - decimalUnits(expected));
  } catch {
    /* Validate on review. */
  }
  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1">{title}</Typography>
      <WorkspaceField
        name={"count" + index}
        label="Counted"
        required
        value={count}
        onChange={(e) => set(e.target.value)}
        helperText={
          expected !== undefined
            ? "Expected " + expected + (diff ? " · Difference " + diff : "")
            : undefined
        }
      />
      <WorkspaceField
        name={"over" + index}
        label={text("Foreign overage book value (AFN)")}
      />
    </Stack>
  );
}
