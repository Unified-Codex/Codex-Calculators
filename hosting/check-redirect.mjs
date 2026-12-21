// Check the actual static Pages artifact, including the CSP-protected script.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {social} from './social.mjs';

process.chdir(fileURLToPath(new URL('../redirect-dist/',import.meta.url)));
const read=name=>readFileSync(name,'utf8');
const pages=['index.html','404.html','account.html','tools.html','move.html','terms.html','privacy.html'];
const files=readdirSync('.',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  .map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').replace(/^\.\//,'')).sort();
assert.deepEqual(files,[...pages,'version.js','sw.js','icon-192.png','favicon-32.png',
  'stop-alerts.html','css/legacy-alerts.css','js/legacy-alerts.js'].sort());
const version=read('version.js').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
assert.equal(read('version.js'),read('../version.js'));
const html=read('index.html');
assert(html.split('</head>')[0].includes(social));
for(const page of pages)assert.equal(read(page),html,page);
assert(html.includes('<meta name="riven-version" content="'+version+'">'));
assert(html.includes('<meta name="referrer" content="no-referrer">'));
assert(html.includes('<meta name="robots" content="noindex">'));
assert.equal(html.match(/<script\b/g)?.length,1);
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const digest=createHash('sha256').update(script).digest('base64');
assert(html.includes("script-src 'sha256-"+digest+"'"));
assert(!/localStorage|sessionStorage|indexedDB|serviceWorker|\.cookie|calculatorHome|\.register\(|<iframe/i.test(html));
const scope='https://unified-codex.github.io/Codex-Calculators/';
const destination='https://unified-tools.com/';
function follow(from){
  const calls=[];
  runInNewContext(script,{URL,URLSearchParams,location:{href:scope+from,replace:url=>calls.push(url)}});
  assert.equal(calls.length,1);
  return calls[0];
}
for(const [from,to] of [
  ['',''],['index.html?tool=weekly&guest=1','index.html?tool=weekly&guest=1'],
  ['?tool=drops&account=1&_codex_update=10.0.1','?tool=drops&account=1'],
  ['?tool=riven&lang=ar&code=drop#finish=discard','?tool=riven&lang=ar'],
  ['?tool=weekly&lang=../en','?tool=weekly'],
  ['account.html?tool=fissures&code=discard&state=discard#finish=discard','?account=1&tool=fissures'],
  ['?guest=1&tool=riven#setup=YWI+%2F%3D&token=discard','?tool=riven&guest=1#setup=YWI%2B%2F%3D'],
  ['?next=https://example.invalid/#access_token=discard',''],
  ['?tool=%2f%2fevil.invalid&account=0&guest=false#setup=bad%20value',''],
  ['?state=discard#setup='+'x'.repeat(12001),''],
  ['move.html?move=1#finish=discard',''],['privacy.html?code=discard','privacy.html'],
  ['terms.html?state=discard','terms.html'],['unknown/path?tool=dashboard','?tool=dashboard']
])assert.equal(follow(from),destination+to);
for(const tool of Object.keys(JSON.parse(read('../tools.json'))))
  assert.equal(follow('?tool='+tool),destination+'?tool='+tool);

const listeners={},actions=[],opened=[],shown=[];
const self={
  addEventListener(name,handler){listeners[name]=handler},
  async skipWaiting(){actions.push('replace')},
  clients:{async claim(){actions.push('claim')},async matchAll(){return []},async openWindow(url){opened.push(url)}},
  registration:{scope,async showNotification(title,options){shown.push({title,...options})}}
};
runInNewContext(read('sw.js'),{self,URL,fetch:async(req,init)=>[req.url,init.cache]});
async function trigger(name,params={}){
  let task;
  listeners[name]({...params,waitUntil:p=>{task=p},respondWith:p=>{task=p}});
  return task;
}
await trigger('install');await trigger('activate');
assert.deepEqual(actions,['replace','claim']);
let reply;
await trigger('message',{data:{type:'GET_VERSION'},ports:[{postMessage:value=>{reply=value}}]});
assert.equal(reply.type,'RIVEN_SW_VERSION');assert.equal(reply.version,'v'+version);
const request={mode:'navigate',url:scope+'?tool=drops',method:'GET'};
assert.deepEqual(await trigger('fetch',{request}),[request.url,'no-cache']);
for(const change of [{method:'POST'},{url:destination},{mode:'cors'}])
  assert.equal(await trigger('fetch',{request:{...request,...change}}),undefined);
const valid={title:'Favorite mission',body:'Fixture',tag:'codex-'+'x'.repeat(43),guest:true,tool:'bounties',end:Date.now()+60000};
for(const data of [valid,{...valid,tool:'https://example.invalid/'},{...valid,guest:1},{...valid,tag:'bad'}])
  await trigger('push',{data:{json:()=>data}});
assert.equal(shown.length,1);assert.equal(shown[0].body,valid.body);
assert.equal(shown[0].icon,scope+'icon-192.png');
for(const data of [shown[0].data,{tool:'arbitrations',guest:false},{tool:'//example.invalid',guest:true}])
  await trigger('notificationclick',{notification:{data,close(){}}});
assert.deepEqual(opened,[scope+'?guest=1&tool=bounties',scope+'?account=1&tool=arbitrations']);
assert.equal(follow(opened[1].slice(scope.length)),destination+'?tool=arbitrations&account=1');
console.log('Pages allowlist, filtered redirects, old worker update and notification links passed for',version);
