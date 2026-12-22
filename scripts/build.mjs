// Run from any directory with Node 22+. No packages needed for GitHub Pages.
import '../js/drop-hotfix.js';
import {home,notes,icons,legal} from './bundles.mjs';
import {languages as accountWords} from '../accounts/words.mjs';
import {inboxWords} from '../accounts/share-words.mjs';
import {buildLocales,languages,localeFile,startupDictionaries} from './locales.mjs';
import {searchCopy} from './search-copy.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {shell} from './shell.mjs';
import {packClip} from './alert-clips.mjs';
import {social} from '../hosting/social.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = p => fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const check = process.argv.includes('--check');
const output = (p,s) => {
  if(check) assert.equal(read(p)===s,true,'Stale '+p+' — run node scripts/build.mjs');
  else fs.writeFileSync(p,s);
};
const version = read('version.js').match(/CODEX_VERSION\s*=\s*"(\d+\.\d+(?:\.\d+)?)"/)?.[1];
assert(version,'Invalid release version');
const tools = JSON.parse(read('tools.json')), ids = Object.keys(tools);
const alertTools=globalThis.codexAlertTools,alertAdapters=globalThis.codexAlertAdapters;
assert.deepEqual(Object.keys(alertAdapters),Object.keys(alertTools),'Every alert tool needs an explicit client adapter');
for(const [scope,tool] of Object.entries(alertTools)){
  assert(Object.hasOwn(tools,scope),'Alert routes must be built-in tools: '+scope);
  assert(Number.isInteger(tool.title)&&tool.title>=4,'Alert titles require an explicit translation index: '+scope);
  assert(typeof alertAdapters[scope].sanitize==='function'&&typeof alertAdapters[scope].monitor==='function',
    'Incomplete alert adapter: '+scope);
}
// Derive the small bounty subset from the refreshed DE catalog at build time.
const rewards={},drops=JSON.parse(read('data/drops.json'));
globalThis.codexDropHotfix.apply(drops);
for(const [kind,table,stage,item,chance] of drops.rows){
  if(kind!=='Bounties'&&!(kind==='Dynamic Rewards'&&table.startsWith('Nokko:')))continue;
  const group=(rewards[table]??={});
  (group[stage]??=[]).push([item,chance]);
}
output('data/bounty-rewards.js','window.bountyRewards='+JSON.stringify(rewards)+';\n');
const template = name => read('templates/'+name+'.html').trim();
const escape = v => v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const fill = (s,values) => s.replace(/\{\{([\w:]+)\}\}/g,(_,key)=>{
  assert(Object.hasOwn(values,key),'Missing template variable '+key);
  return values[key];
});
const cards = ids.map(id=>{
  const {title,description,pageTitle,scripts}=tools[id];
  assert(/^[a-z][a-z0-9-]*$/.test(id) && pageTitle && title && description && Array.isArray(scripts),id);
  return fill(template('card'),{id,title:escape(title),description:escape(description),
    icon:template('icons/'+id),descriptionId:id==='nightwave'?' id="nightwaveCardDescription"':''});
}).join('\n');
const back = label => '<button type="button" class="calc-back" data-calc-back>← '+label+'</button>';
const views = ids.map(id=>fill(template(id),{back:back('<span>Back to calculator selection</span>'),shortBack:back('Back to Tools')})).join('\n');
const registry = Object.fromEntries(ids.map(id=>[id,{pageTitle:tools[id].pageTitle,scripts:tools[id].scripts,styles:tools[id].styles}]));
const bundle=(name,files)=>output('js/generated-'+name+'.js',files.map(read).join('\n;\n')+'\n');
bundle('launch',['js/updates.js','js/alert-tools.js','js/alert-words.js','js/push.js','js/push-controls.js','js/desktop.js','js/launch.js']);
// An installed app can open a search link without the network. Use the
// existing language packs, never a download of every localized document.
const packs=new Map();
const localeMaps=buildLocales(read,(path,source)=>packs.set(path,source));
for(const lang of ['en',...languages]){
  const path=localeFile(lang);
  const entries=Object.fromEntries(ids.map(id=>{
    const {title,description,guide}=searchCopy(id,lang,localeMaps);
    const original=tools[id].description;
    const summary=(lang==='en'?original:localeMaps[lang][original])===description?'':description;
    return [id,[title,guide,summary]];
  }));
  output(path,packs.get(path)+'(window.codexToolEntries??={})['+JSON.stringify(lang)+']='+JSON.stringify(entries)+';\n');
}
const separateScript=file=>!startupDictionaries.has(file);
bundle('home',[localeFile('en'),...home.filter(separateScript)]);
for(const tool of Object.values(registry))tool.scripts=tool.scripts.filter(separateScript);
const ui=JSON.parse(read('i18n/interface.json'));
const labels=Object.fromEntries(['en',...languages].map(lang=>[lang,[
  ui.Disclaimers[lang]||'Disclaimers',...accountWords[lang].slice(20,22),inboxWords(lang).close
]]));
// Use the same localized dialogs in the guest patch notes and the account shell.
const legalCode='(()=>{\nconst legalLabels='+JSON.stringify(labels)+';\n'+legal.map(read).join('\n;\n')+'\n})();\n';
output('js/generated-notes.js',notes.map(read).join('\n;\n')+'\n;\n'+legalCode);
// Ship the scheduled Public Export update with the tool, including for offline users.
const frames=JSON.parse(read('data/loadouts.json')).invigorationFrames||{};
for(const [name,id] of Object.entries(frames)){
  assert(/^[A-Za-z0-9][A-Za-z0-9 &'-]{0,63}$/.test(name)&&typeof id==='string'&&
    /^\/Lotus\/Powersuits\/\w+\/\w+BaseSuit$/.test(id),'Invalid Invigoration frame');
}
const ivScripts=registry.invigorations.scripts;
const ivSource='data/invigorations.js';
assert(ivScripts.includes(ivSource));
output('js/generated-invigorations.js',read(ivSource)+'\nObject.assign(window.invigorationsData.frames,'+JSON.stringify(frames)+');\n');
ivScripts[ivScripts.indexOf(ivSource)]='js/generated-invigorations.js';
// The signed-in sandbox can load pinned scripts offline. Package the same
// lossless PCM once for all trackers and keep iOS playback synchronous on a tap.
const clips={};
for(const id of globalThis.codexAlertClipIds){
  clips[id]=packClip(fs.readFileSync('assets/alerts/'+id+'.wav'),id);
}
const clipScript='js/generated-alert-clips.js';
output(clipScript,'window.codexPackedAlertClips=Object.freeze('+JSON.stringify(clips)+');\n');
for(const {scripts} of Object.values(registry)){
  const player=scripts.indexOf('tools/fissure-audio.js');
  if(player>=0)scripts.splice(player,0,clipScript);
}
const dash=registry.dashboard.scripts;
const firstDashboard=dash.indexOf('tools/dashboard-data.js');
const exclusive=dash.slice(firstDashboard);
assert(firstDashboard>=0&&exclusive.every(p=>ids.every(id=>id==='dashboard'||!registry[id].scripts.includes(p))));
bundle('dashboard',exclusive);
dash.splice(firstDashboard,exclusive.length,'js/generated-dashboard.js');
const riven=registry.riven.scripts.filter(p=>p.startsWith('tools/riven'));
bundle('riven',riven);
const firstRiven=registry.riven.scripts.indexOf(riven[0]);
assert(riven.length&&riven.every((file,i)=>registry.riven.scripts[firstRiven+i]===file),'Keep Riven sources together in load order');
registry.riven.scripts.splice(firstRiven,riven.length,'js/generated-riven.js');
output('css/generated-riven.css',icons.map(read).join('\n'));
const separate=new Set([...icons,...Object.values(registry).flatMap(tool=>tool.styles||[])]);
output('js/registry.js','// Generated from tools.json and scripts/locales.mjs\n'+
  'window.codexSupportedLanguages=Object.freeze('+JSON.stringify(['en',...languages])+');\n'+
  'window.codexTools = '+JSON.stringify(registry)+';\n');
const versioned = p => p+'?v='+version;
// One application shell and one set of tools. These two small entry points
// are inert until the user opens Account or the signed-in sandbox.
function controller(name,files,shared='') {
  const code=['preferences.mjs','words.mjs',...files].map(p=>
    read('accounts/'+p).replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n;\n');
  output('js/generated-'+name+'.js',"(()=>{\n'use strict';\n"+shared+"\n;\n"+code+"\n})();\n");
}
const feedbackLabels=Object.fromEntries(['Complete spam verification before submitting.','Submit anonymously','Send as {name}']
  .map(key=>[key,ui[key]]));
// Keep the account shell independent of the calculator's selected language pack.
const supportKeys=['Support the Channel','One Time Donation','Loading Ko-fi…','Visit Ko-fi','Become a YouTube Member',
  'Become a Patreon Supporter','Follow on Twitch!','Close',
  'Until I reload this page, preload Ko-fi when I hover over or press the support button'];
const supportLabels=Object.fromEntries(supportKeys.map(key=>[key,Object.fromEntries(languages.map(lang=>{
  const label=localeMaps[lang][key];
  assert(label?.trim(),'Missing '+lang+' support label '+key);
  return [lang,label];
}))]));
const launchFiles=Object.fromEntries(ids.map(id=>[id,[...registry[id].scripts,...(registry[id].styles||[])]]));
controller('profile',['share-protocol.js','move-text.mjs','share-words.mjs','account.mjs','shares.mjs'],legalCode+read('js/supportDialog.js')+
  '\nconst launchFiles='+JSON.stringify(launchFiles)+';'+
  '\nconst supportLabels='+JSON.stringify(supportLabels)+';\n'+read('js/feedbackScript.js')+
  '\nconst feedbackLabels='+JSON.stringify(feedbackLabels)+';\nconst accountFriends='+JSON.stringify(ui['Account & Friends'])+';');
controller('bridge',['share-protocol.js','portau-connection.js','bridge.js']);
output('css/generated-profile.css',read('accounts/account.css')+'\n'+read('accounts/shares.css')+'\n'+read('css/updates.css')+'\n'+read('css/feedbackStyle.css')+'\n'+read('css/aiDisclaimerStyles.css')+'\n'+read('css/support.css'));
for(const name of ['privacy.html','terms.html']){
  output(name,read('accounts/'+name).replace('./css/generated-profile.css',versioned('./css/generated-profile.css')));
}
// Embed the canonical policy body so a modal works offline and never navigates away from a signed-in session.
function policy(name){
  const body=read('accounts/'+name+'.html').match(/<\/h1>([\s\S]+?)<nav class="legal">/)?.[1];
  assert(body,'Missing policy body for '+name);
  return body.trim();
}
let html = fill(template('shell'),{version,social,privacy:policy('privacy'),terms:policy('terms'),account:read('accounts/account.html')+'\n'+read('accounts/shares.html'),'view:home':fill(template('home'),{cards}),views});
// Preserve cascade order and relative image paths. All local styles live in css/.
const styles=[];
html=html.replace(/<link rel="stylesheet"[^>]*href="(\.\/css\/[^"]+)"[^>]*>/g,(_,file)=>{
  if(separate.has(file.slice(2)))return '';
  styles.push(file);
  return styles.length===1?'<template id="calculatorStyles"><link rel="stylesheet" href="./css/bundle.css"></template>':'';
});
assert(styles.length);
const visibility=ids.map(id=>'html:not([data-calculator-view="'+id+'"]) #'+id+'App{display:none!important}').join('\n');
output('css/bundle.css',visibility+'\n'+styles.map(read).join('\n'));
html=html.replace(/(src|href)="(\.\/[^"?]+\.(?:js|css))"/g,(_,a,p)=>a+'="'+versioned(p)+'"');
// Drop indentation without changing inline text, preformatted content or script bodies.
html=html.split(/(<(?:pre|textarea|script)\b[^>]*>[\s\S]*?<\/(?:pre|textarea|script)>)/gi)
  .map((part,i)=>i%2?part:part.replace(/\n[ \t\n]+/g,'\n')).join('');
