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
// Fail before writing a public artifact. Report a path only, never the matched value.
function checkPublic(file,data){
  if(/(^|\/)(?:\.|accounts\/|scripts\/|portau-server\/)|\.(?:sql|pem|key|env|map|log|mjs)$/i.test(file))
    throw Error('Private path in Pages artifact: '+file);
  if(!/\.(?:js|html|json|css|svg|webmanifest)$/i.test(file))return;
  const source=data.toString();
  const privateData=[
    /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----/,
    /\b(?:SUPABASE_(?:URL|PUBLISHABLE_KEY|SERVICE_ROLE_KEY)|sb_(?:publishable|secret)_[\w-]{16,}|github_pat_[\w-]{25,}|gh[pousr]_[\w-]{30,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{12,}\.[\w-]{10,}\.[\w-]{10,})/,
    /(?:access_token|refresh_token|client_secret|api_key|password|authorization|service_role_key|secret_key|database_url)["']?\s*[:=]\s*["'][^\s'"]{10,}['"]/i,
    /https:\/\/[a-z0-9]{20}\.supabase\.co|(?:postgres(?:ql)?|mysql|redis|https?):\/\/[^/\s:@'"]+:[^/\s@'"]+@|discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w.-]+/i
  ];
  if(privateData.some(rule=>rule.test(source)))throw Error('Potential credential in Pages artifact: '+file);
}
// The signed-in Portau transport is online-only and served by Pages.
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
  checkPublic(file,data);
  fs.writeFileSync(output,data);after+=data.length;
}
console.log('Production bytes',before,'=>',after);
