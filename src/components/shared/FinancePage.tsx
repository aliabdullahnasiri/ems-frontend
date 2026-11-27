import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { useSession } from '../../context/Session';
import { workingShop } from '../../context/shopSelection';
import { sessionVersion } from '../../api/client';
import type { OrganizationData } from '../../api/generated';
import { RequestState } from './Contracts';
import { FinancialSetup, type FinanceSectionName } from './FinancialSetup';
import type { FinanceShop } from './ShopSettings';
import { useResource } from './useResource';

const titles = { currencies: 'financeCurrencies', cashboxes: 'financeCashboxes', ledger: 'financeHistory' } as const;
const descriptions = {
 currencies: 'financeCurrenciesDescription',
 cashboxes: 'financeCashboxesDescription',
 ledger: 'financeHistoryDescription',
} as const;

export function FinancePage({ section }: { section: FinanceSectionName }) {
 const t = useAuthText();
 const { direction } = useLocale();
 const { context } = useSession();

 const [revision, setRevision] = useState(0);
 const refresh = () => setRevision(value => value + 1);
 const version = sessionVersion();
 const organization = useResource<OrganizationData>('/auth/organization', version + revision);
 const shops = useResource<FinanceShop[]>(section !== 'currencies' ? '/shops' : '', version + revision, true);
 const error = organization?.error || shops?.error;
 const loading = !organization || (section !== 'currencies' && !shops);
 const grants = context?.permissions ?? [];
 return <Stack spacing={2.5} sx={{ minWidth: 0 }}>
  <Box dir={direction}>
   <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
    <Box sx={{ textAlign: 'start' }}>
     <Typography component="h1" variant="h4" sx={{ textAlign: 'start' }}>{t(titles[section])}</Typography>
     <Typography variant="body2" color="text.secondary" dir={direction} sx={{ mt: .75, textAlign: 'start' }}>
      {t(descriptions[section])}
     </Typography>
    </Box>
    <Button component={Link} to="/organizations" variant="contained" sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, flexShrink: 0 }}
     endIcon={<ArrowForwardRounded sx={{ transform: direction === 'rtl' ? 'rotate(180deg)' : undefined }}/>}>
     {t('manageOrganizations')}
    </Button>
   </Stack>
  </Box>
  <Paper sx={{ p: { xs: 2, md: 3 }, minWidth: 0, borderRadius: '24px' }}>
   {error ? <Alert severity="error" action={<Button color="inherit" onClick={refresh}>{t('retry')}</Button>}>{error}</Alert>
    : loading ? <RequestState loading/>
    : <FinancialSetup key={version + ':' + section} section={section} shop={workingShop(shops?.data ?? [], context?.user_id, context?.organization_id)} grants={grants}
     organizationName={organization?.data?.name} owner={organization?.data?.owner_id === context?.user_id}/>}
  </Paper>
 </Stack>;
}
