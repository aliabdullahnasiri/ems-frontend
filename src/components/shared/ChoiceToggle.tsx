import { useId, useState } from 'react';
import { FormControl, FormLabel, ToggleButton, ToggleButtonGroup } from '@mui/material';

type Option = { value: string; label: string };

export function ChoiceToggle({ label, name, options, value, defaultValue, onChange }: {
  label: string;
  name: string;
  options: Option[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const [local, setLocal] = useState(defaultValue ?? options[0]?.value ?? '');
  const selected = value ?? local;
  return <FormControl fullWidth>
    <FormLabel id={id} sx={{ mb: .75, typography: 'body2' }}>{label}</FormLabel>
    <ToggleButtonGroup exclusive fullWidth color="primary" aria-labelledby={id} value={selected}
      onChange={(_, next: string | null) => {
        if (next === null) return;
        if (value === undefined) setLocal(next);
        onChange?.(next);
      }}>
      {options.map(option => <ToggleButton key={option.value} value={option.value}
        sx={{ minHeight: 44, px: 1, lineHeight: 1.35, textTransform: 'none' }}>{option.label}</ToggleButton>)}
    </ToggleButtonGroup>
    <input type="hidden" name={name} value={selected}/>
  </FormControl>;
}
