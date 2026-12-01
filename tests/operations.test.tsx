import { describe, expect, it } from "vitest";
import {
  convertedAllocation,
  decimalUnits,
  formatted,
} from "../src/components/operations/operationData";

describe("financial allocation units", () => {
  it("preserves large and localized decimal amounts exactly", () => {
    expect(
      formatted(decimalUnits("۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۳٫۰۱") + decimalUnits("0.02")),
    ).toBe("9007199254740993.03");
    expect(formatted(decimalUnits("6000") - decimalUnits("10000"))).toBe(
      "-4000",
    );
    expect(() => decimalUnits("1e2")).toThrow();
  });
  it("rounds cumulative converted allocations and clears the last unit", () => {
    const cash = { original_amount: "3.00", paid_amount: "0.00" };
    const target = { original_amount: "1.00", paid_amount: "0.00" };
    expect(formatted(convertedAllocation(cash, target, "1"))).toBe("0.33");
    expect(
      formatted(
        convertedAllocation(
          { ...cash, paid_amount: "1.00" },
          { ...target, paid_amount: "0.33" },
          "1",
        ),
      ),
    ).toBe("0.34");
    expect(
      formatted(
        convertedAllocation(
          { ...cash, paid_amount: "2.00" },
          { ...target, paid_amount: "0.67" },
          "1",
        ),
      ),
    ).toBe("0.33");
  });
});

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { Daily, Closings } from "../src/components/operations/Daily";
import type {
  Directories,
  Scope,
} from "../src/components/operations/operationData";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("allows cashier entry without querying report-protected lists or the current closing", async () => {
  const permissions = [
    "expense:create",
    "cash_transfer:create",
    "day_closing:create",
  ];
  const s: Scope = {
    shop: 7,
    uuid: "shop-seven",
    name: "Shop seven",
    revision: 0,
    refresh: () => {},
    can: (p) => permissions.includes(p),
    owner: false,
  };
  const dirs: Directories = {
    currencies: [],
    boxes: [],
    contacts: [],
    error: undefined,
  };
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  render(
    <>
      <Daily s={s} dirs={dirs} section="expenses" />
      <Daily s={s} dirs={dirs} section="cash-transfers" />
      <Closings s={s} dirs={dirs} />
    </>,
  );
  for (const name of [
    "Record expense",
    "Transfer cash",
    "Open business day",
    "Count and close day",
  ])
    expect(screen.getByRole("button", { name })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Approve closing" })).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});
