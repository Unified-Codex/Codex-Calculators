// Pages artifact. Keep editable source files and stable public paths.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
import {shell} from './shell.mjs';
import {packDrops} from './catalog.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const {assets,files}=JSON.parse(fs.readFileSync('build-assets.json','utf8'));
fs.rmSync('dist',{recursive:true,force:true});
let before=0,after=0;
// The account site's game connection is online-only and served by Pages.
for(const file of [...assets,'sw.js','portau-link.html','tools/portau-link.js']){
  if(path.isAbsolute(file)||file.includes('..'))throw Error(file);
  const output=path.join('dist',file);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  let data=fs.readFileSync(file);before+=data.length;
  if(file==='sw.js')data=shell(fs.readFileSync('templates/sw.js','utf8'),files,p=>fs.readFileSync(path.join('dist',p)));
  if(file==='data/drops.json')data=Buffer.from(JSON.stringify(packDrops(JSON.parse(data))));
  const loader=path.extname(file).slice(1);
  if(['js','css'].includes(loader)&&file!=='version.js'){
    // Cross-file classic scripts use global names. Avoid identifier mangling.
    data=Buffer.from(transformSync(data.toString(),{loader,minifyWhitespace:true,minifySyntax:false,
      minifyIdentifiers:false,charset:'utf8',legalComments:'inline',target:'es2022'}).code);
  }
  fs.writeFileSync(output,data);after+=data.length;
}
console.log('Production bytes',before,'=>',after);
