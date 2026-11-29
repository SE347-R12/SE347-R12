import { spawnSync } from 'node:child_process';

const site = process.env.DEPLOY_TARGET === 'node' ? 'dist/client' : 'dist';
const result = spawnSync('pnpm', ['exec', 'pagefind', '--site', site], {
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
