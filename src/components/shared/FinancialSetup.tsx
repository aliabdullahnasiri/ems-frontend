import { Link } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import {
 Alert, Box, Button, Chip, DialogContent, Divider, MenuItem, Stack, Typography,
} from '@mui/material';
import { AddRounded, CurrencyExchangeOutlined, EditOutlined, PointOfSaleOutlined, ReceiptLongOutlined, StorefrontOutlined, ToggleOffOutlined, ToggleOnOutlined } from '@mui/icons-material';
import { toast } from 'sonner';
import { ApiError, request } from '../../api/client';
import type {
 CashboxCreateRequest, CashboxData, CashboxUpdateRequest, CurrencyCreateRequest,
 CurrencyData, CurrencyUpdateRequest, EntryData, OpeningBalanceRequest, ReversalRequest,
} from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { CopyableUuid } from './CopyableUuid';
import { RequestState } from './Contracts';
import { FinanceHistory } from './FinanceHistory';
import { FinancialPosting } from './FinancialPosting';
import { normalizeDigits, positiveDecimal } from './financeValues';
import { useResource } from './useResource';
import { WorkspaceTable } from './WorkspaceTable';
import { ActionDialog, Edit, WorkspaceField } from './WorkspaceForms';

import type { FinanceShop } from './ShopSettings';

export type FinanceSectionName = 'currencies' | 'cashboxes' | 'ledger';

const value = (form: FormData, name: string) => String(form.get(name) ?? '');
const write = (path: string, method: 'POST' | 'PATCH', body: unknown) =>
 request(path, { method, body: JSON.stringify(body) });
const shopPath = (path: string, id: number) => path + '?shop_id=' + id;

function FinanceSection({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
 return <Stack component="section" spacing={2}>
  {(title || actions) && <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
   {title && <Typography component="h2" variant="h6">{title}</Typography>}{actions}
  </Stack>}
  {children}
 </Stack>;
}

function FinanceSummary({ label, name, icon, details, action }: {
 label: string; name: string; icon: ReactNode; details?: ReactNode; action?: ReactNode;
}) {
 const { direction } = useLocale();
 return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}
  sx={{ p: 2, borderRadius: '24px', bgcolor: 'action.hover', alignItems: { sm: 'center' } }}>
  <Stack direction="row" spacing={1.5} sx={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
   <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0,
    borderRadius: '14px', bgcolor: 'background.paper', color: 'primary.main' }}>{icon}</Box>
   <Box dir={direction} sx={{ minWidth: 0, textAlign: 'start' }}>
    <Typography variant="body2" color="text.secondary">{label}</Typography>
    <Typography component="h2" variant="h6" dir={direction} sx={{ overflowWrap: 'anywhere', textAlign: 'start' }}><bdi dir="auto">{name}</bdi></Typography>
    {details}
   </Box>
  </Stack>
  {action && <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>{action}</Stack>}
 </Stack>;
}

