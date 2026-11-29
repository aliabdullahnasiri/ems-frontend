import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExchangeCounter from '../src/components/exchange/ExchangeCounter';

const session = vi.hoisted(() => ({ user_id: 7, organization_id: 2, permissions: [] as string[] }));
vi.mock('../src/context/Session', () => ({ useSession: () => ({ context: session }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function openHistory(permission: string, url = '/exchanges/history') {
  session.permissions = ['settings:read', permission];
  const fetcher = vi.fn(async (path: string) => Response.json({ success: true, data: path.includes('/shops')
    ? [{ id: 1, uuid: 'shop', is_active: true, name: 'Kabul' }] : [] }));
  vi.stubGlobal('fetch', fetcher);
  render(<MemoryRouter initialEntries={[url]}><ExchangeCounter section="tradeHistory"/></MemoryRouter>);
  return fetcher;
}

test('create-only operators open and close the form without fetching the shop history', async () => {
  const fetcher = openHistory('exchange:create');
  fireEvent.click(await screen.findByRole('button', { name: 'New exchange' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'New exchange' }));
  await dialog.findByRole('button', { name: 'Review quote' });
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(fetcher.mock.calls.some(([path]) => path.includes('/exchanges?'))).toBe(false);
});

test('read-only operators see history even when the URL requests the creation dialog', async () => {
  openHistory('exchange:read', '/exchanges/history?new=1');
  await screen.findByRole('grid', { name: 'Exchange history' });
  expect(screen.queryByRole('button', { name: 'New exchange' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});
