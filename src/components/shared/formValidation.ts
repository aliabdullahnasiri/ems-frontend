import { createContext, useState, type FocusEvent } from 'react';
import { useAuthText } from '../auth/text';
import { normalizeDigits } from './financeValues';

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type FieldRule = (field: Field) => string | undefined;
export const FormContext = createContext<{ errors: Record<string, string>; clear: (name: string) => void }>({
  errors: {}, clear: () => {},
});

function isField(element: EventTarget | null): element is Field {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement;
}

export function focusField(form: HTMLFormElement, name: string) {
  const field = form.elements.namedItem(name);
  if (!(field instanceof HTMLElement)) return;
  const select = field.parentElement?.querySelector<HTMLElement>('[role="combobox"]');
  (select ?? field).focus();
}

export function useFormValidation(rule?: FieldRule) {
  const t = useAuthText();
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validate(input: Field) {
    if (!input.name || input.matches(':disabled') || ['submit', 'button'].includes(input.type)) return '';
    if (input instanceof HTMLInputElement && input.type === 'file') {
      const file = input.files?.[0];
      if (!file) return input.required ? t('requiredField') : '';
      if (file.size === 0 || file.size > 5 * 1024 * 1024) return t('invalidFileSize');
      return ['application/pdf', 'image/png', 'image/jpeg'].includes(file.type) ? '' : t('invalidFileType');
    }
    if (input instanceof HTMLInputElement && ['checkbox', 'radio'].includes(input.type)) {
      return input.required && !input.checked ? t('requiredField') : '';
    }
    const value = input.value.trim();
    if (!value) return input.required ? t('requiredField') : '';
    if ('maxLength' in input && input.maxLength > 0 && value.length > input.maxLength)
      return t('maximumLength').replace('{count}', String(input.maxLength));
    if (input.name === 'slug' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) return t('invalidSlug');
    if (['uuid', 'user_uuid'].includes(input.name) && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) return t('invalidUuid');
    if (input.name === 'preferred_language' && !['en', 'fa', 'ps'].includes(value)) return t('invalidLanguage');
    if (input instanceof HTMLInputElement && input.inputMode === 'numeric') {
      const digits = normalizeDigits(value);
      if (input.dataset.positiveId && (!/^[1-9]\d*$/.test(digits) || !Number.isSafeInteger(Number(digits)))) return t('invalidNumericId');
    }
    return rule?.(input) ?? '';
  }
  function check(form: HTMLFormElement) {
    const issues: Record<string, string> = {};
    for (const field of Array.from(form.elements)) {
      if (!isField(field)) continue;
      const issue = validate(field);
      if (issue) issues[field.name] = issue;
    }
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) focusField(form, first);
    return !first;
  }
  function onBlur(event: FocusEvent<HTMLFormElement>) {
    const field = event.target;
    if (!isField(field) || !field.name) return;
    const issue = validate(field);
    setErrors(current => ({ ...current, [field.name]: issue }));
  }
  function clear(name: string) {
    setErrors(current => current[name] ? { ...current, [name]: '' } : current);
  }
  return { errors, clear, setErrors, onBlur, check };
}
