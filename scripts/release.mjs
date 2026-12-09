import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const prev=fs.readFileSync('version.js','utf8');
const version=prev.match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
const [major,minor,patch=0]=version.split('.').map(Number);
const requested=process.argv[2]||'patch';
const next=requested==='patch'?[major,minor,patch+1].join('.'):requested==='minor'?[major,minor+1].join('.'):requested;
if(!/^\d+\.\d+(\.\d+)?$/.test(next)||next.localeCompare(version,'en',{numeric:true})<=0)throw Error('Use patch, minor or a higher release number');
const run=file=>execFileSync(process.execPath,['scripts/'+file+'.mjs'],{stdio:'inherit'});
try{
  fs.writeFileSync('version.js',prev.replace(/(CODEX_(?:DISPLAY_)?VERSION\s*=\s*")[\d.]+"/g,(_,prefix)=>prefix+next+'"'));
  run('build');run('check');
}catch(e){fs.writeFileSync('version.js',prev);run('build');throw e}
console.log('Prepared '+next+'. Run browser tests and review the diff before publishing.');
