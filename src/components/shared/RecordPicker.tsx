import { useContext, useMemo, useState } from 'react';
import { Autocomplete, Box, Stack, TextField, Typography, createFilterOptions } from '@mui/material';
import { CheckRounded, CheckBoxOutlined, CheckBoxOutlineBlankOutlined, PaidOutlined, PersonOutlined, PointOfSaleOutlined, SwapHorizOutlined, TranslateOutlined, LabelOutlined } from '@mui/icons-material';
import { useLocale } from '../../i18n/locale';
import { useAuthText } from '../auth/text';
import { normalizeDigits } from './financeValues';
import { FormContext } from './formValidation';

export type RecordOption = { value: string; label: string; detail?: string; uuid?: string };
const filter = createFilterOptions<RecordOption>({
  stringify: option => [option.label, option.detail, option.uuid, option.value].filter(Boolean).join(' '),
});

const currencyFields = new Set(['currency', 'currency_id', 'base', 'quote', 'base_currency', 'quote_currency']);
const fieldIcons: Record<string, typeof LabelOutlined> = {
  customer: PersonOutlined, contact_id: PersonOutlined, cashier_id: PersonOutlined, role: PersonOutlined,
  box: PointOfSaleOutlined, cashbox_id: PointOfSaleOutlined, preferred_language: TranslateOutlined,
  direction: SwapHorizOutlined, side: SwapHorizOutlined,
};

type PickerProps = { name: string; label: string; options: RecordOption[]; hint?: string; required?: boolean } & (
  | { multiple?: false; allowNumericId?: boolean; value: string; onChange: (value: string) => void }
  | { multiple: true; defaultValues: string[] }
);

export function RecordPicker(props: PickerProps) {
  const { name, label, options, required, hint } = props;
  const t = useAuthText();
  const { locale } = useLocale();
  const currencyNames = useMemo(() => new Intl.DisplayNames(locale, { type: 'currency', fallback: 'none' }), [locale]);
  const isCurrency = currencyFields.has(name);
  const Icon = isCurrency ? PaidOutlined : fieldIcons[name] ?? LabelOutlined;
  function description(option: RecordOption) {
    if (!option.value) return t('pickerAll');
    if (isCurrency && /^[A-Z]{3}$/.test(option.label)) {
      const currencyName = option.label === 'IRT' ? t('iranianToman') : currencyNames.of(option.label);
      if (currencyName) return [currencyName, option.detail].filter(Boolean).join(' · ');
    }
    return option.detail || (option.uuid ? undefined : option.value === option.label ? label : label + ' · ' + option.value);
  }
  const { errors, clear } = useContext(FormContext);
  const [ids, setIds] = useState<string[]>(props.multiple ? props.defaultValues : []);
  const [query, setQuery] = useState<string>();
  // Historical filters can refer to a record that has since left the directory.
  const manualId = !props.multiple && props.allowNumericId ? normalizeDigits((query ?? props.value).trim()) : '';
  const choices = /^[1-9]\d*$/.test(manualId) && Number.isSafeInteger(Number(manualId)) && !options.some(o => o.value === manualId)
    ? [...options, { value: manualId, label: '#' + manualId }] : options;
  const selected = props.multiple ? options.filter(option => ids.includes(option.value))
    : choices.find(option => option.value === props.value) ?? null;
  const display = !Array.isArray(selected) && selected ? selected.label : '';
  const values = Array.isArray(selected) ? selected : selected ? [selected] : [];
  return <Box sx={{ minWidth: 0, flex: 1 }}>
    <Autocomplete<RecordOption, boolean> fullWidth multiple={!!props.multiple} disableCloseOnSelect={props.multiple}
      forcePopupIcon={false}
      slotProps={{ popper: { modifiers: [{ name: 'offset', options: { offset: [0, 6] } }] } }}
      inputValue={query ?? display}
      onBlur={() => setQuery(undefined)}
      onInputChange={(_, text, reason) => {
        if (reason === 'input') {
          setQuery(text);
          if (!props.multiple && props.value && text !== display) props.onChange('');
        } else if (reason !== 'reset') setQuery(undefined);
      }}
      options={choices} value={selected} filterOptions={(rows, state) => filter(rows, props.multiple || !props.allowNumericId ? state : { ...state, inputValue: normalizeDigits(state.inputValue) })} autoHighlight
      getOptionKey={option => option.value} getOptionLabel={option => option.label}
      isOptionEqualToValue={(a, b) => a.value === b.value} noOptionsText={t('noMatchingRows')}
      onChange={(_, next) => {
        setQuery(undefined);
        clear(name);
        if (props.multiple && Array.isArray(next)) setIds(next.map(option => option.value));
        if (!props.multiple && !Array.isArray(next)) props.onChange(next?.value ?? '');
      }}
      renderOption={({ key, ...attributes }, option, state) => {
        const detail = description(option);
        return <li key={key} {...attributes} aria-label={option.label} aria-description={[detail, option.uuid].filter(Boolean).join(' · ')}>
          <Stack direction="row" sx={{ width: '100%', alignItems: 'center', gap: 1.5, py: .25 }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 34, height: 34, flexShrink: 0,
              borderRadius: '10px', bgcolor: 'action.hover', color: 'text.secondary' }}>
              <Icon fontSize="small"/>
            </Box>
            <Box sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
              <Typography component="div" variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>{option.label}</Typography>
              <Typography component="div" variant="caption" color="text.secondary" sx={{ mt: '1px', lineHeight: 1.2 }}>
                {detail && <bdi>{detail}</bdi>}
                {detail && option.uuid && ' · '}
                {option.uuid && <bdi dir="ltr" title={option.uuid}>{option.uuid.slice(0, 12)}</bdi>}
              </Typography>
            </Box>
            {props.multiple ? (state.selected ? <CheckBoxOutlined color="primary"/> : <CheckBoxOutlineBlankOutlined color="action"/>)
              : state.selected && <CheckRounded color="primary" fontSize="small"/>}
          </Stack>
        </li>;
      }}
      renderInput={params => <TextField {...params}
        sx={{
          display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)',
          '& .MuiOutlinedInput-root, & .MuiInputLabel-root': { gridArea: '1 / 1' },
          '& .MuiInputLabel-root:not(.MuiInputLabel-shrink)': {
            position: 'relative', alignSelf: 'center', justifySelf: 'start', '--outlined-label-offset': '0px',
          },
        }}
        slotProps={{ ...params.slotProps, input: { ...params.slotProps.input, endAdornment: null } }}
        label={label} required={required} error={!!errors[name]} helperText={errors[name] || hint}/>}
    />
    {values.map(option => <input key={option.value} type="hidden" name={name} value={option.value}/>)}
    {required && !values.length && <input type="hidden" name={name} value="" required/>}
  </Box>;
}

export function DefaultRecordPicker({ defaultValue, ...props }: {
  defaultValue: string; name: string; label: string; options: RecordOption[];
}) {
  const [value, setValue] = useState(defaultValue);
  return <RecordPicker {...props} required value={value} onChange={setValue}/>;
}
