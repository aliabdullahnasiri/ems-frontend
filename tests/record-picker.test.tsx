import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RecordPicker } from '../src/components/shared/RecordPicker';
import { ValidatedForm } from '../src/components/shared/ValidatedForm';

afterEach(cleanup);
const choices = [
  { value: '12', label: 'Kabul', detail: 'uuid-west' },
  { value: '35', label: 'Kabul', detail: 'uuid-east' },
];

test('keyboard selection submits the matching ID and editing clears that identity', () => {
  const submit = vi.fn();
  function Example() {
    const [value, setValue] = useState('12');
    return <ValidatedForm onSubmit={event => submit(new FormData(event.currentTarget).get('shop'))}>
      <RecordPicker required name="shop" label="Shop" value={value} onChange={setValue} options={choices}/>
      <button>Save</button>
    </ValidatedForm>;
  }
  render(<Example/>);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'east' } });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.click(screen.getByText('Save'));
  expect(submit).toHaveBeenCalledWith('35');
  fireEvent.change(input, { target: { value: 'unknown' } });
  fireEvent.click(screen.getByText('Save'));
  expect(submit).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(input);
});

test('multi-select retains existing assignments and submits only remaining chips', () => {
  const { container } = render(<form><RecordPicker multiple name="roles" label="Roles"
    defaultValues={['12']} options={choices}/></form>);
  const data = () => new FormData(container.querySelector('form')!).getAll('roles');
  const input = screen.getByRole('combobox');
  expect(data()).toEqual(['12']);
  fireEvent.change(input, { target: { value: 'east' } });
  fireEvent.click(screen.getByRole('option'));
  expect(data()).toEqual(['12', '35']);
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(data()).toEqual(['12']);
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(data()).toEqual([]);
});

test('history filters accept a historical ID in local digits and reject arbitrary text', () => {
  const change = vi.fn();
  render(<RecordPicker allowNumericId name="cashier_id" label="Cashier" options={[]} value="" onChange={change}/>);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'unknown' } });
  expect(screen.queryByRole('option')).toBeNull();
  fireEvent.change(input, { target: { value: '۴۲' } });
  fireEvent.click(screen.getByRole('option', { name: '#42' }));
  expect(change).toHaveBeenCalledWith('42');
});

test('currency options show a dot-separated description and shortened UUID and match the full UUID', () => {
  const uuid = '728b694d-c6a5-425f-ad4b-1a5942aa8626';
  render(<RecordPicker name="currency" label="Currency" value="" onChange={() => {}}
    options={[{ value: '7', label: 'AFN', uuid }]}/>);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: uuid } });
  const option = screen.getByRole('option', { name: 'AFN' });
  expect(option.textContent).toContain('Afghan Afghani · 728b694d-c6a');
  expect(screen.getByTitle(uuid).textContent).toBe(uuid.slice(0, 12));
  expect(option.textContent).not.toContain(uuid);
  expect(option.getAttribute('aria-description')).toContain(uuid);
});
