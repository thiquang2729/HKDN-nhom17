import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const env=resolve(root,'.env');
const template=readFileSync(resolve(root,'.env.example'),'utf8');
const existed=existsSync(env);
let text=existed?readFileSync(env,'utf8'):template;
if(existed){
  const keys=new Set([...text.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map(match=>match[1]));
  const missing=template.split(/\r?\n/).filter(line=>/^[A-Z][A-Z0-9_]*=/.test(line)&&!keys.has(line.split('=')[0]));
  if(missing.length)text+='\n# Configuration added after auth integration\n'+missing.join('\n')+'\n';
}
{
  const dbPassword=randomBytes(24).toString('hex');
  text=text.replaceAll('REPLACE_WITH_GENERATED_PASSWORD',dbPassword).replace('REPLACE_WITH_64_HEX_CHARACTERS',randomBytes(32).toString('hex'));
  text=text.replaceAll('REPLACE_WITH_ANOTHER_64_HEX_CHARACTERS',()=>randomBytes(32).toString('hex'));
  writeFileSync(env,text,{mode:0o600});console.log(existed?'Giữ cấu hình hiện có và bổ sung biến còn thiếu.':'Đã tạo .env và khóa ngẫu nhiên. Không chia sẻ file này.');
}
const contents=readFileSync(env,'utf8');
const api=(contents.match(/^NEXT_PUBLIC_API_URL=(.*)$/m)?.[1]||'http://localhost:4000/api/v1').trim();
writeFileSync(resolve(root,'apps/web/.env.local'),`NEXT_PUBLIC_API_URL=${api}\n`);
console.log('Đã đồng bộ địa chỉ API cho Next.js (cổng 3002). Điền SMTP_USER và SMTP_PASS trong .env, rồi chạy pnpm smtp:check.');
