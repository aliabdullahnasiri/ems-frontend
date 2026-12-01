import { ChoiceToggle } from './ChoiceToggle';
import { RecordPicker, type RecordOption } from './RecordPicker';
import { useId, useState, type ReactNode } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, Stack } from '@mui/material';
import { TuneRounded } from '@mui/icons-material';
import { useAuthText } from '../auth/text';
import { DateInput } from './DateInput';
import { dateFormat, parseDate } from './dateValue';
import { ModalHeader } from './WorkspaceForms';
import { SearchInput } from './Contracts';

export type FilterField = { key: string; label: string } & (
 { type: 'search' | 'date' } |
 { type: 'select'; options: RecordOption[]; allLabel: string; allowNumericId?: boolean; toggle?: boolean }
);

export function TableFilters({ children, label, fields, values, onChange, onOpen, advanced = false, showActive = !advanced }: {
 children?: ReactNode;
 label: string;
 onOpen?: () => void;
 advanced?: boolean;
 showActive?: boolean;
 fields: readonly FilterField[];
 values: Record<string, string>;
 onChange: (values: Record<string, string>) => void;
}) {
 const t = useAuthText();
 const active = showActive ? fields.filter(field => values[field.key]?.trim()) : [];
 const update = (key: string, value: string) => onChange({ ...values, [key]: value });
 const titleId = useId();
 const [draft, setDraft] = useState<Record<string, string> | null>(null);
 const renderFields = (controls: readonly FilterField[], inputValues: Record<string, string>,
  change: (key: string, value: string) => void) =>
  <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gridTemplateColumns: advanced ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))', gap: 1.25 }}>
   {controls.map(field => {
    const value = inputValues[field.key] ?? '';
    if (field.type === 'date') return <DateInput key={field.key} label={field.label} value={parseDate(value)}
     onChange={(date, error) => { if (!error) change(field.key, date?.format(dateFormat) ?? ''); }}/>;
    if (field.type === 'select' && field.toggle) return <ChoiceToggle key={field.key} name={field.key} label={field.label}
     options={[{ value: '', label: field.allLabel }, ...field.options]} value={value} onChange={next => change(field.key, next)}/>;
    if (field.type === 'select') return <RecordPicker key={field.key} name={field.key} label={field.label} allowNumericId={field.allowNumericId}
     options={[{ value: '', label: field.allLabel }, ...field.options]} value={value} onChange={next => change(field.key, next)}/>;
    return <SearchInput key={field.key} label={field.label} value={value} onChange={next => change(field.key, next)}/>;
   })}
  </Box>;
 return <Stack role="group" aria-label={label} spacing={showActive ? 1.25 : undefined} sx={{ minWidth: 0, flex: advanced ? undefined : 1 }}>
  <Stack direction={children ? { xs: 'column', sm: 'row' } : 'row'} sx={{ gap: 1, flexWrap: 'wrap',
   alignItems: children ? { xs: 'stretch', sm: 'center' } : 'center' }}>
   {!advanced && renderFields(fields, values, update)}
   {advanced && <Button variant="outlined" startIcon={<TuneRounded/>} onClick={() => { onOpen?.(); setDraft({ ...values }); }}>
    {t('advancedTableFilters')}
   </Button>}
   {children}
  </Stack>
  {advanced && draft && <Dialog open fullWidth maxWidth="xs" aria-labelledby={titleId} aria-describedby={titleId + '-description'}
   onClose={() => setDraft(null)} slotProps={{ paper: { sx: { borderRadius: '24px' } } }}>
   <ModalHeader id={titleId} title={t('advancedTableFilters') + ' · ' + label}
    description={t('filterDialogDescription')} onClose={() => setDraft(null)}/>
   <DialogContent dividers>
    <Stack sx={{ pt: 1 }}>
     {renderFields(fields, draft, (key, value) => setDraft(current => ({ ...current, [key]: value })))}
    </Stack>
   </DialogContent>
   <DialogActions sx={{ flexWrap: 'wrap', gap: .75 }}>
    <Button onClick={() => setDraft({})} sx={{ marginInlineEnd: 'auto' }}>{t('clearTableFilters')}</Button>
    <Button onClick={() => setDraft(null)}>{t('cancel')}</Button>
    <Button variant="contained" onClick={() => { onChange(draft); setDraft(null); }}>{t('applyTableFilters')}</Button>
   </DialogActions>
  </Dialog>}

  {active.length > 0 && <Stack direction="row" sx={{ alignItems: 'center', gap: .75, flexWrap: 'wrap' }}>
   {active.map(field => {
    const value = values[field.key];
    const caption = field.type === 'select' ? field.options.find(option => option.value === value)?.label ?? value : value;
    return <Chip key={field.key} size="small" variant="outlined" sx={{ maxWidth: '100%' }}
     label={<>{field.label} · <bdi>{caption}</bdi></>} onDelete={() => update(field.key, '')}/>;
   })}
   <Button size="small" onClick={() => onChange({})}>{t('clearTableFilters')}</Button>
  </Stack>}

 </Stack>;
}
