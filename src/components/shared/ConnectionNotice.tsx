import { useEffect, useState } from 'react';
import { Alert, Button } from '@mui/material';
import { ApiError, hasSession, request } from '../../api/client';
import { useAuthText } from '../auth/text';

export function ConnectionNotice() {
  const t = useAuthText();
  const [state, setState] = useState<'ready' | 'local' | 'unavailable'>('ready');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function check() {
      pending?.abort();
      const check = new AbortController();
      pending = check;
      try {
        // A 401 on this protected route also proves the local API answered.
        await request('/health/', { signal: check.signal, cache: 'no-store' }, false, !hasSession());
      } catch (error) {
        if (check.signal.aborted) return;
        if (!(error instanceof ApiError && [401, 403].includes(error.status))) {
          setState('unavailable');
          return;
        }
      }
      if (!check.signal.aborted) setState(navigator.onLine ? 'ready' : 'local');
    }
    void check();
    const timer = window.setInterval(check, 60000);
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    return () => {
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, [revision]);
  if (state === 'ready') return null;
  return <Alert severity={state === 'local' ? 'info' : 'warning'} action={
    <Button color="inherit" onClick={() => setRevision(n => n + 1)}>{t('retry')}</Button>
  }>{t(state === 'local' ? 'localOnly' : 'shopUnavailable')}</Alert>;
}
