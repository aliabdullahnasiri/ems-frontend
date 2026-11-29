import { Alert, Box, Link, Stack, Typography } from '@mui/material';
import { BadgeOutlined, LocationOnOutlined, NotesRounded, PhoneOutlined } from '@mui/icons-material';
import type { ContactData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { CopyableUuid } from '../shared/CopyableUuid';
import { normalizeDigits } from '../shared/financeValues';

export function ContactProfile({ contact, identity }: { contact: ContactData; identity: boolean }) {
  const t = useAuthText();
  const number = normalizeDigits(contact.phone ?? '').replace(/[\s().-]/g, '');
  const dialable = /^\+?\d+$/.test(number);
  const fields = [
    { label: t('phone'), value: contact.phone, icon: PhoneOutlined, phone: true },
    { label: t('address'), value: contact.location, icon: LocationOnOutlined },
    ...(identity ? [{ label: t('contactIdentity'), value: contact.identification, icon: BadgeOutlined }] : []),
  ];
  return <Stack spacing={2}>
    <Box component="section" sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', overflow: 'hidden' }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap',
        px: { xs: 2, sm: 3 }, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>
        <Typography component="h3" variant="h6">{t('contactInformation')}</Typography>
        <Stack direction="row" sx={{ alignItems: 'center', gap: .75 }}>
          <Typography variant="caption" color="text.secondary">UUID</Typography>
          <CopyableUuid uuid={contact.uuid} variant="badge"/>
        </Stack>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'minmax(0,1.25fr) minmax(0,1fr)' } }}>
        <Box component="dl" sx={{ m: 0, px: { xs: 2, sm: 3 }, py: .5 }}>
          {fields.map(({ label, value, icon: Icon, phone }) => <Box key={label} sx={{
            display: 'grid', gridTemplateColumns: '20px minmax(0,1fr)', columnGap: 1.5, py: 1.5,
            '& + &': { borderTop: 1, borderColor: 'divider' },
          }}>
            <Icon aria-hidden sx={{ gridRow: 'span 2', mt: .25, fontSize: 19, color: 'text.secondary' }}/>
            <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
            <Typography component="dd" variant="body1" sx={{ m: 0, fontWeight: value ? 500 : 400,
              color: value ? 'text.primary' : 'text.secondary', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {phone && dialable ? <Link href={'tel:' + number} underline="hover"><bdi dir="ltr">{value}</bdi></Link>
                : <bdi dir={phone ? 'ltr' : 'auto'}>{value || t('notRecorded')}</bdi>}
            </Typography>
          </Box>)}
        </Box>
        <Box component="section" sx={{ bgcolor: 'action.hover', p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1 }}>
            <NotesRounded fontSize="small" color="action"/>
            <Typography component="h4" variant="subtitle2">{t('contactNotes')}</Typography>
          </Stack>
          <Typography variant="body2" sx={{ maxWidth: '65ch', lineHeight: 1.75, overflowWrap: 'anywhere',
            whiteSpace: 'pre-wrap', color: contact.notes ? 'text.primary' : 'text.secondary' }}>
            <bdi>{contact.notes || t('noContactNotes')}</bdi>
          </Typography>
        </Box>
      </Box>
    </Box>
    {!!contact.likely_duplicate_uuids.length && <Alert severity="warning">{t('contactDuplicate')}</Alert>}
  </Stack>;
}
