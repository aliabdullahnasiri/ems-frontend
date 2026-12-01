import AddRounded from "@mui/icons-material/AddRounded";
import {
  scoped,
  readFields,
  type Data,
  type Scope,
  type Field,
  type Directories,
} from "./operationData";
import { useContext, useId, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { WorkspaceTable } from "../shared/WorkspaceTable";
import { WorkspaceField, ModalHeader } from "../shared/WorkspaceForms";
import { FormContext } from "../shared/formValidation";
import { ValidatedForm } from "../shared/ValidatedForm";
import { FinancialPosting } from "../shared/FinancialPosting";
import { RecordPicker, type RecordOption } from "../shared/RecordPicker";
import { ChoiceToggle } from "../shared/ChoiceToggle";
import { useOperationText, useFieldLabel } from "./operationText";
import { request } from "../../api/client";

export function RefInput({
  name,
  dirs,
  required = true,
  initial = "",
  inputName = name,
  onChange,
}: {
  name: string;
  dirs: Directories;
  required?: boolean;
  initial?: string;
  inputName?: string;
  onChange?: (v: string) => void;
}) {
  const label = useFieldLabel();
  const [id, set] = useState(initial);
  let options: RecordOption[] | undefined;
  if (name.includes("currency"))
    options = dirs.currencies?.map((c) => ({
      value: String(c.id),
      label: c.code,
      uuid: c.uuid,
    }));
  if (name.includes("cashbox"))
    options = dirs.boxes?.map((c) => ({
      value: String(c.id),
      label: c.name,
      uuid: c.uuid,
    }));
  if (name.includes("category"))
    options = dirs.categories?.map((c) => ({
      value: String(c.id),
      label: c.name,
      uuid: c.uuid,
    }));
  if (["agent_id", "contact_id", "customer_id"].includes(name))
    options = dirs.contacts
      ?.filter(
        (c) =>
          name === "contact_id" ||
          (name === "agent_id" ? c.is_agent : c.is_customer),
      )
      .map((c) => ({ value: String(c.id), label: c.name, uuid: c.uuid }));
  return (
    <RecordPicker
      name={inputName}
      label={label(name)}
      options={options ?? []}
      required={required}
      allowNumericId={!options}
      value={id}
      onChange={(v) => {
        set(v);
        onChange?.(v);
      }}
    />
  );
}
export function Fields({
  fields,
  dirs,
  defaults = {},
}: {
  fields: Field[];
  dirs: Directories;
  defaults?: Data;
}) {
  const label = useFieldLabel();
  const validation = useContext(FormContext);
  return (
    <>
      {fields.map((spec) => {
        const f = typeof spec === "string" ? { name: spec } : spec;
        const initial = defaults[f.name] ?? f.initial ?? "";
        if (f.check)
          return (
            <div key={f.name}>
              <FormControlLabel
                label={label(f.name)}
                control={
                  <Checkbox
                    name={f.name}
                    defaultChecked={initial === true}
                    required={!f.optional}
                    onChange={() => validation.clear(f.name)}
                  />
                }
              />
              {validation.errors[f.name] && (
                <Typography role="alert" variant="caption" color="error">
                  {validation.errors[f.name]}
                </Typography>
              )}
            </div>
          );
        if (f.choices)
          return (
            <ChoiceToggle
              key={f.name}
              name={f.name}
              label={label(f.name)}
              options={f.choices.map((v) => ({ value: v, label: label(v) }))}
              defaultValue={String(initial || f.choices[0])}
            />
          );
        if (f.name.endsWith("_id"))
          return (
            <RefInput
              key={f.name}
              name={f.name}
              dirs={dirs}
              required={!f.optional}
              initial={String(initial)}
            />
          );
        return (
          <WorkspaceField
            key={f.name}
            name={f.name}
            label={label(f.name)}
            type={f.type}
            required={!f.optional}
            defaultValue={initial}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        );
      })}
    </>
  );
}
export function Grid({
  bare = false,
  title,
  rows,
  keys,
  action,
}: {
  title: string;
  bare?: boolean;
  rows: Data[];
  keys: string[];
  action?: (row: Data) => ReactNode;
}) {
  const label = useFieldLabel(),
    text = useOperationText();
  return (
    <WorkspaceTable
      label={text(title)}
      rows={rows.map((r, i) => ({ ...r, _key: i }))}
      getRowId={(r) => r._key}
      renderHeader={
        bare
          ? undefined
          : (search) => (
              <Stack
                direction="row"
                sx={{
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  flexWrap: "wrap",
                }}
              >
                <Typography variant="h6">{text(title)}</Typography>
                {search}
              </Stack>
            )
      }
      columns={[
        ...keys.map((field) => ({
          field,
          headerName: label(field),
          minWidth: 135,
          flex: 1,
          valueGetter: (_: unknown, r: Data) =>
            r[field] === null || r[field] === undefined
              ? "—"
              : String(r[field]),
        })),
        ...(action
          ? [
              {
                field: "actions",
                headerName: text("Actions"),
                minWidth: 145,
                sortable: false,
                renderCell: ({ row }: { row: Data }) => action(row),
              },
            ]
          : []),
      ]}
    />
  );
}
export function Details({ data }: { data: Data }) {
  const label = useFieldLabel();
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0,1fr)",
          sm: "repeat(2,minmax(0,1fr))",
        },
        columnGap: 3,
        rowGap: 1,
        "& dt": { color: "text.secondary", typography: "caption" },
        "& dd": { m: 0, mb: 1.25, overflowWrap: "anywhere" },
      }}
    >
      {Object.entries(data)
        .filter(([, v]) => v != null)
        .map(([k, v]) => (
          <Box
            key={k}
            sx={{ gridColumn: typeof v === "object" ? "1 / -1" : undefined }}
          >
            <dt>{label(k)}</dt>
            <dd>
              {Array.isArray(v) ? (
                v.map((item, i) => (
                  <Box
                    key={i}
                    sx={{
                      borderInlineStart: 2,
                      borderColor: "divider",
                      ps: 2,
                      mb: 1,
                    }}
                  >
                    {typeof item === "object" && item ? (
                      <Details data={item} />
                    ) : (
                      String(item)
                    )}
                  </Box>
                ))
              ) : typeof v === "object" ? (
                <Details data={v as Data} />
              ) : (
                String(v)
              )}
            </dd>
          </Box>
        ))}
    </Box>
  );
}
export function Modal({
  title,
  description,
  children,
  close,
}: {
  title: string;
  description: string;
  children: ReactNode;
  close: () => void;
}) {
  const text = useOperationText();
  const id = useId();
  return (
    <Dialog
      open
      onClose={close}
      aria-labelledby={id}
      aria-describedby={id + "-description"}
      fullWidth
      maxWidth="md"
    >
      <ModalHeader
        id={id}
        title={text(title)}
        description={description}
        onClose={close}
      />
      <DialogContent dividers>
        <Stack spacing={2.5}>{children}</Stack>
      </DialogContent>
    </Dialog>
  );
}
export function Operation({
  initiallyOpen = false,
  primary = false,
  s,
  title,
  path,
  children,
  build,
  method,
  done,
}: {
  initiallyOpen?: boolean;
  primary?: boolean;
  s: Scope;
  title: string;
  path: string;
  children?: ReactNode;
  build: (f: FormData) => Data | Promise<Data>;
  method?: "POST" | "PATCH";
  done?: (result: Data) => void;
}) {
  const [open, setOpen] = useState(initiallyOpen),
    [body, setBody] = useState<Data>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const text = useOperationText();
  const lock = useRef(false);
  const close = () => {
    if (!busy) {
      setOpen(false);
      setError("");
    }
  };
  function saved(result: Data) {
    setBody(undefined);
    setOpen(false);
    s.refresh();
    done?.(result);
  }
  return (
    <>
      <Button
        variant={primary ? "contained" : "outlined"}
        startIcon={primary ? <AddRounded /> : undefined}
        onClick={() => setOpen(true)}
      >
        {text(title)}
      </Button>
      {open && (
        <Modal title={title} description={s.name} close={close}>
          <ValidatedForm
            onSubmit={async (e) => {
              if (lock.current) return;
              lock.current = true;
              const form = new FormData(e.currentTarget);
              setError("");
              setBusy(true);
              try {
                const payload = await build(form);
                if (method)
                  saved(
                    await request(scoped(s, path), {
                      method,
                      body: JSON.stringify(payload),
                    }),
                  );
                else setBody(payload);
              } catch (err) {
                setError(String(err instanceof Error ? err.message : err));
              } finally {
                lock.current = false;
                setBusy(false);
              }
            }}
          >
            <Stack spacing={2.5}>
              <fieldset
                disabled={busy}
                style={{
                  display: "grid",
                  gap: 18,
                  border: 0,
                  padding: 0,
                  minWidth: 0,
                }}
              >
                {children}
              </fieldset>
              {error && <Alert severity="error">{error}</Alert>}
              <Button variant="contained" type="submit" loading={busy}>
                {method
                  ? text("Save")
                  : text("Review") +
                    " " +
                    (text(title) === title ? title.toLowerCase() : text(title))}
              </Button>
            </Stack>
          </ValidatedForm>
        </Modal>
      )}
      {body && (
        <FinancialPosting<Data>
          path={scoped(s, path)}
          payload={body}
          title={text(title)}
          close={() => setBody(undefined)}
          posted={saved}
        >
          <Details data={body} />
        </FinancialPosting>
      )}
    </>
  );
}
export function FormAction({
  primary = false,
  s,
  title,
  path,
  fields,
  dirs,
  defaults,
  extra,
  method,
  done,
}: {
  primary?: boolean;
  s: Scope;
  title: string;
  path: string;
  fields: Field[];
  dirs: Directories;
  defaults?: Data;
  extra?: Data;
  method?: "POST" | "PATCH";
  done?: (r: Data) => void;
}) {
  return (
    <Operation
      primary={primary}
      s={s}
      title={title}
      path={path}
      method={method}
      done={done}
      build={(f) => {
        const result = readFields(f, fields);
        if (method === "PATCH")
          for (const field of fields) {
            if (
              typeof field !== "string" &&
              field.optional &&
              defaults?.[field.name] != null &&
              !(field.name in result)
            )
              result[field.name] = null;
          }
        return { ...result, ...extra };
      }}
    >
      <Fields fields={fields} dirs={dirs} defaults={defaults} />
    </Operation>
  );
}
