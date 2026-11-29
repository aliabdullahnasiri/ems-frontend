import { useRef, useState, type ReactNode } from 'react';
import {
 Alert, Button, Checkbox, Dialog, DialogActions, DialogContent,
 FormControlLabel, Stack,
} from '@mui/material';
import { ApiError, financialIntent } from '../../api/client';
import type { ContactOpeningRequest, EntryData, ExchangeCreateRequest, OpeningBalanceRequest, ReversalRequest } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { ModalHeader } from './WorkspaceForms';

type Posting = ContactOpeningRequest | OpeningBalanceRequest | ExchangeCreateRequest | ReversalRequest;

export function FinancialPosting<Result = EntryData>({ approvalLabel, description, path, payload, title, children, close, posted }: {
 path: string; payload: Posting; title: string; children: ReactNode;
 approvalLabel?: string; description?: string; close: () => void; posted: (entry: Result) => void;
}) {
 const t = useAuthText();
 const [approved, setApproved] = useState(false);
 const [busy, setBusy] = useState(false);
 const [uncertain, setUncertain] = useState(false);
 const [error, setError] = useState('');
 const intent = useRef<ReturnType<typeof financialIntent<Posting>> | null>(null);
 const lock = useRef(false);
 async function submit() {
  if (!approved || lock.current) return;
  lock.current = true;
  setBusy(true);
  setError('');
  try {
   intent.current ??= financialIntent(path, payload);
   posted(await intent.current.submit<Result>());
  } catch (failure) {
   const retry = !(failure instanceof ApiError) || failure.status === 0 || failure.status >= 500 ||
    [408, 425, 429].includes(failure.status);
   setUncertain(retry);
   setError(retry ? t('financeUncertain') : failure.message);
  } finally {
   lock.current = false;
   setBusy(false);
  }
 }
 const blocked = busy || uncertain;
 return <Dialog open fullWidth maxWidth="sm" aria-labelledby="financial-review-title" aria-describedby="financial-review-title-description" onClose={blocked ? undefined : close}>
  <ModalHeader id="financial-review-title" title={title} description={description ?? t('financePostingDescription')} closeDisabled={blocked} onClose={close}/>
  <DialogContent>
   <Stack spacing={2}>
    {children}
    <FormControlLabel label={approvalLabel ?? t('financeApprove')} control={
     <Checkbox checked={approved} disabled={blocked} onChange={event => setApproved(event.target.checked)}/>
    }/>
    {error && <Alert severity="error">{error}</Alert>}
   </Stack>
  </DialogContent>
  <DialogActions>
   <Button disabled={blocked} onClick={close}>{t('cancel')}</Button>
   <Button variant="contained" loading={busy} disabled={!approved} onClick={() => void submit()}>
    {uncertain ? t('retry') : title}
   </Button>
  </DialogActions>
 </Dialog>;
}
