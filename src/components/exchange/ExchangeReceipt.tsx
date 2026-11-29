import { Box, Button, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material';
import type { QuoteData, ReceiptData } from '../../api/generated';
import { useAuthText, type AuthKey } from '../auth/text';
import { useLocale } from '../../i18n/locale';

export function QuoteFigures({ quote: q }: { quote: QuoteData }) {
  const t = useAuthText();
  const values: [AuthKey, string | null | undefined, string?][] = [
    [q.side === 'buy' ? 'shopBuys' : 'shopSells', q.amount, q.base_currency],
    ['agreedRate', q.rate, q.quote_currency + ' / ' + q.base_currency],
    ['shopReceives', q.incoming_amount, q.incoming_currency], ['shopPays', q.outgoing_amount, q.outgoing_currency],
    ['cashIn', q.incoming_cash_amount, q.incoming_currency], ['cashOut', q.outgoing_cash_amount, q.outgoing_currency],
    ['unpaidIn', q.incoming_unpaid_amount, q.incoming_currency], ['unpaidOut', q.outgoing_unpaid_amount, q.outgoing_currency],
    ['rawQuote', q.unrounded_quote_amount, q.quote_currency], ['rounding', q.rounding_adjustment, q.quote_currency],
    ['roundingMode', q.rounding_mode], ['inVal', q.incoming_afn_rate, 'AFN'], ['outVal', q.outgoing_afn_rate, 'AFN'],
    ['inBook', q.incoming_book_afn, 'AFN'], ['outBook', q.outgoing_book_afn, 'AFN'],
    ['tradeProfit', q.profit_afn, 'AFN'], ['fees', q.fees, q.fee_currency],
  ];
  return <Box component="dl" sx={{ m: 0, '& > div': { display: 'flex', justifyContent: 'space-between', gap: 2, py: .65, borderBottom: 1, borderColor: 'divider' } }}>
    {values.filter(([, value]) => value != null).map(([key, value, unit]) => <div key={key}>
      <Typography component="dt" variant="body2">{t(key)}</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}><bdi>{value} {unit}</bdi></Typography>
    </div>)}
  </Box>;
}

export function ExchangeReceipt({ receipt, close }: { receipt: ReceiptData; close: () => void }) {
  const t = useAuthText();
  const { locale } = useLocale();
  return <Dialog open fullWidth maxWidth="sm" onClose={close} aria-labelledby="exchange-receipt-title"
    sx={{ '@media print': { position: 'static', '& .MuiBackdrop-root': { display: 'none' }, '& .MuiDialog-container, & .MuiDialog-paper, & .MuiDialogContent-root': { display: 'block', position: 'static', overflow: 'visible', height: 'auto', maxHeight: 'none', boxShadow: 'none', margin: 0 } } }}>
    <DialogContent><Stack className="receipt exchange-receipt" spacing={1.5} sx={{ '@media print': { position: 'static' } }}>
      <Typography variant="h6" component="h2" id="exchange-receipt-title">{t('tradeReceipt')}</Typography>
      <Typography variant="h5"><bdi>{receipt.shop.name}</bdi></Typography>
      {(receipt.shop.address || receipt.shop.phone) && <Typography>{[receipt.shop.address, receipt.shop.phone].filter(Boolean).join(' · ')}</Typography>}
      <Typography sx={{ overflowWrap: 'anywhere' }}><bdi>{receipt.reference}</bdi></Typography>
      <Typography>{new Date(receipt.created_at).toLocaleString(locale, { timeZone: 'Asia/Kabul' })}</Typography>
      <Typography>{t('financeActor')} · <bdi>{receipt.cashier_name}</bdi></Typography>
      <Typography>{t('customer')} · <bdi>{receipt.customer_name ?? t('walkIn')}</bdi></Typography>
      <Typography>{t('financeCashbox')} · {receipt.cashbox_id}</Typography>
      <QuoteFigures quote={receipt.values} />
      {receipt.shop.receipt_footer && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{receipt.shop.receipt_footer}</Typography>}
    </Stack></DialogContent>
    <DialogActions><Button onClick={close}>{t('close')}</Button><Button variant="contained" onClick={() => window.print()}>{t('printReceipt')}</Button></DialogActions>
  </Dialog>;
}
