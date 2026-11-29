import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { setTokens } from '../src/api/client';
import { FinancialSetup } from '../src/components/shared/FinancialSetup';
import { positiveDecimal } from '../src/components/shared/financeValues';
import { Toaster } from 'sonner';

const shop = { id: 7, uuid: 'shop-7', name: 'Kabul Shop', is_active: true };
const box = { id: 4, uuid: 'box-4', shop_id: 7, name: 'Main cashbox', is_active: true, balances: [] };
const currency = { id: 9, uuid: 'usd-9', code: 'USD', precision: 2, is_active: true, rial_per_unit: null };
const entry = {
 id: 34, uuid: 'entry-34', shop_id: 7, action: 'opening_balance:create', reason: 'Reviewed cash',
 reversal_of_id: null, user_id: 1, membership_id: 1, created_at: '2024-07-12T10:00:00Z',
 lines: [{ account_id: 1, account_code: 'cash', kind: 'cash', currency: 'USD', amount: '123.45', book_afn: '7000.00' }],
};
const envelope = (data: unknown) => Response.json({ success: true, data });

afterEach(() => {
 cleanup();
 setTokens();
 vi.unstubAllGlobals();
});

test('decimal inputs preserve configured precision and normalize Persian and Arabic-Indic digits', () => {
 expect(positiveDecimal('۱۲٣٫٤۵', 2)).toBe('123.45');
 expect(positiveDecimal('123456789012345678', 2)).toBe('123456789012345678.00');
 expect(positiveDecimal('1234567890123456789', 2)).toBeUndefined();
 for (const invalid of ['0.00', '-1', '1.123', '1e2', '1,000', ' 1']) expect(positiveDecimal(invalid, 2)).toBeUndefined();
 expect(positiveDecimal('۵', 0)).toBe('5');
 expect(positiveDecimal('۵.۰', 0)).toBeUndefined();
});

