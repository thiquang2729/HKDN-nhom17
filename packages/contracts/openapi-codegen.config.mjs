import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString, COMMENT_HEADER } from 'openapi-typescript';

const input = new URL('../../.spec/api/openapi.yaml', import.meta.url);
const output = new URL('./src/generated/openapi.ts', import.meta.url);
const options = { defaultNonNullable: false };
const generated = COMMENT_HEADER + astToString(await openapiTS(input, options));

if (process.argv.includes('--check')) {
  // Git may check out CRLF on Windows. Ignore only this representation difference.
  const current = await readFile(output, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (current?.replace(/\r\n/g, '\n') !== generated.replace(/\r\n/g, '\n')) {
    console.error('Generated API types are missing or stale. Run pnpm generate.');
    process.exitCode = 1;
  } else {
    console.log('Generated API types are current.');
  }
} else {
  await mkdir(dirname(fileURLToPath(output)), { recursive: true });
  await writeFile(output, generated, 'utf8');
  console.log('Generated src/generated/openapi.ts from .spec/api/openapi.yaml.');
}
