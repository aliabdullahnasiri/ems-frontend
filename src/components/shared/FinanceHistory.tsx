import { createPortal } from 'react-dom';
import { useState } from 'react';
import { Alert, Box, Button, DialogContent, Stack, Typography } from '@mui/material';
import { ReceiptLongOutlined } from '@mui/icons-material';
import type { CurrencyData, EntryData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { CopyableUuid } from './CopyableUuid';
import { RequestState } from './Contracts';
import { TableFilters, type FilterField } from './TableFilters';
import { useResource } from './useResource';
import { ActionDialog, Edit, WorkspaceField } from './WorkspaceForms';
import { WorkspaceTable } from './WorkspaceTable';

const pageSize = 25;

export function FinanceHistory({ path, shopId, currencies, revision, reverse, reversed, filterTarget }: {
 filterTarget?: HTMLElement | null;
 path: string; shopId: number; currencies: CurrencyData[]; revision: number;
 reverse?: (entry: EntryData, reason: string) => void; reversed: ReadonlySet<number>;
}) {
 const t = useAuthText();
 const { locale } = useLocale();
 const [filter, setFilter] = useState<Record<string, string>>({});
 const [page, setPage] = useState(0);
 const [retry, setRetry] = useState(0);
 const label = t(path === '/ledger/entries' ? 'financeHistory' : 'financeMovements');
 const query = new URLSearchParams({ shop_id: String(shopId), offset: String(page * pageSize), limit: String(pageSize + 1) });
 if (filter.day) query.set('day', filter.day);
 if (filter.currency) query.set('currency_id', filter.currency);
 const entries = useResource<EntryData[]>(path + '?' + query, revision + retry);
 const rows = entries?.data?.slice(0, pageSize);
 const linked = new Set(entries?.data?.map(entry => entry.reversal_of_id));
 const timestamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kabul' });
 const description = (entry: EntryData) => entry.reversal_of_id !== null
  ? t('financeReversalOf').replace('{id}', String(entry.reversal_of_id))
  : entry.action === 'opening_balance:create' ? t('financeOpeningEntry') : entry.action;
 return <Stack spacing={2}>
  <WorkspaceTable label={label} rows={rows} externalPageSize={pageSize}
   fallback={entries?.error ? <Alert severity="error" action={<Button color="inherit" onClick={() => setRetry(value => value + 1)}>{t('retry')}</Button>}>{entries.error}</Alert> : <RequestState loading/>}
   renderHeader={() => {
    const filters = <TableFilters advanced label={label} values={filter}
    onChange={values => { setFilter(values); setPage(0); }}
    fields={[
     { key: 'day', type: 'date', label: t('financeDay') },
     ...(currencies.length ? [{
      key: 'currency', type: 'select', label: t('financeCurrency'), allLabel: t('financeAll'),
      options: currencies.map(currency => ({ value: String(currency.id), label: currency.code })),
     } satisfies FilterField] : []),
    ]}/>;
    return filterTarget ? createPortal(filters, filterTarget) : filterTarget === undefined ? filters : null;
   }}
   columns={[
    { field: 'uuid', headerName: 'UUID', minWidth: 175,
     renderCell: ({ row, tabIndex }) => <CopyableUuid uuid={row.uuid} tabIndex={tabIndex}/> },
    { field: 'id', headerName: t('financeEntry'), width: 95, sortable: false, renderCell: ({ value }) => <bdi>#{value}</bdi> },
    { field: 'action', headerName: t('financeActions'), minWidth: 160, flex: 1, sortable: false, valueGetter: (_, row) => description(row) },
    { field: 'created_at', headerName: t('financeDay'), minWidth: 165, flex: 1, sortable: false,
     valueFormatter: (value: string) => Number.isFinite(Date.parse(value)) ? timestamp.format(new Date(value)) : value },
    { field: 'actions', headerName: t('financeDetails'), width: 90, sortable: false,
     renderCell: ({ row, tabIndex }) => <ActionDialog compact tabIndex={tabIndex} title={t('financeEntry') + ' #' + row.id} icon={<ReceiptLongOutlined/>}>
      <DialogContent>
       <Stack spacing={2} sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1">{description(row)}</Typography>
        <Typography variant="body2">{t('financeActor')} <bdi>{row.user_id}</bdi></Typography>
        <Typography variant="body2" dir="auto" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{row.reason}</Typography>
        <WorkspaceTable label={t('financeEntry') + ' ' + row.id} renderHeader={() => null}
         rows={row.lines.map((line, index) => ({ ...line, uuid: String(index) }))} columns={[
          { field: 'account_code', headerName: t('financeAccount'), minWidth: 110, flex: 1 },
          { field: 'currency', headerName: t('financeCurrency'), width: 90 },
          { field: 'amount', headerName: t('financeAmount'), minWidth: 115, flex: 1, sortable: false },
          { field: 'book_afn', headerName: t('financeBook'), minWidth: 120, flex: 1, sortable: false },
         ]}/>
        {reverse && row.action === 'opening_balance:create' && row.reversal_of_id === null && !linked.has(row.id) && !reversed.has(row.id) &&
         <Box><ActionDialog title={t('financeReverse')} destructive>
          <Edit title={t('financeReview')} save={async form => reverse(row, String(form.get('reason')).trim())}>
           <WorkspaceField name="reason" label={t('financeReason')} required multiline maxLength={500}/>
          </Edit>
         </ActionDialog></Box>}
       </Stack>
      </DialogContent>
     </ActionDialog> },
   ]}/>
  {(page > 0 || (entries?.data?.length ?? 0) > pageSize) && <Stack component="nav" aria-label={label} direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
   <Button disabled={page === 0} onClick={() => setPage(value => value - 1)}>{t('financePrevious')}</Button>
   <Button disabled={(entries?.data?.length ?? 0) <= pageSize} onClick={() => setPage(value => value + 1)}>{t('financeNext')}</Button>
  </Stack>}
 </Stack>;
}
