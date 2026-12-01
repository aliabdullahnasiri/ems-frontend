import { focusField, FormContext, useFormValidation } from './formValidation';
import { waitForSubmissionFeedback } from '../../utils/submissionDelay';
import { createContext, useContext, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, IconButton, Stack, TextField, Tooltip, Typography, type TextFieldProps } from '@mui/material';
import { AttachFileOutlined, CloseRounded, UploadFileOutlined } from '@mui/icons-material';
import { ApiError } from '../../api/client';
import { useAuthText } from '../auth/text';
import { toast } from 'sonner';

const DialogContext = createContext<{ close: () => void; setBusy: (busy: boolean) => void; destructive: boolean } | null>(null);
export function WorkspaceField({ name, helperText, maxLength, htmlInput, ...props }: TextFieldProps & {
  name: string; maxLength?: number; htmlInput?: InputHTMLAttributes<HTMLInputElement> & { 'data-positive-id'?: boolean };
}) {
  const { errors, clear } = useContext(FormContext);
  return <TextField {...props} name={name} fullWidth error={!!errors[name]} helperText={errors[name] || helperText}
    onChange={event => { clear(name); props.onChange?.(event); }}
    slotProps={{ ...props.slotProps, htmlInput: { ...htmlInput, maxLength }, formHelperText: { role: errors[name] ? 'alert' : undefined } }} />;
}
export function WorkspaceFileField() {
  const t = useAuthText();
  const { errors, clear } = useContext(FormContext);
  const id = useId();
  const [filename, setFilename] = useState('');
  return <Box>
    <Stack component="label" direction="row" spacing={2} sx={{
      position: 'relative', alignItems: 'center', p: 2, border: 1, borderStyle: 'dashed',
      borderRadius: '12px', borderColor: errors.file ? 'error.main' : 'divider',
      bgcolor: 'action.hover', cursor: 'pointer',
      '&:has(input:not(:disabled)):hover': { borderColor: errors.file ? 'error.main' : 'primary.main' },
      '&:focus-within': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      '&:has(input:disabled)': { cursor: 'default', opacity: 0.65 },
    }}>
      <Box sx={{
        display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0,
        border: 1, borderColor: 'divider', borderRadius: '10px', color: 'primary.main',
      }}>
        {filename ? <AttachFileOutlined /> : <UploadFileOutlined />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2" noWrap dir={filename ? 'auto' : undefined} title={filename || undefined}>
          {filename || t('chooseUploadFile')}
        </Typography>
        <Typography id={id} variant="body2" color="text.secondary">
          {filename ? t('replaceUploadFile') : t('uploadFileFormats')}
        </Typography>
      </Box>
      <Box component="input" type="file" name="file" required accept="application/pdf,image/png,image/jpeg"
        aria-label={t('uploadFile')} aria-invalid={!!errors.file}
        aria-describedby={errors.file ? id + ' ' + id + '-error' : id}
        onChange={event => {
          setFilename(event.currentTarget.files?.[0]?.name ?? '');
          clear('file');
        }}
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'inherit' }} />
    </Stack>
    {errors.file && <Typography id={id + '-error'} role="alert" variant="body2" color="error.main" sx={{ mt: 1 }}>
      {errors.file}
    </Typography>}
  </Box>;
}

export function ModalHeader({ id, title, description, onClose, closeDisabled = false }: {
  id: string; title: ReactNode; description: ReactNode; onClose: () => void; closeDisabled?: boolean;
}) {
  const t = useAuthText();
  return <Box component="header" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, px: 3, pt: 2.5, pb: 1.5 }}>
    <Box sx={{ minWidth: 0 }}>
      <Typography id={id} component="h2" variant="h6" sx={{ lineHeight: 1.35 }}>{title}</Typography>
      <Typography id={id + '-description'} component="p" variant="body2" color="text.secondary" sx={{ mt: .5, mb: 0, fontWeight: 400 }}>
        {description}
      </Typography>
    </Box>
    <IconButton aria-label={t('close')} disabled={closeDisabled} onClick={onClose} edge="end" size="small" sx={{ mt: -.5, flexShrink: 0 }}>
      <CloseRounded />
    </IconButton>
  </Box>;
}

export function Edit({ title, children, save, done }: { title: string; children?: ReactNode; save: (data: FormData) => Promise<unknown>; done?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const validation = useFormValidation();
  const lock = useRef(false);
  const t = useAuthText();
  const dialog = useContext(DialogContext);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    setMessage('');
    if (!validation.check(form)) return;
    const data = new FormData(form);
    for (const input of form.querySelectorAll<HTMLInputElement>('input[type="file"][name]:not(:disabled)')) {
      const file = input.files?.[0];
      if (file) data.set(input.name, file);
    }
    lock.current = true; setBusy(true); dialog?.setBusy(true);
    try { await waitForSubmissionFeedback(); await save(data); toast.success(t('savedWorkspace')); done?.(); dialog?.close(); }
    catch (failure) {
      if (failure instanceof ApiError) {
        validation.setErrors(failure.fields);
        focusField(form, Object.keys(failure.fields)[0] || '');
      }
      setMessage(failure instanceof Error ? failure.message : t('retry'));
    } finally { lock.current = false; setBusy(false); dialog?.setBusy(false); }
  }
  return <Box component="form" noValidate aria-busy={busy} onSubmit={submit}
    onBlur={validation.onBlur} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
    <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}><FormContext.Provider value={validation}>
      <Stack component="fieldset" disabled={busy} useFlexGap spacing={2.5} sx={{ p: 0, m: 0, border: 0, minWidth: 0 }}>{children}</Stack>
    </FormContext.Provider>{message && <Alert severity="error" sx={{ mt: 2 }}>{message}</Alert>}</DialogContent>
    <DialogActions disableSpacing sx={{ px: { xs: 2, sm: 3 }, py: 2, borderTop: 1, borderColor: 'divider', gap: 1 }}>
      {dialog && <Button color="inherit" disabled={busy} onClick={dialog.close}>{t('cancel')}</Button>}
      <Button type="submit" variant="contained" color={dialog?.destructive ? 'error' : 'primary'} loading={busy} disabled={busy}>{title}</Button>
    </DialogActions>
  </Box>;
}

export function ActionDialog({ title, description, children, icon, destructive = false, primary = false, fullWidth = false, compact = false, tabIndex, maxWidth = "sm" }: {
  title: string; description?: ReactNode; children: ReactNode; icon?: ReactNode; destructive?: boolean; primary?: boolean; fullWidth?: boolean; compact?: boolean; tabIndex?: number; maxWidth?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const t = useAuthText();
  const close = () => setOpen(false);
  return <>
    {compact && icon ? <Tooltip title={title}><IconButton aria-label={title} tabIndex={tabIndex} color={destructive ? 'error' : 'primary'} onClick={() => setOpen(true)} sx={{ width: 40, height: 40 }}>{icon}</IconButton></Tooltip> :
      <Button variant={primary ? 'contained' : 'outlined'} color={destructive ? 'error' : 'primary'} fullWidth={fullWidth} startIcon={icon} onClick={() => setOpen(true)} sx={{ flexShrink: 0 }}>{title}</Button>}
    <Dialog open={open} onClose={() => { if (!busy) close(); }} fullWidth maxWidth={maxWidth} aria-labelledby={id} aria-describedby={id + '-description'}>
      <ModalHeader id={id} title={title} description={description ?? t('modalDefaultDescription')} closeDisabled={busy} onClose={close}/>
      <DialogContext.Provider value={{ close, setBusy, destructive }}>{children}</DialogContext.Provider>
    </Dialog>
  </>;
}
