import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConnectionNotice } from '../src/components/shared/ConnectionNotice';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('shop LAN stays usable without internet and a failed health check can be retried', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, {status:401}))
    .mockRejectedValueOnce(new TypeError('connection refused'))
    .mockResolvedValueOnce(Response.json({status:'ok'}));
  vi.stubGlobal('fetch', fetcher);
  render(<ConnectionNotice/>);
  await screen.findByText(/shop server is reachable/);
  act(() => { online.mockReturnValue(true); window.dispatchEvent(new Event('online')); });
  await screen.findByText(/Cannot reach the shop server/);
  fireEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(Array(3).fill('/api/v1/health/'));
});
