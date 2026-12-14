// Local guest rehearsal. Pass two built source directories on the same machine.
// The recovery checkout must contain the previous logic at a higher cache version.
import {chromium} from 'playwright';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {waitForCatalogs} from './browser/wait.mjs';
import {functionalViewports,checkDisplay} from './browser/widescreen.mjs';

assert.equal(process.argv.length,4,'Usage: node scripts/audit-rollback.mjs <candidate> <recovery>');
const [candidate,recovery]=process.argv.slice(2).map(dir=>path.resolve(dir));
const version=root=>fs.readFileSync(path.join(root,'version.js'),'utf8').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
const beforeVersion=version(candidate),afterVersion=version(recovery);
assert(afterVersion.localeCompare(beforeVersion,'en',{numeric:true})>0,'Recovery needs a higher version');
const prefix='/Codex-Calculators/';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json'};
let root=candidate;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(['visits','site-summary'].some(name=>url.pathname===prefix+'data/'+name+'.json')){
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({count:7,time:Date.now()}));return;
  }
  const p=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
  if(!url.pathname.startsWith(prefix)||!p.startsWith(root+path.sep)||!fs.statSync(p,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404).end();return;
  }
  res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(fs.readFileSync(p));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+prefix+'?guest=1&tool=';
let browser;
try{
  browser=await chromium.launch();
  for(const viewport of functionalViewports){
    root=candidate;
    const {width,height}=viewport;
    const ctx=await browser.newContext({viewport,screen:viewport,hasTouch:width===393,isMobile:width===393,reducedMotion:'reduce',locale:'en-US'});
    await ctx.route('https://**',route=>route.abort());
    const errors=[],page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('codex-dashboard-intro-v1','seen');
      localStorage.setItem('riven-calculator-share-prompt-seen-v1','seen');
      localStorage.setItem('codex-account-tip-v1','seen');
    });
    const $=selector=>page.locator(selector);
    const label=()=>$('meta[name="riven-version"]').getAttribute('content');
    const read=()=>page.evaluate(()=>[
      'riven-calculator-saved-setups-v1','codex-calcs-weekly-tracker-v1','codex-arbitrations-v1'
    ].map(k=>JSON.parse(localStorage.getItem(k))));
    await page.goto(url+'riven');
    await checkDisplay(page,viewport);
    await waitForCatalogs(page);
    assert.equal(await label(),beforeVersion);
    const rank=page.getByRole('combobox',{name:'Riven rank',exact:true});
    await rank.selectOption('4');
    await $('#saveSetupBtn').click();
    await $('#setupNameInput').fill('Retain on rollback');
    await $('#setupNameInput').press('Enter');
    await $('#setupOverlay').waitFor({state:'hidden'});
    await page.goto(url+'weekly');
    await $('[data-w-id=netracells][data-w-change="1"]').click();
    await $('#weeklyPulseCount').filter({hasText:'1 / 5'}).waitFor();
    await page.goto(url+'arbitrations');
    await $('#arbFavorite').fill('Cerberus');
    await $('#arbFavorite').press('Enter');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-arbitrations-v1')||'null')?.favorites?.includes('SolNode43'));
    const before=await read();
    assert.equal(before[0][0].rank,4);

    root=recovery;
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
    await $('#pwaUpdateNow').click();
    await $('meta[name="riven-version"][content="'+afterVersion+'"]').waitFor({state:'attached'});
    await waitForCatalogs(page);
    assert.deepEqual(await read(),before);
    await ctx.setOffline(true);
    await page.goto(url+'weekly');
    await $('#weeklyPulseCount').filter({hasText:'1 / 5'}).waitFor();
    await page.goto(url+'riven');
    await $('#loadSetupBtn').click();
    await $('#setupDialogContent .saved-load').filter({hasText:'Retain on rollback'}).click();
    assert.equal(await rank.inputValue(),'4');
    assert.equal(await label(),afterVersion);
    assert.deepEqual(await read(),before);
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' guest recovered from '+beforeVersion+' to '+afterVersion+', retained three saves and reopened offline');
    await ctx.close();
  }
}finally{await browser?.close();server.close()}
