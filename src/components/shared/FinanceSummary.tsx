import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { useLocale } from '../../i18n/locale';

export function FinanceSummary({ label, name, icon, details, action, heading = 'h2', inline = false, borderRadius = '24px' }: {
 label?: string; name: string; icon: ReactNode; details?: ReactNode; action?: ReactNode;
 heading?: 'h2' | 'h3'; inline?: boolean; borderRadius?: string;
}) {
 const { direction } = useLocale();
 return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={theme => ({
  p: 2, borderRadius, bgcolor: 'action.hover', alignItems: { sm: 'center' },
  ...(inline && {
   px: { xs: 1.5, sm: 2 }, py: 1.25, border: 1, borderColor: 'divider', borderRadius: 1,
   bgcolor: theme.palette.mode === 'dark' ? 'action.hover' : '#f7f7f8',
  }),
 })}>
  <Stack direction="row" spacing={inline ? 1 : 1.5} sx={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
   <Box sx={theme => ({
    display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0,
    borderRadius: '14px', bgcolor: 'background.paper', color: 'primary.main',
    ...(inline && {
     width: 24, height: 28, bgcolor: 'transparent',
     color: theme.palette.mode === 'dark' ? 'primary.main' : '#002fa7',
    }),
   })}>{icon}</Box>
   <Box dir={direction} sx={{
    minWidth: 0, textAlign: 'start',
    ...(inline && { display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 2, rowGap: .5, flex: 1 }),
   }}>
    {label && <Typography variant="body2" color="text.secondary">{label}</Typography>}
    <Typography component={heading} variant="h6" sx={{
     overflowWrap: 'anywhere', textAlign: 'start',
     ...(inline && { fontSize: '1rem', fontWeight: 600, lineHeight: 1.75 }),
    }}>
     <bdi dir="auto">{name}</bdi>
    </Typography>
    {details}
   </Box>
  </Stack>
  {action && <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>{action}</Stack>}
 </Stack>;
}
