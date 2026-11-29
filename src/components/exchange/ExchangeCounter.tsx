import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Box, Dialog, DialogContent, Paper, Stack, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { FinanceSummary } from '../shared/FinanceSummary';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { useLocale } from '../../i18n/locale';
import type { ExchangeSection } from './ExchangeRoute';
import { sessionVersion } from '../../api/client';
import type { CashboxData, ContactData, CurrencyData, MembershipData, OrganizationData, ReceiptData } from '../../api/generated';
import { useSession } from '../../context/Session';
import { workingShop } from '../../context/shopSelection';
import { useAuthText } from '../auth/text';
import { useResource } from '../shared/useResource';
import { RequestState } from '../shared/Contracts';
import type { FinanceShop } from '../shared/ShopSettings';
import { ModalHeader, WorkspaceField } from '../shared/WorkspaceForms';
import { ValidatedForm } from '../shared/ValidatedForm';
import { normalizeDigits } from '../shared/financeValues';
import { Rates, TradeHistory } from './MarketHistory';
import { ExchangeReceipt } from './ExchangeReceipt';
import { TradeForm } from './TradeForm';

const descriptions = { rateHistory: 'rateHistoryDescription', tradeHistory: 'tradeHistoryDescription' } as const;

export default function ExchangeCounter({ section }: { section: ExchangeSection }) {
  const { direction } = useLocale();
  const { context } = useSession();
  const t = useAuthText();
  const version = sessionVersion();
  const grants = context?.permissions ?? [];
  const canList = grants.includes('settings:read');
  const [retry, setRetry] = useState(0);
  const shops = useResource<FinanceShop[]>(canList ? '/shops' : '', version + retry, true);
  const selected = workingShop(shops?.data ?? [], context?.user_id, context?.organization_id);
  const [manual, setManual] = useState(0);
  const shop = canList ? selected : manual ? { id: manual, uuid: '', name: String(manual) } : undefined;
  return <Stack spacing={2.5} sx={{ minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between' }}>
      <Box><Typography component="h1" variant="h4">{t(section)}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: .75 }}>{t(descriptions[section])}</Typography>
      </Box>
      <Button component={Link} to="/organizations" variant="contained" sx={{ flexShrink: 0 }}
        endIcon={<ArrowForwardRounded sx={{ transform: direction === 'rtl' ? 'rotate(180deg)' : undefined }}/>}>{t('manageOrganizations')}</Button>
    </Stack>
    {!canList && <ValidatedForm sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }} onSubmit={event => {
      event.preventDefault();
      setManual(Number(normalizeDigits(String(new FormData(event.currentTarget).get('shop')))));
    }}>
      <WorkspaceField name="shop" label={t('shopNumber')} required htmlInput={{ inputMode: 'numeric', 'data-positive-id': true }}/>
      <Button type="submit">{t('openShop')}</Button>
    </ValidatedForm>}
    {canList && !shops && <RequestState loading/>}
    {shops?.error && <Alert severity="error" action={<Button onClick={() => setRetry(n => n + 1)}>{t('retry')}</Button>}>{shops.error}</Alert>}
    {canList && shops?.data && !selected && <Button component={Link} to="/organizations?section=shops">{t('chooseWorkingShop')}</Button>}
    {shop && <Counter section={section} key={version + ':' + shop.id + ':' + section} shop={shop} grants={grants} userId={context?.user_id}/>}
  </Stack>;
}

