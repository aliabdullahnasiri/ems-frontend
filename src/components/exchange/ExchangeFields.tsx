import { RecordPicker } from '../shared/RecordPicker';
import { WorkspaceField } from '../shared/WorkspaceForms';
import { normalizeDigits } from '../shared/financeValues';

export type Choice = { id: number; label: string; uuid?: string };

/** Operators without lookup permission can enter the server's numeric reference. */
export function ReferenceField({ label, name, choices, value, change, optional }: {
  label: string; name: string; choices?: Choice[]; value: string; change: (id: string) => void; optional?: string;
}) {
  if (!choices) return <WorkspaceField required={!optional} name={name} label={label + ' (ID)'} value={value}
    helperText={optional} onChange={event => change(normalizeDigits(event.target.value))}
    htmlInput={{ inputMode: 'numeric', 'data-positive-id': true }} />;
  return <RecordPicker name={name} label={label} required={!optional} hint={optional} value={value} onChange={change}
    options={choices.map(choice => ({ ...choice, value: String(choice.id) }))}/>;
}
