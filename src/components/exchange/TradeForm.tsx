import { ChoiceToggle } from '../shared/ChoiceToggle';
import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { FinanceSummary } from '../shared/FinanceSummary';
import { request } from '../../api/client';
import type { ExchangeCreateRequest, ExchangeData, QuoteData, RateData, ReceiptData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useResource } from '../shared/useResource';
import { ValidatedForm } from '../shared/ValidatedForm';
import { WorkspaceField } from '../shared/WorkspaceForms';
import { FinancialPosting } from '../shared/FinancialPosting';
import { normalizeDigits, positiveDecimal } from '../shared/financeValues';
import { ReferenceField, type Choice } from './ExchangeFields';
import { QuoteFigures } from './ExchangeReceipt';

const fieldGrid = {
  display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2,minmax(0,1fr))' }, gap: 2,
};

export function TradeForm({ shopName, shopId, currencies, boxes, customers, canReadRates = false, posted }: {
  shopName: string; shopId: number; currencies?: Choice[]; boxes?: Choice[]; customers?: Choice[]; canReadRates?: boolean;
  posted: (receipt: ReceiptData) => void;
}) {
  const t = useAuthText();
  const [base, setBase] = useState('');
  const [quote, setQuote] = useState('');
  const [side, setSide] = useState<'buy' | 'sell' | ''>('buy');
  const [overrideRate, setOverrideRate] = useState<string>();
  const pairHistory = useResource<RateData[]>(canReadRates && base && quote && base !== quote
    ? '/rates?' + new URLSearchParams({ shop_id: String(shopId), base_currency_id: base, quote_currency_id: quote, limit: '1' })
    : '');
  const latest = pairHistory?.data?.[0];
  const agreed = overrideRate ?? (side === 'buy' ? latest?.buying_rate : latest?.selling_rate) ?? '';
  const [box, setBox] = useState('');
  const [customer, setCustomer] = useState('');
  const [credit, setCredit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<{ payload: ExchangeCreateRequest; quote: QuoteData }>();
  const baseCode = currencies?.find(c => String(c.id) === base)?.label;
  const quoteCode = currencies?.find(c => String(c.id) === quote)?.label;
  const [incoming, outgoing] = side === 'buy' ? [baseCode, quoteCode] : [quoteCode, baseCode];
  const cross = baseCode !== 'AFN' && quoteCode !== 'AFN';
  const numeric = (label: string, name: string, required = true, unit?: string) => <WorkspaceField
    name={name} required={required} label={unit ? label + ' (' + unit + ')' : label}
    maxLength={40} htmlInput={{ inputMode: 'decimal', dir: 'ltr' }} />;
  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !side) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const decimal = (key: string) => normalizeDigits(String(fields.get(key) ?? '').trim()).replace('٫', '.');
    const reason = String(fields.get('reason') ?? '').trim();
    const terms = {
      cashbox_id: Number(box), base_currency_id: Number(base), quote_currency_id: Number(quote), side,
      amount: decimal('amount'), rate: decimal('rate'),
      ...(customer && { contact_id: Number(customer) }),
      ...(credit && decimal('cashIn') && { incoming_cash_amount: decimal('cashIn') }),
      ...(credit && decimal('cashOut') && { outgoing_cash_amount: decimal('cashOut') }),
      ...(cross && decimal('inVal') && { incoming_afn_rate: decimal('inVal') }),
      ...(credit && outgoing !== 'AFN' && decimal('outVal') && { outgoing_afn_rate: decimal('outVal') }),
    };
    setError(''); setBusy(true);
    try {
      const result = await request<QuoteData>('/exchanges/quote?shop_id=' + shopId, { method: 'POST', body: JSON.stringify(terms) });
      setReview({ quote: result, payload: { ...terms, reason } });
    } catch (failure) { setError((failure as Error).message + ' ' + t('quoteHint')); }
    finally { setBusy(false); }
  }
  return <Stack spacing={2}>
    <FinanceSummary label={t('workingShop')} name={shopName} icon={<StorefrontOutlined/>}/>
    <Typography variant="body2" color="text.secondary">{t('pairHint')}</Typography>
    <ValidatedForm onSubmit={preview} validateField={field => {
      if (field.name === 'quote' && base === quote) return t('distinctPair');
      if (field instanceof HTMLInputElement && field.inputMode === 'decimal') {
        const value = normalizeDigits(field.value.trim()).replace('٫', '.');
        const allowsZero = field.name === 'cashIn' || field.name === 'cashOut';
        if (!(allowsZero && /^0(?:\.0{1,8})?$/.test(value)) && !positiveDecimal(value, 8)) return t('invalidMoneyValue');
      }
    }}>
      <Box component="fieldset" disabled={busy} sx={{ ...fieldGrid, border: 0, p: 0, m: 0, minWidth: 0 }}>
        <ReferenceField label={t('baseCurrency')} name="base" choices={currencies} value={base} change={id => { setBase(id); setOverrideRate(undefined); }}/>
        <ReferenceField label={t('quoteCurrency')} name="quote" choices={currencies} value={quote} change={id => { setQuote(id); setOverrideRate(undefined); }}/>
        <ChoiceToggle name="side" label={t('tradeSide')} value={side}
          onChange={value => { setSide(value === 'buy' || value === 'sell' ? value : ''); setOverrideRate(undefined); }}
          options={[{ value: 'buy', label: t('shopBuys') }, { value: 'sell', label: t('shopSells') }]}/>
        <ReferenceField label={t('financeCashbox')} name="box" choices={boxes} value={box} change={setBox}/>
        {numeric(t('baseAmount'), 'amount', true, baseCode)}
        <WorkspaceField required name="rate" value={agreed} onChange={event => setOverrideRate(event.target.value)}
          label={t('agreedRate') + (baseCode && quoteCode ? ' (' + quoteCode + ' / ' + baseCode + ')' : '')}
          maxLength={40} htmlInput={{ inputMode: 'decimal', dir: 'ltr' }}/>
        <ReferenceField label={t('customer')} name="customer" choices={customers} value={customer}
          change={id => { setCustomer(id); if (!id) setCredit(false); }} optional={t('walkIn')}/>
        <WorkspaceField required name="reason" label={t('financeReason')} maxLength={500}/>
        {cross && (base && quote) && numeric(t('inVal'), 'inVal', !!baseCode && !!quoteCode, incoming)}
        {customer && <FormControlLabel control={<Checkbox checked={credit} onChange={e => setCredit(e.target.checked)}/>} label={t('creditTerms')}/>}
        {credit && <>
          <Typography variant="body2" sx={{ gridColumn: '1 / -1' }}>{t('creditHint')}</Typography>
          {numeric(t('cashIn'), 'cashIn', false, incoming)}{numeric(t('cashOut'), 'cashOut', false, outgoing)}
          {outgoing !== 'AFN' && numeric(t('outVal'), 'outVal', false, outgoing)}
        </>}
      </Box>
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="submit" variant="contained" loading={busy} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          {t('getQuote')}
        </Button>
      </Box>
    </ValidatedForm>
    {review && <FinancialPosting<ExchangeData> path={'/exchanges?shop_id=' + shopId} payload={review.payload}
      title={t('postTrade')} approvalLabel={t('confirmTrade')} description={t('quoteHint')}
      close={() => setReview(undefined)} posted={result => { setReview(undefined); posted(result.receipt); }}>
      <QuoteFigures quote={review.quote}/><Typography>{review.payload.reason}</Typography>
    </FinancialPosting>}
  </Stack>;
}
