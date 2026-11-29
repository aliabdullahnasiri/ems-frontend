import { createPortal } from 'react-dom';
import { useState } from 'react';
import {
 Alert, Box, Button, DialogActions, DialogContent, Stack,
} from '@mui/material';
import { ReceiptLongOutlined } from '@mui/icons-material';
import type { CurrencyData, EntryData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { CopyableUuid } from './CopyableUuid';
import { RequestState } from './Contracts';
import { FinanceSummary } from './FinanceSummary';
import { TableFilters, type FilterField } from './TableFilters';
import { useResource } from './useResource';
import { ActionDialog, Edit, WorkspaceField } from './WorkspaceForms';
import { WorkspaceTable } from './WorkspaceTable';



export function FinanceHistory({ path, shopId, currencies, revision, reverse, reversed, filterTarget }: {
 filterTarget?: HTMLElement | null;
 path: string; shopId: number; currencies: CurrencyData[]; revision: number;
 reverse?: (entry: EntryData, reason: string) => void; reversed: ReadonlySet<number>;
}) {
 const t = useAuthText();
 const { locale } = useLocale();
 const [filter, setFilter] = useState<Record<string, string>>({});
 const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });
  const { page, pageSize } = pagination;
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
  <WorkspaceTable label={label} rows={rows} serverPagination={{ model: pagination, onChange: setPagination, hasNextPage: (entries?.data?.length ?? 0) > pageSize }}
   fallback={entries?.error ? <Alert severity="error" action={<Button color="inherit" onClick={() => setRetry(value => value + 1)}>{t('retry')}</Button>}>{entries.error}</Alert> : <RequestState loading/>}
   renderHeader={() => {
    const filters = <TableFilters advanced label={label} values={filter}
    onChange={values => { setFilter(values); setPagination(current => ({ ...current, page: 0 })); }}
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
     renderCell: ({ row, tabIndex }) => <ActionDialog compact tabIndex={tabIndex} title={t('financeEntry') + ' #' + row.id}
      icon={<ReceiptLongOutlined/>}>
      <DialogContent sx={{ px: { xs: 1, sm: 3 }, pt: 1 }}>
       <Stack spacing={2}>
        <FinanceSummary inline heading="h3" name={description(row)} icon={<ReceiptLongOutlined fontSize="small"/>}
         details={<Box component="dl" sx={theme => ({
          display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', rowGap: .5,
          columnGap: 1.5, m: 0, minWidth: 0, flex: { xs: '1 0 100%', sm: '1 1 0%' },
          typography: 'body2', fontSize: '0.8125rem',
          '& > div': {
           display: 'flex', alignItems: 'baseline', gap: .75, minWidth: 0,
           borderInlineStart: { sm: '1px solid ' + theme.palette.divider },
           paddingInlineStart: { sm: theme.spacing(1.5) },
          },
          '& dt': { color: 'text.secondary', flexShrink: 0 },
          '& dd': { m: 0, minWidth: 0, overflowWrap: 'anywhere' },
         })}>
          <Box>
           <dt>{t('financeActor')}</dt>
           <dd><bdi dir="ltr" style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>#{row.user_id}</bdi></dd>
          </Box>
          {row.reason && <Box sx={{ flex: '1 1 9ch' }}>
           <dt>{t('financeReason')}</dt>
           <dd><bdi dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{row.reason}</bdi></dd>
          </Box>}
         </Box>}/>
        <WorkspaceTable compact label={t('financeEntry') + ' ' + row.id}
          rows={row.lines.map((line, index) => ({ ...line, uuid: row.uuid + ':' + index }))}
          columns={[
            { field: 'account_code', headerName: t('financeAccount'), minWidth: 140, flex: 1 },
            { field: 'currency', headerName: t('financeCurrency'), minWidth: 90, flex: 1 },
            { field: 'amount', headerName: t('financeAmount'), type: 'number', minWidth: 115, flex: 1,
              renderCell: ({ value }) => <bdi dir="ltr">{value}</bdi> },
            { field: 'book_afn', headerName: t('financeBook'), type: 'number', minWidth: 145, flex: 1,
              renderCell: ({ value }) => <bdi dir="ltr">{value}</bdi> },
          ]}/>
       </Stack>
      </DialogContent>
      {reverse && row.action === 'opening_balance:create' && row.reversal_of_id === null && !linked.has(row.id) && !reversed.has(row.id) &&
       <DialogActions sx={{ px: 3, py: 2, borderTop: 1, borderColor: 'divider' }}>
        <ActionDialog title={t('financeReverse')} destructive>
         <Edit title={t('financeReview')} save={async form => reverse(row, String(form.get('reason')).trim())}>
          <WorkspaceField name="reason" label={t('financeReason')} required multiline maxLength={500}/>
         </Edit>
        </ActionDialog>
       </DialogActions>}
     </ActionDialog> },
   ]}/>
 </Stack>;
}
