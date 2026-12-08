import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const req=createRequire(path.join(root,'package.json'));
const env={...process.env,DATABASE_URL:process.env.DATABASE_URL||'mysql://validation:validation@127.0.0.1:3306/schema_validation'};
const r=spawnSync(process.execPath,[req.resolve('prisma/build/index.js'),'validate','--schema',path.join(root,'database/schema.prisma')],{cwd:root,env,stdio:'inherit'});
process.exitCode=r.status??1;
