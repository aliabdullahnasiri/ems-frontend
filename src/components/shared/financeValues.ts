export function normalizeDigits(value: string) {
 return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 0xf));
}

export function positiveDecimal(value: string, precision: number) {
 const normalized = normalizeDigits(value).replace('٫', '.');
 const [whole, fraction = ''] = normalized.split('.');
 if (!/^(0|[1-9]\d{0,17})(\.\d+)?$/.test(normalized) ||
     fraction.length > precision || !/[1-9]/.test(normalized)) return;
 return whole + (precision ? '.' + fraction.padEnd(precision, '0') : '');
}
