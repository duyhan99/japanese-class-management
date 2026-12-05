// AC1.3 — run the unit tests under several machine time zones.
// Results must be identical: business time is always Asia/Ho_Chi_Minh.
import { spawnSync } from 'node:child_process';

const zones = ['UTC', 'America/New_York', 'Asia/Ho_Chi_Minh'];
let failed = false;

for (const tz of zones) {
  console.log(`\n=== TZ=${tz} ===`);
  const r = spawnSync('npx', ['vitest', 'run'], {
    stdio: 'inherit',
    env: { ...process.env, TZ: tz },
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) failed = true;
}

process.exit(failed ? 1 : 0);
