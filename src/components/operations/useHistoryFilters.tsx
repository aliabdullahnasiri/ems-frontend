import { useState } from "react";
import { TableFilters, type FilterField } from "../shared/TableFilters";
import { useAuthText } from "../auth/text";
import { useLocale } from "../../i18n/locale";
import { useFieldLabel } from "./operationText";
import type { Data } from "./operationData";

export function useHistoryFilters(
  records: Data[] | undefined,
  title: string,
  facets: string[],
  searchKeys: string[],
  contextFilter?: {
    field: FilterField;
    value: string;
    apply: (value: string) => void;
  },
) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { t } = useLocale(),
    fieldLabel = useFieldLabel(),
    auth = useAuthText();
  const fields: FilterField[] = [
    { key: "search", type: "search", label: t("search") },
    ...(contextFilter ? [contextFilter.field] : []),
    ...facets.map((key) => ({
      key,
      type: "select" as const,
      label: fieldLabel(key),
      allLabel: auth("pickerAll"),
      options: Array.from(
        new Set(
          records
            ?.map((row) => row[key])
            .filter((v) => v != null)
            .map(String),
        ),
      )
        .sort()
        .map((value) => ({ value, label: value })),
    })),
  ];
  const rows = records?.filter(
    (row) =>
      facets.every((k) => !values[k] || String(row[k]) === values[k]) &&
      (!values.search ||
        searchKeys.some((k) =>
          String(row[k] ?? "")
            .toLowerCase()
            .includes(values.search.trim().toLowerCase()),
        )),
  );
  return {
    rows,
    control: (records || contextFilter) && (
      <TableFilters
        advanced
        label={title}
        fields={fields}
        values={
          contextFilter
            ? { ...values, [contextFilter.field.key]: contextFilter.value }
            : values
        }
        onChange={(next) => {
          if (!contextFilter) {
            setValues(next);
            return;
          }
          const { [contextFilter.field.key]: selection = "", ...rest } = next;
          setValues(rest);
          if (selection !== contextFilter.value) contextFilter.apply(selection);
        }}
      />
    ),
  };
}
