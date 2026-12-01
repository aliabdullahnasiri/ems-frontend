import { isTauri, invoke } from '@tauri-apps/api/core';
import { request, sessionVersion } from '../../api/client';

export async function downloadPrivate(path: string, filename: string) {
  const version = sessionVersion();
  const { blob, disposition } = await request<{ blob: Blob; disposition: string | null }>(path, { cache: 'no-store' }, 'download');
  const suggested = disposition?.match(/filename="?([^";]+)"?/i)?.[1]?.trim();
  if (suggested && /^[\w.-]+$/.test(suggested)) filename = suggested;
  if (isTauri()) {
    const bytes = await blob.arrayBuffer();
    if (version !== sessionVersion()) throw new Error('Workspace changed');
    await invoke('save_download', bytes, { headers: { 'x-ems-filename': filename } });
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
