import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function files(d){return fs.readdirSync(d,{withFileTypes:true}).filter(x=>!['node_modules','generated-client','.git'].includes(x.name)).flatMap(x=>x.isDirectory()?files(path.join(d,x.name)):[path.join(d,x.name)]);}
const errors=[];let count=0;
for(const f of files(root).filter(x=>x.endsWith('.md'))){count++;const s=fs.readFileSync(f,'utf8');if((s.match(/```/g)||[]).length%2)errors.push([f,'unbalanced fences']);for(const m of s.matchAll(/\]\(([^)]+)\)/g)){let link=m[1];if(/^[a-z]+:/i.test(link)||link.startsWith('#'))continue;link=link.split('#')[0];if(link&&!fs.existsSync(path.resolve(path.dirname(f),link)))errors.push([path.relative(root,f),link]);}}
if(errors.length){console.error(errors);process.exitCode=1;}else console.log(`PASS: ${count} Markdown files, all local file links resolved.`);
