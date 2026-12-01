import { normalizeDigits } from "../shared/financeValues";
import { useResource } from "../shared/useResource";
import type {
  CurrencyData,
  ContactData,
  CashboxData,
  CategoryData,
} from "../../api/generated";
export type Scope = {
  shop: number;
  uuid: string;
  name: string;
  revision: number;
  refresh: () => void;
  can: (permission: string) => boolean;
  owner: boolean;
};
export type Data = Record<string, unknown>;
export const label = (key: string) =>
  key
    .replace(/_/g, " ")
    .replace(/\bafn\b/gi, "AFN")
    .replace(/^./, (s) => s.toUpperCase());
export const scoped = (s: Scope, path: string) =>
  path + (path.includes("?") ? "&" : "?") + "shop_id=" + s.shop;
export const value = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();
export const decimal = (v: string) => normalizeDigits(v).replace("٫", ".");
export function decimalUnits(v: string) {
  const normalized = decimal(v);
  if (!/^(?:0|[1-9]\d{0,17})(?:\.\d{1,8})?$/.test(normalized))
    throw new Error(
      "Enter a valid decimal amount with at most 18 whole and 8 fractional digits.",
    );
  const [a, b = ""] = normalized.split(".");
  return BigInt(a + b.padEnd(18, "0"));
}
export function formatted(units: bigint) {
  const digits = (units < 0n ? -units : units).toString().padStart(19, "0");
  return (
    (units < 0n ? "-" : "") +
    digits.slice(0, -18) +
    ("." + digits.slice(-18)).replace(/0+$/, "").replace(/\.$/, "")
  );
}
export function useDirectories(s: Scope) {
  const currencies = useResource<CurrencyData[]>(
    s.can("settings:read") ? "/currencies" : "",
    s.revision,
    true,
  );
  const boxes = useResource<CashboxData[]>(
    s.can("cashbox:read") ? scoped(s, "/cashboxes") : "",
    s.revision,
    true,
  );
  const contacts = useResource<ContactData[]>(
    s.uuid && s.can("contact:read") ? "/contacts?shop_uuid=" + s.uuid : "",
    s.revision,
    true,
  );
  return {
    currencies: currencies?.data,
    boxes: boxes?.data,
    contacts: contacts?.data,
    error: currencies?.error || boxes?.error || contacts?.error,
  };
}
export type Directories = ReturnType<typeof useDirectories> & {
  categories?: CategoryData[];
};
export type Field =
  | string
  | {
      name: string;
      choices?: string[];
      check?: boolean;
      type?: string;
      optional?: boolean;
      initial?: string | boolean;
    };
export function readFields(form: FormData, fields: Field[]) {
  const body: Data = {};
  for (const spec of fields) {
    const f = typeof spec === "string" ? { name: spec } : spec;
    const raw = value(form, f.name);
    if (f.check) body[f.name] = form.has(f.name);
    else if (raw) {
      if (f.name.endsWith("_id")) body[f.name] = Number(normalizeDigits(raw));
      else if (/amount|rate|_fee$|book_afn/.test(f.name)) {
        const units = decimalUnits(raw);
        if (units === 0n && !f.name.endsWith("_fee"))
          throw new Error(label(f.name) + " must be positive.");
        body[f.name] = decimal(raw);
      } else body[f.name] = raw;
    }
  }
  return body;
}

// The API rounds the cumulative converted total at the target currency's precision.
// This keeps the final partial payment from leaving a one-unit rounding residue.
export function convertedAllocation(
  cash: { original_amount: string; paid_amount: string },
  target: { original_amount: string; paid_amount: string },
  amount: string,
) {
  const scale =
    10n ** BigInt(18 - (target.paid_amount.split(".")[1]?.length ?? 0));
  const numerator =
    (decimalUnits(cash.paid_amount) + decimalUnits(amount)) *
    decimalUnits(target.original_amount);
  const denominator = decimalUnits(cash.original_amount) * scale;
  const rounded = (2n * numerator + denominator) / (2n * denominator);
  return rounded * scale - decimalUnits(target.paid_amount);
}
