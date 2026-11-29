import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TradeForm } from '../src/components/exchange/TradeForm';
import { ExchangeReceipt } from '../src/components/exchange/ExchangeReceipt';
import type { QuoteData, ReceiptData } from '../src/api/generated';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const quote: QuoteData = {
  side: 'sell', base_currency: 'USD', quote_currency: 'AFN', amount: '10.00', rate: '71',
  incoming_currency: 'AFN', outgoing_currency: 'USD', incoming_amount: '710.00', outgoing_amount: '10.00',
  unrounded_quote_amount: '710.00', rounding_adjustment: '0.00', incoming_afn_rate: null,
  incoming_book_afn: '710.00', outgoing_book_afn: '700.00', profit_afn: '10.00',
  outgoing_unpaid_amount: '10.00', incoming_unpaid_amount: '710.00',
};
const receipt: ReceiptData = {
  reference: 'EX-original', cashier_id: 7, cashier_name: 'مریم', customer_name: 'احمد', customer_id: 4,
  created_at: '2026-11-29T01:30:00Z', cashbox_id: 3, values: quote,
  shop: { shop_id: 2, name: 'صرافی کابل', receipt_footer: 'مننه', address: null, phone: null,
    logo_reference: null, preferred_language: 'ps' },
};
const ok = (data: unknown) => Response.json({ success: true, data });

test('credit quote preserves Unicode decimal amounts and retries the reviewed posting exactly', async () => {
  let posts = 0;
  const fetcher = vi.fn(async (url: string) => {
    if (url.includes('/quote?')) return ok(quote);
    if (++posts === 1) return Response.json({ message: 'Unavailable' }, { status: 503 });
    return ok({ receipt });
  });
  vi.stubGlobal('fetch', fetcher);
  const posted = vi.fn();
  render(<TradeForm shopName="Kabul" shopId={2} posted={posted}/>);
  const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fill(/Base currency/, '1'); fill(/Quote currency/, '2'); fill(/Cashbox/, '3'); fill(/Customer \(ID\)/i, '4');
  fireEvent.click(screen.getByRole('button', { name: 'Shop sells base' }));
  fill(/Base amount/, '۱۰٫۰۰'); fill(/Agreed rate/, '۷۱'); fill(/Reason/, 'تبادله');
  fireEvent.click(screen.getByLabelText('Partial or credit settlement'));
  fill(/Cash received/, '۰'); fill(/Cash paid/, '۰'); fill(/AFN per unpaid/, '۷۰');
  fireEvent.click(screen.getByRole('button', { name: 'Review quote' }));
  const review = within(await screen.findByRole('dialog'));
  expect(fetcher).toHaveBeenCalledTimes(1);
  const submit = review.getByRole('button', { name: 'Post exchange' });
  expect((submit as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(review.getByRole('checkbox')); fireEvent.click(submit);
  fireEvent.click(await review.findByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(posted).toHaveBeenCalledWith(receipt));
  const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
  expect(calls.map(([url]) => url)).toEqual(['/api/v1/exchanges/quote?shop_id=2', '/api/v1/exchanges?shop_id=2', '/api/v1/exchanges?shop_id=2']);
  expect(JSON.parse(String(calls[1][1].body))).toEqual({ base_currency_id: 1, quote_currency_id: 2,
    cashbox_id: 3, contact_id: 4, side: 'sell', amount: '10.00', rate: '71', reason: 'تبادله',
    incoming_cash_amount: '0', outgoing_cash_amount: '0', outgoing_afn_rate: '70' });
  expect(calls[1][1].body).toBe(calls[2][1].body);
  expect(new Headers(calls[1][1].headers).get('Idempotency-Key')).toBeTruthy();
  expect(new Headers(calls[1][1].headers).get('Idempotency-Key')).toBe(new Headers(calls[2][1].headers).get('Idempotency-Key'));
});

test('receipt uses the server snapshot when printing', () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  render(<ExchangeReceipt receipt={receipt} close={() => {}}/>);
  for (const value of [receipt.reference, receipt.shop.name, receipt.shop.receipt_footer!]) {
    expect(screen.getByText(value)).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Print receipt' }));
  expect(print).toHaveBeenCalledOnce(); print.mockRestore();
});

test('a stale cash quote leaves the original trade editable for a fresh quote', async () => {
  const fetcher = vi.fn(async (url: string) => url.includes('/quote?') ? ok(quote) :
    Response.json({ message: 'Insufficient cash' }, { status: 409 }));
  vi.stubGlobal('fetch', fetcher);
  const posted = vi.fn();
  render(<TradeForm shopName="Kabul" shopId={2} posted={posted}/>);
  for (const [label, value] of [
    [/Base currency/, '1'], [/Quote currency/, '2'], [/Cashbox/, '3'], [/Base amount/, '100'], [/Agreed rate/, '70'], [/Reason/, 'Walk-in'],
  ] as const) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Review quote' }));
  const review = within(await screen.findByRole('dialog'));
  fireEvent.click(review.getByRole('checkbox'));
  fireEvent.click(review.getByRole('button', { name: 'Post exchange' }));
  expect(await review.findByText('Insufficient cash')).toBeTruthy();
  fireEvent.click(review.getByRole('button', { name: 'Cancel' }));
  expect((screen.getByLabelText(/Base amount/) as HTMLInputElement).value).toBe('100');
  fireEvent.change(screen.getByLabelText(/Base amount/), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review quote' }));
  await screen.findByRole('dialog');
  expect(fetcher.mock.calls.filter(([url]) => url.includes('/quote?'))).toHaveLength(2);
  expect(posted).not.toHaveBeenCalled();
});

test('exchange validation shows inline errors, focuses the first invalid field and blocks the quote', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  const { container } = render(<TradeForm shopName="Kabul" shopId={2} posted={vi.fn()}/>);
  const base = screen.getByLabelText(/Base currency/);
  const submit = screen.getByRole('button', { name: 'Review quote' });
  expect(container.querySelector('form')?.noValidate).toBe(true);
  fireEvent.click(submit);
  expect(document.activeElement).toBe(base);
  expect(base.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getAllByText('This field is required.').length).toBeGreaterThan(1);
  fireEvent.change(base, { target: { value: '-1' } });
  fireEvent.change(screen.getByLabelText(/Base amount/), { target: { value: '1e4' } });
  fireEvent.click(submit);
  expect(screen.getByText('Enter a positive whole-number ID.')).toBeTruthy();
  expect(screen.getByText('Enter a valid decimal amount.')).toBeTruthy();
  fireEvent.change(base, { target: { value: '۲' } });
  expect(screen.queryByText('Enter a positive whole-number ID.')).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});
