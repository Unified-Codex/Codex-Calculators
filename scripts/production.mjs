// Pages artifact. Keep editable source files and stable public paths.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
import {shell} from './shell.mjs';
import {packDrops} from './catalog.mjs';
import {targetBytes} from '../hosting/targets.mjs';
import {searchPages} from './search-pages.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const target=process.argv.includes('--preview')?'preview':process.argv.includes('--root')?'root':'pages';
const {assets,files}=JSON.parse(fs.readFileSync('build-assets.json','utf8'));
// Offset the offline guides in the existing bundles and tools. Keep esbuild
// in classic-script mode so cross-file global names stay intact.
const compactLocals=file=>file.startsWith('js/generated-')||file.startsWith('tools/');
fs.rmSync('dist',{recursive:true,force:true});
let before=0,after=0,shellTag;
// Fail before writing a public artifact. Report a path only, never the matched value.
function checkPublic(file,data){
  if(/(^|\/)(?:\.|accounts\/|scripts\/|portau-server\/)|\.(?:sql|pem|key|env|map|log|mjs)$/i.test(file))
    throw Error('Private path in Pages artifact: '+file);
  if(!/\.(?:js|html|json|css|svg|webmanifest|xml)$/i.test(file))return;
  const source=data.toString();
  const privateData=[
    /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----/,
    /\b(?:SUPABASE_(?:URL|PUBLISHABLE_KEY|SERVICE_ROLE_KEY)|sb_(?:publishable|secret)_[\w-]{16,}|github_pat_[\w-]{25,}|gh[pousr]_[\w-]{30,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{12,}\.[\w-]{10,}\.[\w-]{10,})/,
    /(?:access_token|refresh_token|client_secret|api_key|password|authorization|service_role_key|secret_key|database_url)["']?\s*[:=]\s*["'][^\s'"]{10,}['"]/i,
    /https:\/\/[a-z0-9]{20}\.supabase\.co|(?:postgres(?:ql)?|mysql|redis|https?):\/\/[^/\s:@'"]+:[^/\s@'"]+@|discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w.-]+/i
  ];
  if(privateData.some(rule=>rule.test(source)))throw Error('Potential credential in Pages artifact: '+file);
}
// The opaque signed-in frame cannot use Cache Storage. Permit it to execute
// only the exact public scripts in this build when received from the worker.
// Never allow arbitrary inline code, blob scripts or evaluation.
function pinScripts(){
  const file='dist/index.html',html=fs.readFileSync(file,'utf8');
  // Preview has no account service and its outer policy disallows inline code.
  const hints=target==='preview'?'':transformSync(fs.readFileSync('js/account-hints.js','utf8'),{minify:true,target:'es2022'}).code.trim();
  if(!html.includes('<!--ACCOUNT_HINTS-->')||/<\/script/i.test(hints))throw Error('Invalid account hints');
  const pin=source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'";
  const hashes=hints?[pin(hints)]:[];
  for(const ref of files){
    const name=ref.split('?')[0].slice(2);
    if(!name.endsWith('.js')||['version.js','js/generated-profile.js','js/generated-bridge.js','js/generated-launch.js'].includes(name))continue;
    const source=fs.readFileSync(path.join('dist',name),'utf8');
    hashes.push(pin(source));
  }
  const pinned=html.replace("script-src 'self'","script-src 'self' "+hashes.join(' '));
  if(pinned===html)throw Error('Missing script policy');
  let page=pinned.replace('<!--ACCOUNT_HINTS-->',()=>hints?'<script>'+hints+'</script>':'');
  if(target==='root'){
    // Bind the public frame URL to the exact pinned markup. The worker
    // gets the same validator from Static Assets, independent of its JS.
    const version=page.match(/<meta name="riven-version" content="([\d.]+)">/)?.[1];
    if(!version)throw Error('Missing public shell version');
    const tag=createHash('sha256').update(page).digest('hex').slice(0,24);
    shellTag=version+'-'+tag;
    const meta='<meta name="riven-version" content="'+version+'"';
    page=page.replace(meta+'>',meta+' data-shell="'+tag+'">');
  }
  checkPublic(file,page);
  fs.writeFileSync(file,page);
  after+=Buffer.byteLength(page)-Buffer.byteLength(html);
}
// The signed-in Portau transport is online-only and served by Pages.
for(const file of [...assets,'sw.js','portau-link.html','tools/portau-link.js']){
  if(path.isAbsolute(file)||file.includes('..'))throw Error(file);
  const output=path.join('dist',file);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  let data=fs.readFileSync(file);before+=data.length;
  data=targetBytes(target,file,data);
  if(file==='sw.js')pinScripts();
  if(file==='sw.js')data=shell(fs.readFileSync('templates/sw.js','utf8'),files,p=>fs.readFileSync(path.join('dist',p)));
  if(file==='data/drops.json')data=Buffer.from(JSON.stringify(packDrops(JSON.parse(data))));
  const loader=path.extname(file).slice(1);
  if(['js','css'].includes(loader)&&file!=='version.js'){
    data=Buffer.from(transformSync(data.toString(),{loader,minifyWhitespace:true,minifySyntax:false,
      minifyIdentifiers:compactLocals(file),charset:'utf8',legalComments:'inline',target:'es2022'}).code);
  }
  checkPublic(file,data);
  fs.writeFileSync(output,data);after+=data.length;
}
// The signed-in frame has an opaque origin. CSS masks need anonymous CORS
// even for same-host artwork. Scope this to the published WebP icons only.
if(target==='root'){
  // These HTML responses reuse the app but never enter the offline precache.
  let pages=0,bytes=0;
  searchPages(fs.readFileSync('dist/index.html','utf8'),(file,content)=>{
    const output=path.join('dist',file);
    checkPublic(file,content);
    fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,content);
    bytes+=Buffer.byteLength(content);
    if(file.endsWith('.html'))pages++;
  });
  console.log(pages,'localized pages and sitemap',bytes,'bytes outside the app cache');
  // Same bytes as the final, hash-pinned document. Only the worker's
  // recovery path requests this inert copy after a failed integrity check.
  fs.copyFileSync('dist/index.html','dist/offline-shell.txt');
  after+=fs.statSync('dist/offline-shell.txt').size;
  fs.writeFileSync('dist/_headers',
    '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n  Cache-Control: no-cache\n'+
    '/index.html\n  X-Unified-Shell: '+shellTag+'\n'+
    '/offline-shell.txt\n  X-Robots-Tag: noindex\n'+
    '/_search/*\n  X-Robots-Tag: noindex\n'+
    '/assets/icons/*.webp\n  Access-Control-Allow-Origin: *\n');
}
console.log(target,'production bytes',before,'=>',after);
