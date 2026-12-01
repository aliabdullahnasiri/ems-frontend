import { ShopToolbar } from "./ShopToolbar";
import { useHistoryFilters } from "./useHistoryFilters";
import { useOperationText } from "./operationText";
import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import type { HawalaData } from "../../api/generated";
import { useResource } from "../shared/useResource";
import {
  decimalUnits,
  scoped,
  type Directories,
  type Field,
  type Scope,
} from "./operationData";
import { Details, FormAction, Grid, Modal } from "./controls";

const terms: Field[] = [
  "agent_id",
  "collection_currency_id",
  "payout_currency_id",
  ...[
    "cashbox_id",
    "sender_name",
    "recipient_name",
    "destination",
    "collection_amount",
    "payout_amount",
    "rate",
    "collection_afn_rate",
    "payout_afn_rate",
  ].map((name) => ({ name, optional: true })),
  ...["customer", "agent"].flatMap((party) => [
    { name: party + "_fee", initial: "0" },
    { name: party + "_fee_earned_at", choices: ["paid", "confirm"] },
    {
      name: party + "_fee_refundable",
      check: true,
      optional: true,
      initial: true,
    },
  ]),
];
export function Hawalas({ s, dirs }: { s: Scope; dirs: Directories }) {
  const text = useOperationText();
  const [record, setRecord] = useState<HawalaData>();
  const list = useResource<HawalaData[]>(
    s.can("hawala:read") ? scoped(s, "/hawalas") : "",
    s.revision,
    true,
  );
  const path = "/hawalas/" + record?.uuid;
  const incoming = record?.draft.direction === "incoming";
  const done = (r: Record<string, unknown>) => setRecord(r as HawalaData);
  const action = (
    grant: string,
    suffix: string,
    title: string,
    fields: Field[],
    extra?: Record<string, unknown>,
  ) =>
    s.can("hawala:" + grant) && (
      <FormAction
        {...{ s, dirs, title, fields, extra, done }}
        path={path + "/" + suffix}
      />
    );
  const title = text("Hawala history");
  const history = useHistoryFilters(
    list?.data?.map((r) => ({ ...r, ...r.draft })),
    title,
    ["state", "direction"],
    ["reference", "recipient_name", "destination"],
  );
  return (
    <Stack spacing={2.5}>
      <ShopToolbar shop={s.name} title={title} count={history.rows?.length}>
        {history.control}
        {s.can("hawala:create") && (
          <FormAction
            {...{ s, dirs, done }}
            primary
            title="New hawala draft"
            path="/hawalas"
            method="POST"
            fields={[
              { name: "direction", choices: ["incoming", "outgoing"] },
              ...terms,
            ]}
          />
        )}
      </ShopToolbar>
      <Typography variant="body2" color="text.secondary">
        {text("Open a hawala to review payout, settlement and refund details.")}
      </Typography>
      {list?.error && <Alert severity="error">{list.error}</Alert>}
      {history.rows && (
        <Grid
          bare
          title="Hawala history"
          rows={history.rows}
          keys={[
            "reference",
            "direction",
            "recipient_name",
            "destination",
            "state",
            "settlement_status",
          ]}
          action={(r) => (
            <Button onClick={() => setRecord(r as HawalaData)}>
              {text("View")}
            </Button>
          )}
        />
      )}
      {record && (
        <Modal
          title={record.reference}
          description={
            record.state +
            " · " +
            record.payout_status +
            " · " +
            record.settlement_status
          }
          close={() => setRecord(undefined)}
        >
          <Typography>
            {text(
              "Record cash and verified partner instructions here. External transfers and beneficiary checks are performed separately.",
            )}
          </Typography>
          <Details
            data={{
              refund_due: record.refund_due,
              refund_paid: record.refund_paid,
              refund_remaining: record.refund_remaining,
              refund_currency: record.refund_currency,
            }}
          />
          <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
            {record.state === "draft" && s.can("hawala:create") && (
              <FormAction
                {...{ s, dirs, done, path }}
                title="Edit draft"
                fields={terms}
                defaults={record.draft}
                method="PATCH"
              />
            )}
            {record.state === "draft" &&
              action("confirm", "confirm", "Confirm hawala", [
                "reason",
                ...(incoming
                  ? [
                      { name: "instruction_verified", check: true },
                      "instruction_reference",
                    ]
                  : []),
              ])}
            {record.state === "pending" &&
              action(
                "pay",
                "pay",
                incoming ? "Record local payout" : "Record partner payout",
                [
                  "reason",
                  ...(incoming ? ["cashbox_id"] : []),
                  { name: "beneficiary_verified", check: true },
                  "verification_reference",
                  "evidence_reference",
                ],
                { mode: incoming ? "local" : "partner" },
              )}
            {["draft", "pending"].includes(record.state) &&
              !record.obligations.some(
                (o) => decimalUnits(o.settled_amount) > 0n,
              ) &&
              action("cancel", "cancel", "Cancel hawala", [
                "reason",
                ...(!incoming && record.state === "pending"
                  ? [
                      { name: "partner_not_paid", check: true },
                      "partner_confirmation_reference",
                    ]
                  : []),
              ])}
            {record.state === "cancelled" &&
              decimalUnits(record.refund_remaining) > 0n &&
              action("refund", "refund", "Record refund", [
                "amount",
                "cashbox_id",
                "evidence_reference",
                "reason",
              ])}
            {s.owner &&
              ["paid", "cancelled"].includes(record.state) &&
              action(
                "cancel",
                "reviews",
                "Owner review",
                [
                  {
                    name: "decision",
                    choices: ["investigate", "resolved_offline"],
                  },
                  "reason",
                  "evidence_reference",
                ],
                { owner_approved: true },
              )}
          </Stack>
          {record.receipt && (
            <Grid
              title="Fee recognition"
              keys={[
                "fee",
                "currency",
                "amount",
                "recognition",
                "earned_book_afn",
              ]}
              rows={(["customer", "agent"] as const).map((party) => {
                const terms = record.receipt!.terms;
                const earned =
                  record.state === "paid" ||
                  (record.state === "pending" &&
                    terms[`${party}_fee_earned_at`] === "confirm") ||
                  (record.state === "cancelled" &&
                    !terms[`${party}_fee_refundable`]);
                return {
                  fee:
                    party === "customer"
                      ? "Customer fee income"
                      : "Agent fee expense",
                  currency:
                    party === "customer"
                      ? terms.collection_currency
                      : terms.payout_currency,
                  amount:
                    party === "customer" ? terms.customer_fee : terms.agent_fee,
                  recognition: earned
                    ? "Recognized"
                    : record.state === "cancelled"
                      ? "Cancelled"
                      : "Deferred",
                  earned_book_afn: earned
                    ? party === "customer"
                      ? terms.customer_fee_book_afn
                      : terms.agent_fee_book_afn
                    : "0.00",
                };
              })}
            />
          )}
          <article
            className={record.receipt ? "receipt operation-receipt" : undefined}
          >
            <Typography variant="h6">
              {text(record.receipt ? "Confirmation receipt" : "Draft terms")}
            </Typography>
            <Details data={record.receipt ?? record.draft} />
          </article>
          {record.receipt && (
            <Button onClick={() => window.print()}>
              {text("Print receipt")}
            </Button>
          )}
          <Grid
            title="Lifecycle history"
            rows={record.history}
            keys={["kind", "created_at", "user_id", "entry_id"]}
          />
          <Details
            data={{
              event_evidence: record.history.map((e) => ({
                event: e.kind,
                ...e.details,
              })),
              agent_obligations: record.obligations,
            }}
          />
        </Modal>
      )}
    </Stack>
  );
}
