// Pages artifact. Keep editable source files and stable public paths.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
execFileSync(process.execPath,['scripts/check.mjs'],{stdio:'inherit'});
const sw=fs.readFileSync('sw.js','utf8');
const list=new Set(['index.html','sw.js','version.js',...['CORE','OPTIONAL_ASSETS'].flatMap(k=>
  JSON.parse(sw.split('const '+k+'=')[1].split(';')[0]).filter(x=>x!=='./').map(x=>x.split('?')[0].slice(2)))]);
let before=0,after=0;
for(const file of list){
  if(path.isAbsolute(file)||file.includes('..'))throw Error(file);
  const output=path.join('dist',file);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  let data=fs.readFileSync(file);before+=data.length;
  const loader=path.extname(file).slice(1);
  if(['js','css'].includes(loader)&&file!=='version.js'){
    // Cross-file classic scripts use global names. Avoid identifier mangling.
    data=Buffer.from(transformSync(data.toString(),{loader,minifyWhitespace:true,minifySyntax:false,
      minifyIdentifiers:false,charset:'utf8',legalComments:'inline',target:'es2022'}).code);
  }
  fs.writeFileSync(output,data);after+=data.length;
}
console.log('Production bytes',before,'=>',after);