export function FinancialSetup({ section, shop, grants, owner, organizationName }: {
 section: FinanceSectionName;
 organizationName?: string;
 shop?: FinanceShop; grants: string[]; owner: boolean;
}) {
 const t = useAuthText();
 const [revision, setRevision] = useState(0);
 const refresh = () => setRevision(value => value + 1);
 const can = (permission: string) => grants.includes(permission);
 const currencies = useResource<CurrencyData[]>(can('settings:read') ? '/currencies' : '', revision, true);
 return <Stack spacing={3} divider={<Divider/>}>
  {section === 'currencies' && <WorkspaceTable hideSearch label={t('financeCurrencies')} rows={currencies?.data}
   facets={[{ key: 'status', type: 'select', label: t('statusLabel'), allLabel: t('allTableStatuses'),
    options: [{ value: 'active', label: t('activeLabel') }, { value: 'inactive', label: t('inactiveLabel') }],
    matches: (row, status) => row.is_active === (status === 'active'),
   }]}
   fallback={currencies?.error ? <Alert severity="error" action={<Button color="inherit" onClick={refresh}>{t('retry')}</Button>}>{currencies.error}</Alert> : <RequestState loading/>}
   renderHeader={(_, advanced) => <Stack spacing={2}>
    <FinanceSummary label={t('organization')} name={organizationName || t('financeCurrencies')} icon={<CurrencyExchangeOutlined/>}
     details={currencies?.data && <Chip size="small" variant="outlined" sx={{ mt: .75 }}
      label={t('financeCurrencies') + ' · ' + currencies.data.length}/>}
     action={<>{advanced}{can('settings:update') && <ActionDialog title={t('financeAddCurrency')} icon={<AddRounded/>} primary>
     <Edit title={t('saveChanges')} done={refresh} save={async form => {
      const code = value(form, 'code').trim().toUpperCase();
      const digits = normalizeDigits(value(form, 'precision'));
      if (!/^[A-Z]{3}$/.test(code) || !/^[0-8]$/.test(digits) || (code === 'AFN' && digits !== '2')) {
       throw new ApiError(422, t('financeInvalidCode'));
      }
      await write('/currencies', 'POST', { code, precision: Number(digits) } satisfies CurrencyCreateRequest);
     }}>
      <WorkspaceField name="code" label={t('financeCode')} required maxLength={3} placeholder="AFN, USD, PKR, IRR, IRT"/>
      <WorkspaceField name="precision" label={t('financePrecision')} required maxLength={1} defaultValue="2"/>
      <Typography variant="body2" color="text.secondary">{t('financeUnits')}</Typography>
     </Edit>
    </ActionDialog>}</>}/>
    <Typography variant="body2" color="text.secondary">{t('financeUnits')}</Typography>
   </Stack>}
   columns={[
    { field: 'uuid', headerName: 'UUID', minWidth: 175, flex: 1,
     renderCell: ({ row, tabIndex }) => <CopyableUuid uuid={row.uuid} tabIndex={tabIndex}/> },
    { field: 'code', headerName: t('financeCode'), flex: 1, minWidth: 125 },
    { field: 'precision', type: 'number', headerName: t('financePrecision'), flex: 1, minWidth: 120 },
    { field: 'status', headerName: t('statusLabel'), flex: 1, minWidth: 115,
     valueGetter: (_, row) => t(row.is_active ? 'activeLabel' : 'inactiveLabel'),
     renderCell: ({ value }) => <Chip size="small" variant="outlined" label={value}/> },
    ...(can('settings:update') ? [{
     field: 'actions', headerName: t('financeActions'), width: 88, sortable: false, filterable: false,
     renderCell: ({ row, tabIndex }: { row: CurrencyData; tabIndex: number }) =>
      <ActionDialog compact tabIndex={tabIndex} title={t(row.is_active ? 'financeDeactivate' : 'financeActivate')}
       icon={row.is_active ? <ToggleOffOutlined/> : <ToggleOnOutlined/>} destructive={row.is_active}>
       <Edit title={t('confirmAction')} done={refresh} save={() => write('/currencies/' + row.uuid, 'PATCH', { is_active: !row.is_active } satisfies CurrencyUpdateRequest)}>
        <Typography><bdi>{row.code}</bdi></Typography>
       </Edit>
      </ActionDialog>,
    }] : []),
   ]}/>}
  {section !== 'currencies' && (!shop ? <Box component="section" sx={{
   display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2,
   flexDirection: { xs: 'column', sm: 'row' }, p: { xs: 2, sm: 2.5 },
   border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: 'action.hover',
  }}>
   <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0,
    borderRadius: '12px', bgcolor: 'background.paper', color: 'primary.main' }}>
    <StorefrontOutlined/>
   </Box>
   <Box sx={{ flex: 1, minWidth: 0 }}>
    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
     {t('financeShopRequired')}
    </Typography>
    <Typography variant="body2" color="text.secondary">
     {t('chooseWorkingShop')}
    </Typography>
   </Box>
   <Button component={Link} to="/organizations?section=shops" variant="contained" sx={{ flexShrink: 0 }}>
    {t('shopsNav')}
   </Button>
  </Box> :
   <ShopFinance key={shop.uuid} section={section} shop={shop} grants={grants} owner={owner} currencies={currencies?.data ?? []}/>)}
 </Stack>;
}

