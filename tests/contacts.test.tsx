import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import ContactsPage from '../src/components/contacts/ContactsPage';
import { MemoryRouter } from 'react-router-dom';
import { ContactOpening } from '../src/components/contacts/ContactOpening';
import { ContactForm, IdentityFiles } from '../src/components/contacts/ContactForms';

vi.mock('../src/context/Session', () => ({
  useSession: () => ({
    context: { user_id: 1, organization_id: 2, permissions: ['settings:read', 'contact:read'] },
  }),
}));
const shop = { id: 3, uuid: 'shop-3', name: 'Kabul', is_active: true };
const contact = {
  id: 4,
  uuid: 'contact-4',
  name: 'Farida',
  shop_id: 3,
  organization_id: 2,
  phone: null,
  location: null,
  notes: null,
  is_active: false,
  is_customer: true,
  is_agent: true,
  identification: 'restricted',
  likely_duplicate_uuids: [],
};
const envelope = (data: unknown) => Response.json({ success: true, data });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test.each(['customer', 'agent'] as const)('%s directory retains dual-role history and hides private fields', async (role) => {
  const balances = [
    { role: 'agent', currency: 'USD', receivable: '0.00', payable: '250.00' },
    { role: 'customer', currency: 'USD', receivable: '200.00', payable: '10.00' },
    { role: 'agent', currency: 'AFN', receivable: '20.00', payable: '0.00' },
  ];
  const movement = {
    role: 'agent',
    direction: 'payable',
    created_at: '2025-04-01T00:00:00Z',
    entry_id: 1,
    reason: 'opening',
    book_afn: '100.00',
  };
  const fetcher = vi.fn(async (url: string) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    if (pathname.endsWith('/shops')) return Response.json({ data: [shop] });
    if (pathname.endsWith('/contacts')) return envelope([contact]);
    if (pathname.endsWith('/contact-4')) return envelope(contact);
    if (pathname.endsWith('/balances')) return envelope(balances);
    if (pathname.endsWith('/statement')) {
      const offset = Number(searchParams.get('offset'));
      const movements = offset
        ? [{ ...movement, line_id: 26, currency: 'USD', amount: '250.00' }]
        : Array.from({ length: 25 }, (_, i) => ({
            ...movement,
            line_id: i + 1,
            currency: 'AFN',
            amount: '1.00',
          }));
      return envelope({
        opening_balances: balances,
        closing_balances: balances,
        total_movements: 26,
        movements,
      });
    }
    throw Error(url);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<MemoryRouter><ContactsPage role={role} /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Advanced filters' }));
  const search = await screen.findByRole('searchbox');
  fireEvent.change(search, { target: { value: '۰۷۰' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  fireEvent.click(await screen.findByRole('button', { name: role === 'customer' ? 'View Farida' : 'Farida' }));
  const current = within(await screen.findByRole('grid', { name: 'Current balances' }));
  expect(current.getByRole('row', { name: 'Customer USD 200.00 10.00' })).toBeTruthy();
  expect(current.getByRole('row', { name: 'Agent USD 0.00 250.00' })).toBeTruthy();
  const summary = within(screen.getByRole('heading', { name: 'Farida' }).parentElement!);
  for (const label of ['Customer', 'Agent', 'Inactive']) {
    expect(summary.getByText(label)).toBeTruthy();
  }
  expect(screen.queryByText('restricted')).toBeNull();
  for (const name of [
    'Edit contact',
    'Upload private file',
    'Post opening balance',
    'Download CSV (all currencies)',
  ]) {
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
  fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
  const profile = within(screen.getByRole('tabpanel'));
  expect(profile.getByRole('heading', { name: 'Contact information' })).toBeTruthy();
  expect(profile.getByText('No notes recorded.')).toBeTruthy();
  expect(profile.queryByText('Identification')).toBeNull();
  expect(profile.queryByText('restricted')).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: 'Statement' }));
  fireEvent.click(screen.getByRole('button', { name: 'Advanced filters' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Currency' }));
  fireEvent.click(await screen.findByRole('option', { name: 'USD' }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(await screen.findByText('250.00 USD')).toBeTruthy();
  expect(screen.queryByText('1.00 AFN')).toBeNull();
  expect(
    fetcher.mock.calls.some(([url]) => new URL(url, 'http://localhost').searchParams.get('search') === '۰۷۰' && new URL(url, 'http://localhost').searchParams.get('role') === role),
  ).toBe(true);
  const dialog = within(
    screen.getByRole('dialog', {
      name: 'Contact details',
      description: 'Review this contact’s balances, statement, and profile.',
    }),
  );
  expect(dialog.getByRole('heading', { name: 'Farida', level: 3 })).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  expect(await screen.findByText('۰۷۰')).toBeTruthy();
  expect(await screen.findByRole('button', { name: role === 'customer' ? 'View Farida' : 'Farida' })).toBeTruthy();
}, 15000);

test.each(['customer', 'agent'] as const)('creating a %s uses its directory role and omits restricted identification', async (role) => {
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () =>
    envelope(contact),
  );
  vi.stubGlobal('fetch', fetcher);
  const saved = vi.fn();
  render(<ContactForm directoryRole={role} shop={shop.uuid} identity={false} saved={saved} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add ' + role }));
  const form = within(await screen.findByRole('dialog'));
  fireEvent.change(form.getByLabelText(/Name/), { target: { value: ' Farida ' } });
  expect(form.queryByRole('checkbox')).toBeNull();
  fireEvent.click(form.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  expect(JSON.parse(String(fetcher.mock.calls[0][1].body))).toEqual({
    shop_uuid: shop.uuid,
    name: 'Farida',
    phone: null,
    location: null,
    notes: null,
    is_customer: role === 'customer',
    is_agent: role === 'agent',
  });
});

test('identity evidence is attached to both contact and shop', async () => {
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () =>
    Response.json({ data: { uuid: 'attachment-1' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <IdentityFiles
      contact={{ ...contact, is_active: true }}
      shop={shop.uuid}
      grants={['contact:manage', 'attachment:manage', 'settings:update']}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Upload private file' }));
  const form = within(await screen.findByRole('dialog'));
  const file = new File(['%PDF-test'], 'id.pdf', { type: 'application/pdf' });
  fireEvent.change(form.getByLabelText('Upload private file'), { target: { files: [file] } });
  fireEvent.click(form.getByRole('button', { name: 'Upload private file' }));
  await waitFor(() => expect(fetcher).toHaveBeenCalled());
  const data = fetcher.mock.calls[0][1].body as FormData;
  expect(data.get('shop_uuid')).toBe(shop.uuid);
  expect(data.get('contact_uuid')).toBe(contact.uuid);
  expect((data.get('file') as File).name).toBe('id.pdf');
});

test('owner reviews contact role, debt direction, currency and exact amounts before posting', async () => {
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async (url) =>
    url.includes('/currencies')
      ? envelope([{ id: 8, code: 'USD', is_active: true, precision: 2 }])
      : envelope({ id: 42 }),
  );
  vi.stubGlobal('fetch', fetcher);
  const refresh = vi.fn();
  render(<ContactOpening contact={{ ...contact, is_active: true }} shopName="Kabul" refresh={refresh} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Post opening balance' }));
  let form = within(await screen.findByRole('dialog'));
  fireEvent.click(await screen.findByRole('button', { name: 'Agent' }));
  fireEvent.click(await screen.findByRole('button', { name: 'We owe' }));
  fireEvent.change(form.getByLabelText(/Original amount/), { target: { value: '۱۲٫۳' } });
  fireEvent.change(form.getByLabelText(/AFN carrying value/), { target: { value: '850' } });
  fireEvent.change(form.getByLabelText(/Reason/), { target: { value: 'Prior debt' } });
  fireEvent.click(form.getByRole('button', { name: 'Review posting' }));
  await screen.findByText('12.30 USD');
  form = within(screen.getAllByRole('dialog').at(-1)!);
  expect(form.getByText('Agent · We owe')).toBeTruthy();
  expect(fetcher.mock.calls.every(([url]) => url.includes('/currencies'))).toBe(true);
  fireEvent.click(form.getByRole('checkbox'));
  fireEvent.click(form.getByRole('button', { name: 'Post opening balance' }));
  await screen.findByText('Posted entry #42');
  const [, options] = fetcher.mock.calls.find(([url]) => url.endsWith('/contact-4/opening-balances'))!;
  expect(new Headers(options.headers).get('Idempotency-Key')).toBeTruthy();
  expect(JSON.parse(String(options.body))).toEqual({
    role: 'agent',
    direction: 'payable',
    currency_id: 8,
    amount: '12.30',
    book_afn: '850.00',
    reason: 'Prior debt',
    owner_approved: true,
  });
  expect(refresh).toHaveBeenCalledOnce();
});
