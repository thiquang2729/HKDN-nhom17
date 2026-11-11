import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const target = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(target)) {
  console.log('.env exists; left unchanged.');
} else {
  let contents = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  for (const label of ['owner', 'runtime', 'identity']) {
    contents = contents.replaceAll(`replace-with-random-${label}-secret`, randomBytes(24).toString('hex'));
  }
  writeFileSync(target, contents, { flag: 'wx', mode: 0o600 });
  console.log('Created local .env with random secrets. Do not commit it.');
}