test('owner reviews the opening, retries the same payload, sees separate balances, and posts a linked reversal', async () => {
 let attempts = 0;
 let current = false;
 let reversed = false;
 const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
  const path = new URL(url, 'http://localhost').pathname;
  if (path.endsWith('/currencies')) return envelope([currency]);
  if (path.endsWith('/cashboxes')) return envelope([{
   ...box, balances: current ? [{ currency: 'USD', amount: '123.45', book_afn: '7000.00' }] : [],
  }]);
  if (path.endsWith('/opening-balances')) {
   if (++attempts === 1) throw new TypeError('Lost connection');
   current = true;
   return envelope(entry);
  }
  if (path.endsWith('/opening-balances/entry-34/reverse')) {
   reversed = true;
   current = false;
   return envelope({ ...entry, id: 35, uuid: 'entry-35', reversal_of_id: 34, action: 'opening_balance:reverse' });
  }
  if (path.endsWith('/movements') || path.endsWith('/ledger/entries')) return envelope(reversed
   ? [{ ...entry, id: 35, uuid: 'entry-35', reversal_of_id: 34 }, entry] : current ? [entry] : []);
  throw new Error('Unexpected request: ' + path + ' ' + init?.method);
 });
 vi.stubGlobal('fetch', fetcher);
 render(<><Toaster/><FinancialSetup section="cashboxes" shop={shop} grants={['settings:read', 'cashbox:read', 'report:read', 'opening_balance:create']}
  owner/></>);

 const opening = 'Post opening balance';
 fireEvent.click(await screen.findByRole('button', { name: opening }));
 let dialog = within(await screen.findByRole('dialog', { name: opening }));
 fireEvent.change(dialog.getByLabelText(/Physical cash/), { target: { value: '۱۲٣٫٤۵' } });
 fireEvent.change(dialog.getByLabelText(/AFN carrying value/), { target: { value: '۷۰۰۰' } });
 fireEvent.change(dialog.getByLabelText(/Reason/), { target: { value: 'Reviewed cash' } });
 fireEvent.click(dialog.getByRole('button', { name: 'Review posting' }));
 await screen.findByText('123.45 USD');
 dialog = within(screen.getAllByRole('dialog', { name: opening }).at(-1)!);
 const post = dialog.getByRole('button', { name: opening }) as HTMLButtonElement;
 expect(post.disabled).toBe(true);
 expect(attempts).toBe(0);
 fireEvent.click(dialog.getByRole('checkbox'));
 fireEvent.click(post);
 await dialog.findByText(/Posting could not be confirmed/);
 fireEvent.click(dialog.getByRole('button', { name: 'Try again' }));
 await screen.findByText('Posted entry #34');
 const posts = fetcher.mock.calls.filter(([url]) => url.includes('/opening-balances?shop_id=7'));
 expect(posts).toHaveLength(2);
 expect(posts[0][1]?.body).toBe(posts[1][1]?.body);
 const firstKey = new Headers(posts[0][1]?.headers).get('Idempotency-Key');
 expect(firstKey).toBeTruthy();
 expect(new Headers(posts[1][1]?.headers).get('Idempotency-Key')).toBe(firstKey);
 expect(JSON.parse(String(posts[1][1]?.body))).toEqual({
  cashbox_id: 4, currency_id: 9, amount: '123.45', book_afn: '7000.00', reason: 'Reviewed cash', owner_approved: true,
 });
 fireEvent.click(await screen.findByRole('button', { name: 'View balances' }));
 const balances = within(await screen.findByRole('grid', { name: box.name }));
 expect(balances.getByText('123.45')).toBeTruthy();
 expect(balances.getByText('7000.00 AFN')).toBeTruthy();

 fireEvent.click(within(screen.getByRole('dialog', { name: 'View balances' })).getByRole('button', { name: 'Close' }));
 fireEvent.click(await screen.findByRole('button', { name: 'Cash movements' }));
 fireEvent.click(await screen.findByRole('button', { name: /Entry #34/ }));
 fireEvent.click(screen.getByRole('button', { name: 'Reverse opening' }));
 dialog = within(await screen.findByRole('dialog', { name: 'Reverse opening' }));
 fireEvent.change(dialog.getByLabelText(/Reason/), { target: { value: 'Correct opening' } });
 fireEvent.click(dialog.getByRole('button', { name: 'Review posting' }));
 await screen.findByText(/Kabul Shop · Reversal of entry #34/);
 dialog = within(screen.getAllByRole('dialog', { name: 'Reverse opening' }).at(-1)!);
 fireEvent.click(dialog.getByRole('checkbox'));
 fireEvent.click(dialog.getByRole('button', { name: 'Reverse opening' }));
 await screen.findByText('Posted entry #35');
 await waitFor(() => expect(fetcher.mock.calls.some(([url, init]) =>
  url.includes('/opening-balances/entry-34/reverse?shop_id=7') && init?.body === '{"reason":"Correct opening"}',
 )).toBe(true));
 fireEvent.click(await screen.findByRole('button', { name: 'View balances' }));
 expect(within(await screen.findByRole('grid', { name: box.name })).getByText('0.00 AFN')).toBeTruthy();
}, 10000);

test('staff see paginated cash movements with currency filters and no owner actions or ledger read', async () => {
 const fetcher = vi.fn(async (url: string) => {
  const path = new URL(url, 'http://localhost');
  if (path.pathname.endsWith('/currencies')) return envelope([currency]);
  if (path.pathname.endsWith('/cashboxes')) return envelope([box]);
  if (path.pathname.endsWith('/movements')) {
   const offset = Number(path.searchParams.get('offset'));
   return envelope(Array.from({ length: offset ? 1 : 26 }, (_, index) => ({ ...entry, id: 100 + offset + index, uuid: 'entry-' + (offset + index) })));
  }
  throw new Error('Unexpected request: ' + url);
 });
 vi.stubGlobal('fetch', fetcher);
 render(<FinancialSetup section="cashboxes" shop={shop} grants={['settings:read', 'cashbox:read', 'opening_balance:create']}
  owner={false}/>);
 const movements = await screen.findByRole('button', { name: 'Cash movements' });
 expect(fetcher.mock.calls.some(([url]) => url.includes('/movements'))).toBe(false);
 fireEvent.click(movements);
 await screen.findByRole('button', { name: /Entry #100/ });
 expect(screen.queryByRole('button', { name: 'Post opening balance' })).toBeNull();
 expect(screen.queryByRole('heading', { name: 'Ledger history' })).toBeNull();
 fireEvent.click(within(screen.getByRole('group', { name: 'Cash movements' })).getByRole('button', { name: 'Advanced filters' }));
 const filters = within(await screen.findByRole('dialog', { name: /Advanced filters.*Cash movements/ }));
 fireEvent.mouseDown(filters.getByRole('combobox', { name: 'Currency' }));
 fireEvent.click(await screen.findByRole('option', { name: 'USD' }));
 expect(fetcher.mock.calls.some(([url]) => url.includes('currency_id=9'))).toBe(false);
 fireEvent.click(filters.getByRole('button', { name: 'Apply filters' }));
 await waitFor(() => expect(fetcher.mock.calls.some(([url]) => url.includes('currency_id=9'))).toBe(true));
 fireEvent.click(await screen.findByRole('button', { name: 'Next page' }));
 await screen.findByRole('button', { name: /Entry #125/ });
 expect(fetcher.mock.calls.some(([url]) => url.includes('offset=25') && url.includes('currency_id=9'))).toBe(true);
 fireEvent.click(within(screen.getByRole('group', { name: 'Cash movements' })).getByRole('button', { name: 'Advanced filters' }));
 const reopened = within(await screen.findByRole('dialog', { name: /Advanced filters.*Cash movements/ }));
 fireEvent.click(reopened.getByRole('button', { name: 'Clear filters' }));
 fireEvent.click(reopened.getByRole('button', { name: 'Apply filters' }));
 await screen.findByRole('button', { name: 'Entry #100' });
 expect(fetcher.mock.calls.at(-1)?.[0]).toContain('offset=0');
 expect(fetcher.mock.calls.at(-1)?.[0]).not.toContain('currency_id=');

});

test.each([true, false])('cashbox switch submits the opposite of its saved status %s', async initial => {
 let saved: boolean | undefined;
 vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
  if (init?.method === 'PATCH') {
   saved = JSON.parse(String(init.body)).is_active;
   return envelope({ ...box, is_active: saved });
  }
  if (url.includes('/cashboxes')) return envelope([{ ...box, is_active: saved ?? initial }]);
  return envelope([]);
 });
 render(<FinancialSetup section="cashboxes" shop={shop} grants={['settings:read', 'cashbox:read', 'cashbox:manage']} owner/>);
 fireEvent.click(await screen.findByRole('button', { name: 'Edit cashbox' }));
 const dialog = within(await screen.findByRole('dialog'));
 const toggle = dialog.getByLabelText('Active') as HTMLInputElement;
 expect(toggle.checked).toBe(initial);
 fireEvent.click(toggle);
 fireEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
 await waitFor(() => expect(saved).toBe(!initial));
});
