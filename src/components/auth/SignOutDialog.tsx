import { useId, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../api/auth';
import { useAuthText } from './text';
import { ModalHeader } from '../shared/WorkspaceForms';
export function SignOutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
 const t = useAuthText();
 const id = useId();
 const navigate = useNavigate();
 const lock = useRef(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState<string>();
 return <Dialog open={open} onClose={() => { if (!busy) onClose(); }} maxWidth="xs" fullWidth aria-labelledby={id} aria-describedby={id + '-description'}>
  <ModalHeader id={id} title={t('logout')} description={t('signOutHelp')} closeDisabled={busy} onClose={onClose}/>{error && <DialogContent><Alert severity="error">{error}</Alert></DialogContent>}
  <DialogActions sx={{ px: 3, pb: 2.5 }}><Button disabled={busy} onClick={onClose}>{t('cancel')}</Button><Button variant="contained" color="error" loading={busy} onClick={async () => {
   if (lock.current) return;
   lock.current = true; setBusy(true); setError(undefined);
   try { await auth.logout(); onClose(); navigate('/login', { replace: true }); }
   catch (failure) { setError(failure instanceof Error ? failure.message : t('retry')); }
   finally { lock.current = false; setBusy(false); }
  }}>{t('logout')}</Button></DialogActions>
 </Dialog>;
}
