import { useState, type ReactNode } from 'react';
import { Alert, Button, Chip, Stack, Typography } from '@mui/material';
import { AddRounded, StorefrontOutlined } from '@mui/icons-material';
import { FinanceSummary } from '../shared/FinanceSummary';
import { request } from '../../api/client';
import type { ExchangeData, RateData, ReceiptData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { RequestState } from '../shared/Contracts';
import { WorkspaceTable } from '../shared/WorkspaceTable';
import { ActionDialog, Edit, WorkspaceField } from '../shared/WorkspaceForms';
import { FinancialPosting } from '../shared/FinancialPosting';
import type { RecordOption } from '../shared/RecordPicker';
import { TableFilters, type FilterField } from '../shared/TableFilters';
import { normalizeDigits } from '../shared/financeValues';
import { useResource } from '../shared/useResource';
import { QuoteFigures } from './ExchangeReceipt';
import { ReferenceField, type Choice } from './ExchangeFields';

export function Rates({ shopName, shopId, currencies, canEdit, canRead }: {
  shopName: string; shopId: number; currencies?: Choice[]; canEdit: boolean; canRead: boolean;
}) {
  const t = useAuthText();
  const { locale } = useLocale();
  const [revision, setRevision] = useState(0);
  const [base, setBase] = useState('');
  const [quote, setQuote] = useState('');
  const path = '/rates?shop_id=' + shopId;
  const rates = useResource<RateData[]>(canRead ? path : '', revision, true);
  const editor = canEdit && <ActionDialog primary icon={<AddRounded/>} title={t('addRate')} description={t('pairHint')}>
    <Edit title={t('saveChanges')} done={() => setRevision(n => n + 1)} save={async form => {
      if (!base || !quote || base === quote) throw Error(t('distinctPair'));
      const rate = (key: string) => normalizeDigits(String(form.get(key) ?? '').trim()).replace('٫', '.');
      await request(path, { method: 'POST', body: JSON.stringify({
        base_currency_id: Number(base), quote_currency_id: Number(quote),
        buying_rate: rate('buy'), selling_rate: rate('sell'),
      }) });
    }}>
      <ReferenceField name="base" label={t('baseCurrency')} choices={currencies} value={base} change={setBase}/>
      <ReferenceField name="quote" label={t('quoteCurrency')} choices={currencies} value={quote} change={setQuote}/>
      <WorkspaceField required name="buy" label={t('buyRate')}/><WorkspaceField required name="sell" label={t('sellRate')}/>
    </Edit>
  </ActionDialog>;
  return <WorkspaceTable<RateData> hideSearch label={t('rateHistory')} rows={rates?.data}
    facets={(['base_currency', 'quote_currency'] as const).map(key => ({
      key, type: 'select', label: t(key === 'base_currency' ? 'baseCurrency' : 'quoteCurrency'), allLabel: t('financeAll'),
      options: Array.from(new Set(rates?.data?.map(row => row[key]))).sort().map(code => ({ value: code, label: code })),
      matches: (row: RateData, value: string) => row[key] === value,
    }))}
    fallback={canRead && (rates?.error ? <Alert severity="error" action={<Button onClick={() => setRevision(n => n+1)}>{t('retry')}</Button>}>{rates.error}</Alert> : <RequestState loading/>)}
    renderHeader={(_, advanced) => <Stack spacing={2}>
      <FinanceSummary label={t('workingShop')} name={shopName} icon={<StorefrontOutlined/>}
        details={rates?.data && <Chip size="small" variant="outlined" sx={{ mt: .75 }} label={t('rateHistory') + ' · ' + rates.data.length}/>}
        action={<>{advanced}{editor}</>}/>
      <Typography variant="body2" color="text.secondary">{t('pairHint')}</Typography>
    </Stack>}
    columns={[
      { field: 'created_at', headerName: t('financeDay'), minWidth: 160, flex: 1, valueFormatter: value => new Date(value).toLocaleString(locale, { timeZone: 'Asia/Kabul' }) },
      { field: 'base_currency', headerName: t('baseCurrency'), flex: 1, minWidth: 110 },
      { field: 'quote_currency', headerName: t('quoteCurrency'), flex: 1, minWidth: 110 },
      { field: 'buying_rate', headerName: t('buyRate'), flex: 1, minWidth: 110 },
      { field: 'selling_rate', headerName: t('sellRate'), flex: 1, minWidth: 110 },
      { field: 'user_id', headerName: t('financeActor'), minWidth: 115 },
    ]}/>;
}

export function TradeHistory({ createAction, shopName, shopId, owner, revision, refresh, showReceipt, openFilters, cashiers, customers, currencies }: {
  shopName: string; shopId: number; owner: boolean; revision: number; refresh: () => void;
  createAction: ReactNode; openFilters: () => void;
  cashiers?: RecordOption[]; customers?: RecordOption[]; currencies?: RecordOption[];
  showReceipt: (receipt: ReceiptData) => void;
}) {
  const t = useAuthText();
  const { locale, t: ui } = useLocale();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [pagination, setPagination] = useState({ page: 0, pageSize: 10 });
  const { page, pageSize } = pagination;
  const query = new URLSearchParams({ shop_id: String(shopId), offset: String(page * pageSize), limit: String(pageSize + 1) });
  for (const [key, value] of Object.entries(filters)) if (value.trim()) query.set(key, value.trim());
  const history = useResource<ExchangeData[]>('/exchanges?' + query, revision);
  const [error, setError] = useState('');
  const [reversal, setReversal] = useState<{ row: ExchangeData; reason: string }>();
  const recordFilter = (key: string, label: string, options?: RecordOption[]): FilterField => ({
    key, label, type: 'select', options: options ?? [], allLabel: t('financeAll'), allowNumericId: true,
  });
  const path = (row: ExchangeData, action: string) => '/exchanges/' + row.uuid + '/' + action + '?shop_id=' + shopId;
  return <>
    {error && <Alert severity="error">{error}</Alert>}
    <WorkspaceTable label={t('tradeHistory')} rows={history?.data?.slice(0, pageSize)} serverPagination={{ model: pagination, onChange: setPagination, hasNextPage: (history?.data?.length ?? 0) > pageSize }} hideSearch
      renderHeader={() => <FinanceSummary label={t('workingShop')} name={shopName} icon={<StorefrontOutlined/>}
        details={history?.data && <Chip size="small" variant="outlined" sx={{ mt: .75 }}
          label={t('tradeHistory') + ' · ' + (page * pageSize + Math.min(pageSize, history.data.length)) + (history.data.length > pageSize ? '+' : '')}/>}
        action={<><TableFilters advanced showActive onOpen={openFilters} label={t('tradeHistory')} values={filters} onChange={values => { setFilters(values); setPagination(current => ({ ...current, page: 0 })); }}
        fields={[{ key: 'reference', type: 'search', label: t('tradeRef') },
          recordFilter('cashier_id', t('financeActor'), cashiers),
          recordFilter('contact_id', t('customer'), customers),
          recordFilter('currency_id', t('financeCurrency'), currencies),
          { key: 'date_from', type: 'date', label: ui('from') }, { key: 'date_to', type: 'date', label: ui('to') }]}/>{createAction}</>}/>}
      fallback={history?.error ? <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>{history.error}</Alert> : <RequestState loading/>}
      columns={[
        { field: 'reference', headerName: t('tradeRef'), minWidth: 220, flex: 1 },
        { field: 'date', headerName: t('financeDay'), minWidth: 145, valueGetter: (_, row) => new Date(row.receipt.created_at).toLocaleDateString(locale, { timeZone: 'Asia/Kabul' }) },
        { field: 'customer', headerName: t('customer'), minWidth: 130, valueGetter: (_, row) => row.receipt.customer_name ?? t('walkIn') },
        { field: 'amount', headerName: t('baseAmount'), minWidth: 130, valueGetter: (_, row) => row.receipt.values.amount + ' ' + row.receipt.values.base_currency },
        { field: 'reversal_entry_id', headerName: t('reversedEntry'), minWidth: 110, valueFormatter: value => value ?? '—' },
        { field: 'actions', headerName: t('financeActions'), minWidth: owner ? 280 : 150, sortable: false,
          renderCell: ({ row }) => <>
            <Button onClick={async () => {
              setError('');
              try { showReceipt(await request<ReceiptData>(path(row, 'receipt'))); }
              catch (failure) { setError((failure as Error).message); }
            }}>{t('tradeReceipt')}</Button>
            {owner && !row.reversal_entry_id && <ActionDialog destructive title={t('reverseTrade')} description={t('reverseHint')}>
              <Edit title={t('financeReview')} save={async form => {
                setReversal({ row, reason: String(form.get('reason')).trim() });
              }}>
                <Typography>{row.reference}</Typography>
                <WorkspaceField required maxLength={500} label={t('financeReason')} name="reason"/>
              </Edit>
            </ActionDialog>}
          </> },
      ]}/>
    {reversal && <FinancialPosting path={path(reversal.row, 'reverse')} payload={{ reason: reversal.reason, owner_approved: true }}
      title={t('reverseTrade')} description={t('reverseHint')} close={() => setReversal(undefined)}
      posted={() => { setReversal(undefined); refresh(); }}>
      <Typography sx={{ overflowWrap: 'anywhere' }}>{reversal.row.reference}</Typography>
      <QuoteFigures quote={reversal.row.receipt.values}/><Typography>{reversal.reason}</Typography>
    </FinancialPosting>}
  </>;
}
