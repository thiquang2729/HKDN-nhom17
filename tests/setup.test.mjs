import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

test('setup adds auth settings without overwriting existing configuration', () => {
  const root = mkdtempSync(join(tmpdir(), 'hkdn-setup-'));
  try {
    mkdirSync(join(root, 'scripts'));
    mkdirSync(join(root, 'apps', 'web'), { recursive: true });
    copyFileSync(new URL('../scripts/setup.mjs', import.meta.url), join(root, 'scripts', 'setup.mjs'));
    copyFileSync(new URL('../.env.example', import.meta.url), join(root, '.env.example'));
    writeFileSync(join(root, '.env'), 'POSTGRES_PASSWORD=existing-password\nWEB_ORIGIN=http://localhost:3999\n');
    const run = () => execFileSync(process.execPath, [join(root, 'scripts', 'setup.mjs')], { stdio: 'pipe' });
    run();
    const contents = readFileSync(join(root, '.env'), 'utf8');
    assert.match(contents, /^POSTGRES_PASSWORD=existing-password$/m);
    assert.match(contents, /^WEB_ORIGIN=http:\/\/localhost:3999$/m);
    for (const key of ['JWT_SECRET', 'OTP_SECRET', 'MAIL_ENCRYPTION_KEY']) {
      assert.match(contents, new RegExp(`^${key}=[a-f0-9]{64}$`, 'm'));
    }
    assert.equal(readFileSync(join(root, 'apps', 'web', '.env.local'), 'utf8'), 'NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1\n');
    run();
    assert.equal(readFileSync(join(root, '.env'), 'utf8'), contents);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
