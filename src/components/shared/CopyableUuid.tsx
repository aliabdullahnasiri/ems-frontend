import { useState } from 'react';
import { Box, ButtonBase, Chip, Portal, Snackbar, Tooltip } from '@mui/material';
import { useAuthText } from '../auth/text';

export function CopyableUuid({ uuid, tabIndex, variant = 'table' }: { uuid: string; tabIndex?: number; variant?: 'table' | 'badge' }) {
 const t = useAuthText();
 const [notice, setNotice] = useState<string>();
 async function copy() {
  try {
   await navigator.clipboard.writeText(uuid);
   setNotice(t('uuidCopied'));
  } catch {
   setNotice(t('uuidCopyFailed'));
  }
 }

 return <>
  <Box dir="ltr" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minWidth: 0, maxWidth: '100%' }}>
   <Tooltip title={t('copyUuid')}>
    {variant === 'badge' ? <Chip component="button" type="button" size="small" variant="outlined" clickable
     dir="ltr" tabIndex={tabIndex} aria-label={t('copyUuid') + ' ' + uuid}
     onClick={() => void copy()} label={<bdi>{uuid.slice(0, 12)}</bdi>}/>
    : <ButtonBase type="button" dir="ltr" tabIndex={tabIndex}
     aria-label={t('copyUuid') + ' ' + uuid} onClick={() => void copy()} disableRipple
     sx={{
      minWidth: 40, minHeight: 40, px: 1, py: 0.5, justifyContent: 'flex-start',
      borderRadius: '10px', color: 'text.secondary', fontSize: '0.75rem', fontWeight: 500,
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      transition: 'color 150ms ease, background-color 150ms ease, transform 150ms cubic-bezier(.2, 0, 0, 1)',
      '&:hover': { color: 'primary.main', backgroundColor: 'action.hover' },
      '&:active': { transform: 'scale(.96)' },
      '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:active': { transform: 'none' } },
     }}><bdi>{uuid.slice(0, 12)}</bdi></ButtonBase>}
   </Tooltip>
  </Box>
  <Portal>
   <Snackbar open={!!notice} message={notice} autoHideDuration={3000} onClose={() => setNotice(undefined)}/>
  </Portal>
 </>;
}
