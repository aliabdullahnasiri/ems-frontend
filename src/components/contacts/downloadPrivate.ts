import { request } from '../../api/client';

export async function downloadPrivate(path: string, filename: string) {
  const blob = await request<Blob>(path, { cache: 'no-store' }, true);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
