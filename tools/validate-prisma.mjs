import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const req=createRequire(path.join(root,'package.json'));
const env={...process.env,HKDN_INTERNAL_DATABASE_URL:process.env.HKDN_INTERNAL_DATABASE_URL||'postgresql://validation:validation@127.0.0.1:1/schema_validation'};
const r=spawnSync(process.execPath,[req.resolve('prisma/build/index.js'),'validate','--schema',path.join(root,'database/internal/schema.prisma')],{cwd:root,env,stdio:'inherit'});
process.exitCode=r.status??1;
