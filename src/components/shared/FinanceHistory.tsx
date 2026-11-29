import { createPortal } from 'react-dom';
import { useState } from 'react';
import {
 Alert, Box, Button, DialogActions, DialogContent, Stack, Table, TableBody, TableCell,
 TableContainer, TableHead, TableRow,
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
        <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
         <Table size="small" aria-label={t('financeEntry') + ' ' + row.id} sx={{
          tableLayout: 'fixed',
          '& .MuiTableCell-root': { px: { xs: .5, sm: 1.5 }, py: 1.25, overflowWrap: 'anywhere', borderColor: 'divider' },
          '& .MuiTableCell-head': { bgcolor: 'action.hover', fontSize: '0.8125rem', fontWeight: 600 },
          '& tbody tr:last-of-type > *': { borderBottom: 0 },
         }}>
          <TableHead>
           <TableRow>
            <TableCell scope="col" sx={{ width: { xs: '22%', sm: '29%' } }}>{t('financeAccount')}</TableCell>
            <TableCell scope="col" sx={{ width: { xs: '16%', sm: '17%' } }}>{t('financeCurrency')}</TableCell>
            <TableCell scope="col" sx={{ width: { xs: '31%', sm: '27%' }, textAlign: 'end' }}>{t('financeAmount')}</TableCell>
            <TableCell scope="col" sx={{ width: { xs: '31%', sm: '27%' }, textAlign: 'end' }}>{t('financeBook')}</TableCell>
           </TableRow>
          </TableHead>
          <TableBody sx={{
           fontVariantNumeric: 'tabular-nums',
           '& .MuiTableCell-root': { fontSize: { xs: '0.8125rem', sm: '0.875rem' } },
          }}>
           {row.lines.map((line, index) => <TableRow key={line.account_id + '-' + index}>
            <TableCell component="th" scope="row"><bdi>{line.account_code}</bdi></TableCell>
            <TableCell><bdi>{line.currency}</bdi></TableCell>
            <TableCell sx={{ textAlign: 'end' }}><bdi dir="ltr">{line.amount}</bdi></TableCell>
            <TableCell sx={{ textAlign: 'end' }}><bdi dir="ltr">{line.book_afn}</bdi></TableCell>
           </TableRow>)}
          </TableBody>
         </Table>
        </TableContainer>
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
  {(page > 0 || (entries?.data?.length ?? 0) > pageSize) && <Stack component="nav" aria-label={label} direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
   <Button disabled={page === 0} onClick={() => setPage(value => value - 1)}>{t('financePrevious')}</Button>
   <Button disabled={(entries?.data?.length ?? 0) <= pageSize} onClick={() => setPage(value => value + 1)}>{t('financeNext')}</Button>
  </Stack>}
 </Stack>;
}
