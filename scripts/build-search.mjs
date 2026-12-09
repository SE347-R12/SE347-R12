import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = process.env.DEPLOY_TARGET === 'node' ? 'dist/client' : 'dist';
// Invoke the installed CLI with this Node runtime. Spawning `pnpm` directly
// cannot resolve Windows .cmd shims without a shell (ENOENT).
const pagefindCli = fileURLToPath(new URL('./runner/bin.cjs', import.meta.resolve('pagefind')));
const result = spawnSync(process.execPath, [pagefindCli, '--site', site], {
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
