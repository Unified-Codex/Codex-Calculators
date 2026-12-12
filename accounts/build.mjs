// Run after node scripts/build.mjs. Only the dedicated Worker serves this directory.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {home} from '../scripts/bundles.mjs';
import assert from 'node:assert/strict';
import {tools} from './preferences.mjs';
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
for(const name of ['privacy.html','terms.html','account-manifest.json','account.html','account.css','account.mjs','words.mjs','preferences.mjs','bridge.js'])
  write(name,read('accounts/'+name));
for(const icon of ['apple-touch-icon.png','icon-192.png','icon-512.png'])write(icon,fs.readFileSync(icon));
const omit=new Set(['js/offline.js','js/shareWelcomeController.js','js/feedbackScript.js','js/accountLink.js']);
function router() {
  // Opaque frames can change fragments but cannot change the URL's query in pushState.
  const js=read('js/calculatorRouter.js').replace(
    /function routeURL\(view\)\{[\s\S]*?return url.pathname\+url.search\+url.hash;\s*\}/,
    "function routeURL(view){ return '#tool='+encodeURIComponent(view); }"
  ).replaceAll('new URL(window.location.href).searchParams','new URLSearchParams(location.hash.slice(1))')
   .replaceAll('new URL(location.href).searchParams','new URLSearchParams(location.hash.slice(1))');
  assert(js.includes("return '#tool='"));
  return js;
}
for(const file of JSON.parse(read('build-assets.json')).assets) {
  if(['index.html','manifest.json','js/goatcounterConfig.js','js/rivenShareVisitGuard.js'].includes(file)) continue;
  if(!file.endsWith('.js')) {write(file,fs.readFileSync(file));continue}
  let js=read(file);
  if(file==='js/generated-home.js') js=home.filter(p=>!omit.has(p)).map(p=>
    p==='js/calculatorRouter.js'?router():read(p)).join('\n;\n');
  if(file==='tools/portau-connection.js') js=read('accounts/portau-connection.js');
  if(file==='tools/fissure-clips.js') js='window.fissureClips=(()=>{let clip;return {load:async()=>clip,save:async v=>{clip=v},remove:async()=>{clip=null}}})();';
  if(file==='tools/weekly.js') {
    // This frame owns one isolated in-memory map. Cross-device changes are
    // serialized by the revision check, not the guest browser's local locks.
    js=js.replace(/\/\/ Older browsers can serialize[\s\S]*?(?=function transact\(action\))/,'')
      .replace(/if\(!navigator\.locks\)[\s\S]*?\n    \}\);/,'return Promise.resolve(run());');
    assert(!/indexedDB|navigator\.locks/.test(js));
  }
  js=js.replace(/\b(?:window\.)?(?:localStorage|sessionStorage)\b/g,'window.codexMemory');
  assert(!/\b(localStorage|sessionStorage)\b|navigator\.serviceWorker\.register/.test(js),file);
  write(file,js);
}
let html=read('index.html').replace(/^.*(?:http-equiv="Content-Security-Policy"|goatcounterConfig|data-goatcounter|rivenShareVisitGuard|fonts\.googleapis|rel="manifest"|name="portau-endpoint").*$/gm,'');
// Links must open the account shell, never an uninitialized copy of the sandbox.
html=html.replaceAll('href="?tool=', 'href="/?tool=');
const scripts=[];
html=html.replace(/<script[^>]* src="([^"]+)"><\/script>/g,(_,url)=>{scripts.push(url);return ''});
assert.deepEqual(scripts.map(s=>s.split('?')[0]),['./version.js','./js/theme-preference.js','./js/registry.js','./js/calculatorRouteBoot.js','./js/generated-home.js']);
assert(!html.includes('<script src='));
assert(!html.includes('https://gc.zgo.at'));
assert.deepEqual(tools,new Set(['home',...Object.keys(JSON.parse(read('tools.json')))]));
write('tools.html',html.replace('</body>','<script type="module" id="codexBridge" src="./bridge.js" data-scripts="'+scripts.join(',')+'"></script></body>'));
console.log('Built isolated calculator frame and account page.');