function ShopFinance({ section, shop, grants, owner, currencies }: {
 section: FinanceSectionName;
 shop: FinanceShop; grants: string[]; owner: boolean; currencies: CurrencyData[];
}) {
 const t = useAuthText();
 const { direction } = useLocale();
 const [revision, setRevision] = useState(0);
 const [filterTarget, setFilterTarget] = useState<HTMLDivElement | null>(null);
 const [reversed, setReversed] = useState<Set<number>>(new Set());
 const [review, setReview] = useState<{
  path: string; payload: OpeningBalanceRequest | ReversalRequest; details: ReactNode; title: string;
 }>();
 const refresh = () => setRevision(value => value + 1);
 const canReadBoxes = section !== 'ledger' && grants.includes('cashbox:read');
 const canManage = section !== 'ledger' && grants.includes('cashbox:manage');
 const canPost = owner && grants.includes('opening_balance:create');
 const canReadLedger = section !== 'cashboxes' && grants.includes('report:read');
 const endpoint = shopPath('/cashboxes', shop.id);
 const boxes = useResource<CashboxData[]>(canReadBoxes ? endpoint : '', revision, true);
 const activeBoxes = boxes?.data?.filter(box => box.is_active) ?? [];
 const activeCurrencies = currencies.filter(currency => currency.is_active);

 function opening(form: FormData) {
  if (!canPost) return;
  const box = activeBoxes.find(box => String(box.id) === value(form, 'cashbox_id'));
  const currency = activeCurrencies.find(currency => String(currency.id) === value(form, 'currency_id'));
  if (!box || !currency) throw new ApiError(422, t('requiredField'));
  const amount = positiveDecimal(value(form, 'amount'), currency.precision);
  const book = currency.code === 'AFN' ? amount : positiveDecimal(value(form, 'book_afn'), 2);
  const error = (count: number) => t('financeDecimal').replace('{count}', String(count));
  if (!amount || !book) throw new ApiError(422, !amount ? error(currency.precision) : error(2), {
   ...(!amount ? { amount: error(currency.precision) } : {}), ...(!book && currency.code !== 'AFN' ? { book_afn: error(2) } : {}),
  });
  const reason = value(form, 'reason').trim();
  setReview({
   path: shopPath('/opening-balances', shop.id),
   title: t('financeOpening'),
   payload: { cashbox_id: box.id, currency_id: currency.id, amount, book_afn: book, reason, owner_approved: true },
   details: <>
    <Typography variant="body2" color="text.secondary">{t('financeOpeningHelp')}</Typography>
    <Typography dir={direction} sx={{ overflowWrap: 'anywhere', textAlign: 'start' }}><bdi dir="auto">{shop.name} · {box.name}</bdi></Typography>
    <Typography>{t('financePhysical')} <bdi>{amount} {currency.code}</bdi></Typography>
    <Typography>{t('financeBook')} <bdi>{book} AFN</bdi></Typography>
    <Typography dir="auto" sx={{ overflowWrap: 'anywhere' }}>{reason}</Typography>
   </>,
  });
 }

 function reverse(entry: EntryData, reason: string) {
  setReview({
   path: shopPath('/opening-balances/' + entry.uuid + '/reverse', shop.id),
   title: t('financeReverse'),
   payload: { reason },
   details: <>
    <Typography variant="body2" color="text.secondary">{t('financeReversalHelp')}</Typography>
    <Typography>{shop.name} · {t('financeReversalOf').replace('{id}', String(entry.id))}</Typography>
    {entry.lines.filter(line => line.kind === 'cash').map(line => <Typography key={line.account_id}>
     {t('financeAmount')} <bdi>{line.amount} {line.currency}</bdi> · {t('financeBook')} <bdi>{line.book_afn} AFN</bdi>
    </Typography>)}
    <Typography dir="auto" sx={{ overflowWrap: 'anywhere' }}>{reason}</Typography>
   </>,
  });
 }

 return <Stack spacing={3} divider={<Divider/>}>
  <FinanceSummary label={t('financeShop')} name={shop.name}
   icon={section === 'ledger' ? <ReceiptLongOutlined/> : <StorefrontOutlined/>}
   details={section === 'ledger'
    ? <Typography variant="body2" color="text.secondary">{t('financeLedgerSummary')}</Typography>
    : boxes?.data && <Stack direction="row" sx={{ mt: .75, gap: .75, flexWrap: 'wrap' }}>
     <Chip size="small" variant="outlined" label={t('financeCashboxes') + ' · ' + boxes.data.length}/>
     <Chip size="small" variant="outlined" label={t('activeLabel') + ' · ' + activeBoxes.length}/>
    </Stack>}
   action={<>{canReadLedger && <Box ref={setFilterTarget} sx={{ display: 'contents' }}/>}{canManage && <ActionDialog title={t('financeAddCashbox')} icon={<AddRounded/>} primary>
    <Edit title={t('saveChanges')} done={refresh} save={form => write(endpoint, 'POST', { name: value(form, 'name').trim() } satisfies CashboxCreateRequest)}>
     <WorkspaceField name="name" label={t('nameLabel')} required maxLength={150}/>
    </Edit>
   </ActionDialog>}
   {canPost && activeBoxes.length > 0 && activeCurrencies.length > 0 &&
    <ActionDialog title={t('financeOpening')} primary><OpeningForm boxes={activeBoxes} currencies={activeCurrencies} review={opening}/></ActionDialog>}
   </>}
  />
  {canReadBoxes && <FinanceSection>
   <RequestState loading={!boxes}/>
   {boxes?.error && <Alert severity="error" action={<Button color="inherit" onClick={refresh}>{t('retry')}</Button>}>{boxes.error}</Alert>}
   {boxes?.data?.length === 0 && <Alert severity="info">{t(canManage ? 'financeCashboxStart' : 'financeCashboxEmpty')}</Alert>}
   {!!boxes?.data?.length && <Box sx={{ display: 'grid', gridTemplateColumns: {
    xs: 'minmax(0, 1fr)', md: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))',
   }, gap: 2 }}>
    {boxes.data.map(box => {
     const postedCurrencies = new Set(box.balances.map(balance => balance.currency));
     const balances = [...box.balances, ...currencies.filter(currency => !postedCurrencies.has(currency.code)).map(currency => ({
      currency: currency.code, amount: currency.precision ? '0.' + '0'.repeat(currency.precision) : '0', book_afn: '0.00',
     }))];
     return <Stack component="article" key={box.uuid} spacing={2}
      sx={{ border: 1, borderColor: 'divider', borderRadius: '20px', p: 2, minWidth: 0 }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
       <Box sx={{ p: 1, display: 'flex', borderRadius: '12px', bgcolor: 'action.hover', color: 'primary.main' }}>
        <PointOfSaleOutlined/>
       </Box>
       <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h3" variant="h6" dir={direction} sx={{ overflowWrap: 'anywhere', textAlign: 'start' }}><bdi dir="auto">{box.name}</bdi></Typography>
        <Stack direction="row" sx={{ gap: .75, flexWrap: 'wrap', alignItems: 'center' }}>
         <CopyableUuid uuid={box.uuid} variant="badge"/>
         <Chip size="small" variant="outlined" label={t(box.is_active ? 'activeLabel' : 'inactiveLabel')}/>
        </Stack>
       </Box>
       {canManage && <ActionDialog compact title={t('financeEditCashbox')} icon={<EditOutlined/>}>
        <Edit title={t('saveChanges')} done={refresh} save={form => write(shopPath('/cashboxes/' + box.uuid, shop.id), 'PATCH', {
         name: value(form, 'name').trim(), is_active: value(form, 'is_active') === 'active',
        } satisfies CashboxUpdateRequest)}>
         <WorkspaceField name="name" label={t('nameLabel')} required maxLength={150} defaultValue={box.name}/>
         <WorkspaceField name="is_active" select label={t('statusLabel')} defaultValue={box.is_active ? 'active' : 'inactive'}>
          <MenuItem value="active">{t('activeLabel')}</MenuItem><MenuItem value="inactive">{t('inactiveLabel')}</MenuItem>
         </WorkspaceField>
        </Edit>
       </ActionDialog>}
      </Stack>
      <Box sx={{ flex: 1, minWidth: 0 }}>
       {box.balances.length ? <Stack spacing={.75}>
        <Typography variant="body2" color="text.secondary">{t('financePhysical')}</Typography>
        {box.balances.slice(0, 3).map(balance => <Stack key={balance.currency} direction="row"
         sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', fontVariantNumeric: 'tabular-nums' }}>
         <Typography variant="body2"><bdi>{balance.currency}</bdi></Typography>
         <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}><bdi>{balance.amount}</bdi></Typography>
        </Stack>)}
       </Stack> : <Typography variant="body2" color="text.secondary">{t('financeNoPostedBalances')}</Typography>}
      </Box>
      <Divider/>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
       <ActionDialog title={t('financeViewBalances')} maxWidth="md">
        <DialogContent>
         <Stack spacing={2}>
          <WorkspaceTable hideSearch label={box.name} rows={balances.map(balance => ({ ...balance, uuid: balance.currency }))}
           facets={[{ key: 'currency', type: 'select', label: t('financeCurrency'), allLabel: t('financeAll'),
            options: balances.map(balance => ({ value: balance.currency, label: balance.currency })),
            matches: (row, code) => row.currency === code,
           }]}
           renderHeader={(search, advanced) => <FinanceSummary label={t('financeCashbox')} name={box.name}
            icon={<PointOfSaleOutlined/>}
            details={<Stack spacing={.75} sx={{ mt: .75 }}>
             <Typography variant="body2" color="text.secondary">{t('financeZero')}</Typography>
             <Stack direction="row" sx={{ gap: .75, flexWrap: 'wrap', alignItems: 'center' }}>
              <CopyableUuid uuid={box.uuid} variant="badge"/>
              <Chip size="small" variant="outlined" label={t('financeCurrencies') + ' · ' + balances.length}/>
             </Stack>
            </Stack>}
            action={<Stack direction={{ xs: 'column', sm: 'row' }} sx={{ minWidth: 0, flex: 1, gap: 1, alignItems: { sm: 'center' } }}>{search}{advanced}</Stack>}/>}
           columns={[
            { field: 'currency', headerName: t('financeCurrency'), flex: 1, minWidth: 100 },
            { field: 'amount', headerName: t('financePhysical'), flex: 1, minWidth: 135, sortable: false, renderCell: ({ value }) => <bdi>{value}</bdi> },
            { field: 'book_afn', headerName: t('financeBook'), flex: 1, minWidth: 160, sortable: false, renderCell: ({ value }) => <bdi>{value} AFN</bdi> },
           ]}/>
         </Stack>
        </DialogContent>
       </ActionDialog>
       <ActionDialog title={t('financeMovements')} maxWidth="md">
        <DialogContent>
         <Stack spacing={2}>
          <FinanceSummary label={t('financeCashbox')} name={box.name} icon={<PointOfSaleOutlined/>}
           details={<Stack direction="row" sx={{ mt: .75, gap: .75, flexWrap: 'wrap' }}>
            <CopyableUuid uuid={box.uuid} variant="badge"/>
            <Chip size="small" variant="outlined" label={t(box.is_active ? 'activeLabel' : 'inactiveLabel')}/>
           </Stack>}
           action={<Box ref={setFilterTarget} sx={{ display: 'contents' }}/>}/>
          <FinanceHistory filterTarget={filterTarget} path={'/cashboxes/' + box.uuid + '/movements'} shopId={shop.id}
           currencies={currencies} revision={revision} reverse={canPost ? reverse : undefined} reversed={reversed}/>
         </Stack>
        </DialogContent>
       </ActionDialog>
      </Stack>
     </Stack>;
    })}
   </Box>}
  </FinanceSection>}
  {canReadLedger && <FinanceSection>
   <FinanceHistory filterTarget={filterTarget} path="/ledger/entries" shopId={shop.id} currencies={currencies} revision={revision}
    reverse={canPost ? reverse : undefined} reversed={reversed}/>
  </FinanceSection>}
  {review && canPost && <FinancialPosting path={review.path} payload={review.payload} title={review.title} close={() => setReview(undefined)} posted={entry => {
   toast.success(t('financePosted').replace('{id}', String(entry.id)));
   const originalId = entry.reversal_of_id;
   if (originalId !== null) setReversed(current => new Set([...current, originalId]));
   setReview(undefined);
   refresh();
  }}>{review.details}</FinancialPosting>}
 </Stack>;
}

