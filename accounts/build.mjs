// Run after node scripts/build.mjs. Only the dedicated Worker serves this directory.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const output=path.resolve('accounts/public');
fs.rmSync(output,{recursive:true,force:true});
function write(file,body) {
  const name=path.resolve(output,file);
  assert(name.startsWith(output+path.sep));
  fs.mkdirSync(path.dirname(name),{recursive:true});
  fs.writeFileSync(name,body);
}
write('account-manifest.json',read('accounts/account-manifest.json'));
for(const icon of ['apple-touch-icon.png','icon-192.png','icon-512.png'])write(icon,fs.readFileSync(icon));
console.log('Built legacy install metadata only. The frontend serves all HTML.');