function Counter({ section, shop, grants, userId }: { section: ExchangeSection; shop: Pick<FinanceShop, 'id' | 'name' | 'uuid'>; grants: string[]; userId?: number }) {
  const t = useAuthText();
  const can = (grant: string) => grants.includes(grant);
  const [params, setParams] = useSearchParams();
  const dialogId = useId();
  const canCreate = section === 'tradeHistory' && can('exchange:create');
  const create = canCreate && params.get('new') === '1';
  function setCreating(open: boolean) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (open) next.set('new', '1');
      else next.delete('new');
      return next;
    }, { replace: true });
  }
  const read = can('exchange:read'), edit = section === 'rateHistory' && can('settings:update');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(n => n + 1);
  const [receipt, setReceipt] = useState<ReceiptData>();
  const [loadDirectories, setLoadDirectories] = useState(false);
  const historyFilters = section === 'tradeHistory' && loadDirectories;
  const currencies = useResource<CurrencyData[]>(can('settings:read') && (create || edit || historyFilters) ? '/currencies' : '', revision, true);
  const boxes = useResource<CashboxData[]>(create && can('cashbox:read') ? '/cashboxes?shop_id=' + shop.id : '', revision, true);
  const customers = useResource<ContactData[]>((create || historyFilters) && shop.uuid && can('contact:read') ? '/contacts?shop_uuid=' + shop.uuid + (create ? '&active=true&role=customer' : '') : '', revision, true);
  const org = useResource<OrganizationData>(section === 'tradeHistory' && (can('exchange:reverse') || (historyFilters && can('organizations.members.read'))) ? '/auth/organization' : '', revision);
  const members = useResource<MembershipData[]>(historyFilters && org?.data && can('organizations.members.read')
    ? '/organizations/' + org.data.uuid + '/members' : '', revision, true);
  const loadingChoices = (can('settings:read') && (create || edit) && !currencies) ||
    (create && can('cashbox:read') && !boxes) || (create && !!shop.uuid && can('contact:read') && !customers);
  const options = currencies?.data?.filter(c => c.is_active).map(c => ({ id: c.id, label: c.code, uuid: c.uuid }));
  const error = currencies?.error || boxes?.error || customers?.error || org?.error || members?.error;
  const newExchange = canCreate && <Button variant="contained" startIcon={<AddRounded/>}
    onClick={() => setCreating(true)}>{t('trade')}</Button>;
  return <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: '24px', minWidth: 0 }}>
    <Stack spacing={2.5}>
      {!create && error && <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>{error}</Alert>}
      {section === 'rateHistory' && <Rates shopName={shop.name} shopId={shop.id} currencies={options} canEdit={edit} canRead={read}/>}
      {section === 'tradeHistory' && !read && <FinanceSummary label={t('workingShop')} name={shop.name} icon={<StorefrontOutlined/>} action={newExchange}/>}
      {section === 'tradeHistory' && read && <TradeHistory createAction={newExchange} shopName={shop.name} shopId={shop.id} revision={revision} owner={can('exchange:reverse') && !!org?.data && org.data.owner_id === userId}
        openFilters={() => setLoadDirectories(true)}
        cashiers={members?.data?.map(m => ({ value: String(m.user_id), label: '#' + m.user_id, uuid: m.user_uuid }))}
        customers={customers?.data?.map(c => ({ value: String(c.id), label: c.name, uuid: c.uuid }))}
        currencies={currencies?.data?.map(c => ({ value: String(c.id), label: c.code, uuid: c.uuid }))}
        refresh={refresh} showReceipt={setReceipt}/>}
    </Stack>
    {create && <Dialog open fullWidth maxWidth="md" onClose={() => setCreating(false)} aria-labelledby={dialogId} aria-describedby={dialogId + '-description'}>
      <ModalHeader id={dialogId} title={t('trade')} description={t('tradeDescription')} onClose={() => setCreating(false)}/>
      <DialogContent dividers>
        {error && <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>{error}</Alert>}
        {loadingChoices ? <RequestState loading/> : <TradeForm shopName={shop.name} canReadRates={read} shopId={shop.id} currencies={options}
          boxes={boxes?.data?.filter(b => b.is_active).map(b => ({ id: b.id, label: b.name, uuid: b.uuid }))}
          customers={customers?.data?.map(c => ({ id: c.id, label: c.name, uuid: c.uuid }))}
          posted={value => { setCreating(false); setReceipt(value); refresh(); }}/>}
      </DialogContent>
    </Dialog>}
    {receipt && <ExchangeReceipt receipt={receipt} close={() => setReceipt(undefined)}/>}
  </Paper>;
}
