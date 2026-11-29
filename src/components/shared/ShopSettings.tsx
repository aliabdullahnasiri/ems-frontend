import { DefaultRecordPicker } from './RecordPicker';
import { Alert, Box, DialogContent, Skeleton, Stack, Typography } from '@mui/material';
import { request } from '../../api/client';
import type { SettingsData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { useResource } from './useResource';
import { Edit, WorkspaceField } from './WorkspaceForms';

export type FinanceShop = { id: number; uuid: string; name: string; is_active: boolean };

export function ShopSettings({ shop, editable, refresh }: { shop: FinanceShop; editable: boolean; refresh: () => void }) {
  const t = useAuthText();
  const { t: ui, direction } = useLocale();
  const path = '/settings?shop_id=' + shop.id;
  const settings = useResource<SettingsData>(path);
  if (settings?.error) return <DialogContent><Alert severity="error">{settings.error}</Alert></DialogContent>;
  if (!settings?.data) return <DialogContent><Skeleton variant="rounded" height={80} /></DialogContent>;
  const data = settings.data;
  const lengths = { name: 150, address: 500, phone: 50, receipt_footer: 1000, logo_reference: 500 } as const;
  if (!editable) return <DialogContent><Stack component="dl" spacing={1.5} sx={{ m: 0, overflowWrap: 'anywhere' }}>
    {[...Object.keys(lengths) as (keyof typeof lengths)[], 'preferred_language' as const].map(key =>
      <Box key={key}><Typography component="dt" variant="body2" color="text.secondary">
        {key === 'preferred_language' ? ui('language') : t(key === 'name' ? 'nameLabel' : key)}
      </Typography><Typography component="dd" dir={direction} sx={{ m: 0, whiteSpace: 'pre-wrap', textAlign: 'start' }}><bdi dir="auto">{data[key] || '—'}</bdi></Typography></Box>
    )}
  </Stack></DialogContent>;
  return <Edit title={t('saveChanges')} done={refresh} save={form => request(path, { method: 'PATCH', body: JSON.stringify(
    Object.fromEntries([...form].map(([key, value]) => [key, String(value).trim() || null]))
  ) })}>
    {(Object.keys(lengths) as (keyof typeof lengths)[]).map(key => (
      <WorkspaceField key={key} name={key} maxLength={lengths[key]} label={t(key === 'name' ? 'nameLabel' : key)}
        required={key === 'name'} defaultValue={data[key] ?? ''} />
    ))}
    <DefaultRecordPicker name="preferred_language" label={ui('language')} defaultValue={data.preferred_language}
      options={[{ value: 'en', label: 'English' }, { value: 'fa', label: 'دری' }, { value: 'ps', label: 'پښتو' }]}/>
  </Edit>;
}