function OpeningForm({ boxes, currencies, review }: {
 boxes: CashboxData[]; currencies: CurrencyData[]; review: (form: FormData) => void;
}) {
 const t = useAuthText();
 const [id, setId] = useState(String(currencies[0].id));
 const currency = currencies.find(item => String(item.id) === id);
 return <Edit title={t('financeReview')} save={async form => review(form)}>
  <WorkspaceField select name="cashbox_id" label={t('financeCashbox')} defaultValue={String(boxes[0].id)}>
   {boxes.map(box => <MenuItem key={box.uuid} value={String(box.id)}>{box.name}</MenuItem>)}
  </WorkspaceField>
  <WorkspaceField select name="currency_id" label={t('financeCurrency')} value={id} onChange={event => setId(event.target.value)}>
   {currencies.map(item => <MenuItem key={item.uuid} value={String(item.id)}>{item.code}</MenuItem>)}
  </WorkspaceField>
  <WorkspaceField name="amount" label={t('financePhysical') + ' (' + currency?.code + ')'} required maxLength={40}
   helperText={t('financeDecimal').replace('{count}', String(currency?.precision))} dir="ltr"/>
  {currency?.code !== 'AFN' && <WorkspaceField name="book_afn" label={t('financeBook')} required maxLength={40} dir="ltr"/>}
  <WorkspaceField name="reason" label={t('financeReason')} required multiline maxLength={500}/>
 </Edit>;
}
