import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const base = new URL(process.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1');
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
if (base.username || base.password || base.search || base.hash ||
    (base.protocol !== 'https:' && !(loopback && base.protocol === 'http:'))) {
  throw new Error('Set VITE_API_BASE_URL to an absolute HTTPS API URL or an HTTP loopback URL.');
}
const config = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
const csp = { ...config.app.security.csp, 'connect-src': ["'self'", 'ipc:', 'http://ipc.localhost', base.origin] };
const cli = createRequire(import.meta.url).resolve('@tauri-apps/cli/tauri.js');
const result = spawnSync(process.execPath, [cli, 'build', '--config', JSON.stringify({app:{security:{csp}}}), ...process.argv.slice(2)], {
  stdio: 'inherit', env: { ...process.env, VITE_API_BASE_URL: base.href },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