output('index.html','<!-- Generated by scripts/build.mjs. Edit templates/ and tools.json. -->\n'+html+'\n');
const core=new Set();
for(const lang of languages)asset(versioned('./'+localeFile(lang)));
function asset(p) {
  const name=p.split('?')[0];
  assert(name.startsWith('./') && !name.includes('..') && fs.existsSync(name),'Missing asset '+p);
  core.add(p);
}
for(const m of html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g))asset(m[1]);
// Manifest icons are independent of the HTML favicons. A source server can
// hide a missing production asset, so check dimensions and precache each one.
const manifest=JSON.parse(read('manifest.json'));
for(const icon of [...manifest.icons,...manifest.shortcuts.flatMap(item=>item.icons||[])]){
  assert(/^\.\/[\w/-]+\.png$/.test(icon.src)&&icon.type==='image/png','Unexpected install icon');
  asset(icon.src);
  const bytes=fs.readFileSync(icon.src);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',icon.src);
  assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes,icon.src);
}
asset(versioned('./js/generated-notes.js'));
for(const {scripts,styles=[]} of Object.values(registry))for(const p of [...scripts,...styles])asset(versioned('./'+p));
for(const p of [...core].filter(p=>p.includes('.css?'))){
  const file=p.split('?')[0];
  for(const m of read(file).matchAll(/url\(\s*["']?([^"')\s]+)/g)){
    if(/^(?:data:|https?:|#)/.test(m[1]))continue;
    asset('./'+path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1])));
  }
}
const files=[...core].sort();
const paths=files.map(p=>p.split('?')[0].slice(2));
const assets=[...new Set(['index.html','version.js','data/loadouts.json','data/drops.json',...paths])].sort();
output('build-assets.json',JSON.stringify({assets,files},null,2)+'\n');
output('sw.js',shell(read('templates/sw.js'),files,p=>fs.readFileSync(p)));
console.log(version,ids.length+' tools',core.size+' cached dependencies');
