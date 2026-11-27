import { DateInput } from './DateInput';
import { dateFormat, parseDate } from './dateValue';
import { useLocale } from "../../i18n/locale";
import { Alert, Button, Dialog, DialogActions, DialogContent, InputAdornment, Stack, TextField, Table, TableBody, TableCell, TableHead, TableRow, TablePagination, CircularProgress } from '@mui/material';
import { SearchRounded } from '@mui/icons-material';
import type { ReactNode } from 'react';
import { ApiError } from '../../api/client';
import { useId } from 'react';
import { ModalHeader } from './WorkspaceForms';
import { useAuthText } from '../auth/text';
export function PermissionGate({ grants, permission, children }: { grants: readonly string[]; permission: string; children: ReactNode }) { const {t} = useLocale(); return grants.includes(permission) ? children : <Alert severity="warning">{t("denied")}</Alert>; }
export function RequestState({ loading, error, empty }: { loading?: boolean; error?: unknown; empty?: boolean }) {
 const {t} = useLocale();
 if (loading) return <CircularProgress aria-label={t("loading")} />;
 if (error) { const status = error instanceof ApiError ? error.status : 500; const messages: Record<number,string> = { 0: t("offline"), 401: t("expired"), 403: t("denied"), 404: t("missing"), 409: t("conflict"), 422: t("validation"), 429: t("limited") }; return <Alert severity="error">{messages[status] || t("server")}</Alert>; }
 return empty ? <Alert severity="info">{t("empty")}</Alert> : null;
}
export function CurrencyInput({ value, currency, onChange, error }: { value: string; currency: string; onChange: (value: string) => void; error?: string }) { const {t} = useLocale(); return <TextField label={`${t("amount")} (${currency})`} value={value} onChange={e => onChange(e.target.value)} error={!!error} helperText={error} slotProps={{ htmlInput: { inputMode: 'decimal', dir: 'ltr' } }} />; }
export function SearchInput({ label, value, onChange }: { label?: string; value: string; onChange: (value: string) => void }) {
 const {t} = useLocale();
 return <TextField fullWidth size="small" type="search" label={label ?? t('search')} value={value}
  onChange={event => onChange(event.target.value)}
  slotProps={{
   input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small"/></InputAdornment> },
   inputLabel: { shrink: true }, htmlInput: { autoComplete: 'off' },
  }}
  sx={{
   '& .MuiOutlinedInput-root': { minHeight: 44, borderRadius: '12px' },
   '& .MuiInputAdornment-root': { color: 'text.secondary' },
   '& input[type="search"]::-webkit-search-cancel-button, & input[type="search"]::-webkit-search-decoration': {
    display: 'none', WebkitAppearance: 'none',
   },
   '& input[type="search"]::-ms-clear': { display: 'none', width: 0, height: 0 },
  }}/>
}
export function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
 return <SearchInput value={value} onChange={onChange}/>;
}
export function DateFilters({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
 const { t } = useLocale();
 return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
  <DateInput label={t('from')} value={parseDate(from)} maxDate={parseDate(to) ?? undefined}
   onChange={(date, error) => { if (!error) onChange(date?.format(dateFormat) ?? '', to); }}/>
  <DateInput label={t('to')} value={parseDate(to)} minDate={parseDate(from) ?? undefined}
   onChange={(date, error) => { if (!error) onChange(from, date?.format(dateFormat) ?? ''); }}/>
 </Stack>;
}
export function Confirmation({ open, title, children, onConfirm, onClose, busy }: { open: boolean; title: string; children: ReactNode; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
 const {t} = useLocale();
 const authText = useAuthText();
 const id = useId();
 return <Dialog open={open} onClose={busy ? undefined : onClose} aria-labelledby={id} aria-describedby={id + '-description'}>
  <ModalHeader id={id} title={title} description={authText('modalDefaultDescription')} closeDisabled={busy} onClose={onClose}/>
  <DialogContent>{children}</DialogContent>
  <DialogActions><Button disabled={busy} onClick={onClose}>{t("cancel")}</Button><Button disabled={busy} onClick={onConfirm}>{t("confirm")}</Button></DialogActions>
 </Dialog>;
}
export function PaginatedTable({ headers, rows, count, page, onPage }: { headers: string[]; rows: { key: string; cells: ReactNode[] }[]; count: number; page: number; onPage: (page: number) => void }) { return <div style={{ overflowX: 'auto' }}><Table><TableHead><TableRow>{headers.map(h => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead><TableBody>{rows.map(r => <TableRow key={r.key}>{r.cells.map((cell, i) => <TableCell key={i}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table><RequestState empty={!rows.length} /><TablePagination component="div" count={count} page={page} rowsPerPage={25} rowsPerPageOptions={[25]} onPageChange={(_, value) => onPage(value)} /></div>; }
export function Receipt({ reference, children }: { reference: string; children: ReactNode }) { return <article className="receipt"><h2>EMS</h2><p><bdi>{reference}</bdi></p>{children}</article>; }
