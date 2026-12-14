// End-to-end guest migration. Each origin gets its own storage and no outbound network.
// Run after build.mjs. For release artifacts, set CODEX_MOVE_DIR to the Pages
// directory and CODEX_NEW_DIR to the root build of the same revision.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {keys} from '../accounts/preferences.mjs';
import {installFeeds,testClip} from './browser/feeds.mjs';
import {checkDisplay, functionalViewports} from './browser/widescreen.mjs';

const source=fileURLToPath(new URL('../',import.meta.url));
const pages=resolve(process.env.CODEX_MOVE_DIR||source);
const root=resolve(process.env.CODEX_NEW_DIR||pages);
assert(readFileSync(join(root,'version.js')).equals(readFileSync(join(pages,'version.js'))),'Version mismatch');
const assets=new Set(JSON.parse(readFileSync(join(source,'build-assets.json'),'utf8')).assets);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const servers=[];
async function origin(prefix,dir){
  const server=createServer((req,res)=>{
    const {pathname}=new URL(req.url,'http://localhost');
    const file=pathname.slice(prefix.length)||'index.html';
    if(pathname===prefix+'empty'){
      res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
      return;
    }
    if(pathname===prefix+'data/site-summary.json'){
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({count:12,time:now}));
      return;
    }
    if(!pathname.startsWith(prefix)||!assets.has(file)){
      res.writeHead(404).end();
      return;
    }
    let body=readFileSync(join(dir,file));
    if(file==='index.html'||file==='move.html'){
      body=body.toString().replace('data-old-site="https://unified-codex.github.io/Codex-Calculators/"','data-old-site="'+oldSite+'"')
        .replace('data-new-site="https://unified-tools.com/"','data-new-site="'+newSite+'"');
    }
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
  });
  servers.push(server);
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return 'http://127.0.0.1:'+server.address().port+prefix;
}
const oldSite=await origin('/Codex-Calculators/',pages),newSite=await origin('/',root),other=await origin('/',root);
const local=[oldSite,newSite,other].map(base=>new URL(base).origin);
const now=Date.now();
const riven='riven-calculator-saved-setups-v1',weekly='codex-calcs-weekly-tracker-v1',
  invig='codex-invigorations-v1',honors='codex-teshin-weekly-purchase-v1',
  arb='codex-arbitrations-v1',fx='codex-fissure-favorites-v1',bt='codex-bounties-v1',
  journal='codex-guest-move-v1',zone='codex-timezone-preference-v1';
const stars=[
  ['arbitrations',arb,'#arbRows .ar-star'],
  ['fissures',fx,'#fxRows .fx-star'],
  ['bounties',bt,'#btBoards [data-board="n"] article > button']
];
const snapshot=page=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
const write=(page,items)=>page.evaluate(values=>{
  for(const [k,v] of Object.entries(values))localStorage.setItem(k,v);
},items);
const settle=(page,key)=>page.evaluate(k=>navigator.locks.request(k,()=>{}),key);
const allowed=new Set([...keys,'codex-account-tip-v1','riven-calculator-share-prompt-seen-v1']);
const eligible=items=>Object.fromEntries(Object.entries(items).filter(([key])=>allowed.has(key)));
const rank=page=>page.getByRole('combobox',{name:'Riven rank',exact:true});
const build='Guest R4 ★';
async function openTool(page,base,tool){
  await page.goto(base+'?tool='+tool);
  await page.waitForFunction(id=>document.documentElement.dataset.calculatorView===id
    &&(id==='home'||!document.getElementById(id+'App').hasAttribute('aria-busy')),tool);
  for(const selector of ['#shareWelcomeClose','#accountTipClose']){
    if(await page.locator(selector).isVisible())await page.click(selector);
  }
}
async function populate(page){
  await page.goto(oldSite+'empty');
  await write(page,{'rc-pal':'red','rc-pal-manual':'1','codex-dashboard-intro-v1':'seen',
    [zone]:'Asia/Tokyo','riven-language-preference':'en','codex-tools-default-page-v1':'weekly',
    'codex-hidden-tools-v1':'["coin"]'});
  await openTool(page,oldSite,'home');
  await page.press('[data-drag-tool=dashboard]','ArrowRight');
  await settle(page,'codex-tool-order-v2');
  await openTool(page,oldSite,'riven');
  await rank(page).selectOption('4');
  await page.click('#saveSetupBtn');
  await page.fill('#setupNameInput',build);
  await page.press('#setupNameInput','Enter');
  await page.locator('#setupOverlay').waitFor({state:'hidden'});
  await openTool(page,oldSite,'weekly');
  await page.click('[data-w-id=netracells][data-w-change="1"]');
  await settle(page,weekly);
  await page.click('#weekly-check-conclave');
  await settle(page,weekly);
  await page.click('[data-w-hide=clem]');
  await settle(page,'codex-calcs-weekly-hidden-v1');
  await openTool(page,oldSite,'teshin');
  await page.locator('#teshinPurchased').check();
  await settle(page,honors);
  await openTool(page,oldSite,'relic');
  await page.fill('#relicRuns','9');
  await settle(page,'codex-calcs-relic-settings-v1');
  await openTool(page,oldSite,'circuit');
  await page.click('[data-circuit-path=normal]');
  await page.locator('#circuitWeekCards .circuit-star').first().click();
  await settle(page,'codex-circuit-wishlist-v1');
  await openTool(page,oldSite,'loadout');
  await page.locator('#lrRefresh:enabled').waitFor();
  await page.locator('#lrModifierChoices input[value=no-companion]').press('Space');
  await page.click('#lrRollAll');
  await settle(page,'codex-loadout-settings-v1');
  for(const [tool,key,selector] of stars){
    await openTool(page,oldSite,tool);
    if(key===arb){
      await page.click('#arbColors');
      await page.selectOption('#arbColorMode','row');
      await page.click('#arbColorSave');
      if(!await page.locator('#arbFilters').evaluate(el=>el.open))await page.click('#arbFiltersLabel');
      await page.selectOption('#arbConfig','create');
      await page.fill('#arbConfigName','Migration');
      await page.press('#arbConfigName','Enter');
      await page.click('#arbSaveConfig');
      await page.locator('#arbRows input[type=checkbox]').first().click();
      await settle(page,key);
    }
    const favorite=page.locator(selector).first();
    await favorite.click();
    await settle(page,key);
    assert.equal(await favorite.getAttribute('aria-pressed'),'true',tool);
    if(key===fx){
      await page.setInputFiles('#fxFile',testClip(1234));
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).sound==='custom',key);
    }
    if(key===bt){
      await page.selectOption('#btSound','orokin',{force:true});
      await page.click('#btBoards section[data-board=z] .bt-hide');
      await settle(page,bt+'-hidden');
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'[]').includes('z'),bt+'-hidden');
    }
  }
  await openTool(page,oldSite,'dashboard');
  await page.click('#dashEdit');
  await page.locator('#dashOrder [data-panel=weekly] input').uncheck();
  await page.click('#dashDone');
  await settle(page,'codex-dashboard-v1');
  const data=await snapshot(page);
  assert.deepEqual(keys.filter(key=>!Object.hasOwn(data,key)),[],'Missing preference fixtures');
  const {week,counts}=JSON.parse(data[weekly]);
  assert.equal(counts.netracells,1);
  assert.equal(counts.conclave,1);
  assert.equal(JSON.parse(data[honors]).bought,true);
  assert.equal(JSON.parse(data[riven])[0].rank,4);
  assert.equal(JSON.parse(data[arb]).favorites.length,1);
  assert.equal(JSON.parse(data[arb]).plan.length,1);
  assert.equal(JSON.parse(data[fx]).nodes.length,1);
  assert.equal(JSON.parse(data[bt]).length,1);
  await page.goto(oldSite+'empty');
  await write(page,{[invig]:JSON.stringify({name:'Test_Tenno',week:Number(week),mode:'auto',slots:[]}),
    'codex-mission-push-v1':'device-only','codex-account-enabled-v1':'1','codex-fissure-heard-v1':'device-only',
    'codex-portau-seat':'device-only','another-app':'device-only'});
  await page.evaluate(()=>sessionStorage.setItem('other-window','device-only'));
  return snapshot(page);
}
async function reopen(page,old){
  await installFeeds(page.context(),()=>now);
  await openTool(page,newSite,'riven');
  await page.click('#loadSetupBtn');
  await page.locator('#setupDialogContent .saved-load').filter({hasText:build}).click();
  assert.equal(await rank(page).inputValue(),'4');
  await openTool(page,newSite,'weekly');
  await page.locator('#weekly-check-conclave:checked').waitFor();
  assert.equal(await page.textContent('#weeklyPulseCount'),'1 / 5');
  await openTool(page,newSite,'teshin');
  await page.locator('#teshinPurchased:checked').waitFor();
  for(const [tool,key,selector] of stars){
    await openTool(page,newSite,tool);
    await page.locator(selector+'[aria-pressed=true]').first().waitFor();
    assert.deepEqual(JSON.parse((await snapshot(page))[key]),JSON.parse(old[key]),tool+' preference drift');
    if(key===arb)await page.locator('#arbRows input:checked').first().waitFor();
    if(key===fx)assert.equal(await page.locator('#fxSound option[value=custom]').count(),0,'Private sound crossed origins');
  }
}

async function state(page,expected){
  try{
    await page.locator('#status[data-state="'+expected+'"]').waitFor({state:'attached'});
  }catch(cause){
    const actual=await page.locator('#status').evaluateAll(nodes=>nodes[0]?.dataset.state);
    throw Error('Move expected '+expected+', got '+actual,{cause});
  }
}
async function fits(page){
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
}
async function move(page,base){
  await page.goto(base+'move.html');
  await state(page,'ready');
  await fits(page);
  assert.equal(await page.locator('#send').isVisible(),base===oldSite);
  assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'),'no-referrer');
  if(base===newSite){
    assert(await page.locator('#original').isVisible());
    assert.equal(await page.getAttribute('#original','href'),oldSite+'move.html');
    assert(!await page.isChecked('#local-name'));
  }
}
async function apply(page){
  // A status change without a reload is insufficient evidence of a restored save.
  await Promise.all([page.waitForEvent('load'),page.click('#apply')]);
  await state(page,'restored');
  await page.locator('#restored li').first().waitFor();
  await fits(page);
}
const row=k=>'#rows [data-key="'+k+'"]';
const choose=(page,k,value)=>page.locator(row(k)+' input[value="'+value+'"]').check();
async function download(page){
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
  assert.match(file.suggestedFilename(),/\.json$/i);
  const text=readFileSync(await file.path(),'utf8');
  await file.delete();
  await state(page,'exported');
  assert(!text.includes('device-only'),'Private state in exported file');
  return JSON.parse(text);
}
async function upload(page,data,expected='review'){
  const buffer=Buffer.from(typeof data==='string'?data:JSON.stringify(data));
  await page.setInputFiles('#import',{name:'guest.json',mimeType:'application/json',buffer});
  await state(page,expected);
}
async function guided(page,old){
  await move(page,oldSite);
  assert.equal(await page.locator('#send').innerText(),'Move to Unified Tools');
  assert(!await page.isChecked('#include-name'));
  const [tab]=await Promise.all([page.waitForEvent('popup'),page.click('#send')]);
  await state(tab,'review');
  await state(page,'sent');
  assert.equal(tab.url(),newSite+'move.html');
  assert(await tab.evaluate(()=>window.opener===null),'Receiver kept a cross-origin opener');
  assert.equal(await tab.locator(row(invig)).count(),0);
  await fits(tab);
  for(const key of [riven,weekly,honors,arb,fx,bt])await tab.locator(row(key)).waitFor();
  assert.match(await tab.innerText(row(fx)),/sound file/i);
  assert.deepEqual(await snapshot(tab),{},'Received data written before review');
  await apply(tab);
  const imported=await snapshot(tab);
  assert.deepEqual(eligible(imported),eligible(old));
  assert.deepEqual(Object.keys(imported).filter(k=>!allowed.has(k)),[journal]);
  assert.deepEqual(await snapshot(page),old);
  // A prior signed-in visit must not divert the restored guest into account mode.
  await write(tab,{'codex-account-enabled-v1':'1'});
  await tab.click('#done a');
  await tab.waitForFunction(()=>window.codexLaunchReady&&document.documentElement.dataset.calculatorView==='weekly');
  assert(await tab.evaluate(()=>!window.codexMemory&&localStorage.getItem('codex-account-enabled-v1')==='1'));
  await tab.evaluate(()=>localStorage.removeItem('codex-account-enabled-v1'));
  await reopen(tab,old);
  await tab.close();
  // Blocked popup on a subsequent try. The old site must still export locally.
  await move(page,oldSite);
  await page.evaluate(()=>{window.open=()=>null});
  await page.click('#send');
  await state(page,'error');
  const plain=await download(page);
  assert.deepEqual(plain.prefs,eligible(old));
  await page.check('#include-name');
  const file=await download(page);
  assert.deepEqual(file.prefs,{...eligible(old),[invig]:old[invig]});
  assert.deepEqual(await snapshot(page),old);
  return file;
}

async function files(page,file){
  // A separate browser profile with its own theme, timezone and unrelated storage.
  const prior={'rc-pal':'gold',[zone]:'America/New_York','other-app':'do not replace'};
  await page.goto(newSite+'empty');
  await write(page,prior);
  await move(page,newSite);
  await upload(page,file);
  await fits(page);
  assert.deepEqual(await snapshot(page),prior);
  assert.deepEqual(await page.locator(row(zone)+' bdi').allTextContents(),['(America/New_York)','(Asia/Tokyo)']);
  assert(!((await page.innerText('#review')).includes('Test_Tenno')),'Review echoed a private player name');
  for(const key of ['rc-pal',zone,invig]){
    assert.equal(await page.locator(row(key)+' input:checked').count(),0,'No implicit conflict choice for '+key);
  }
  await page.click('#apply');
  await state(page,'review');
  assert.deepEqual(await snapshot(page),prior);
  await page.click('#cancel');
  await state(page,'cancelled');
  assert.deepEqual(await snapshot(page),prior);
  const preview=async()=>{
    await upload(page,file);
    await choose(page,'rc-pal','keep');
    await choose(page,zone,'replace');
    await choose(page,invig,'replace');
  };
  // A second tab changes a value after the preview but before confirmation.
  await preview();
  const peer=await page.context().newPage();
  await peer.goto(newSite+'empty');
  await write(peer,{[zone]:'Asia/Kolkata'});
  await page.click('#apply');
  await state(page,'error');
  assert.deepEqual(await snapshot(peer),{...prior,[zone]:'Asia/Kolkata'});
  await write(peer,prior);
  await peer.close();
  // Run out of storage partway through the write, after at least one setting.
  await move(page,newSite);
  await preview();
  await page.evaluate(key=>{
    const save=Storage.prototype.setItem;
    let n=0;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage&&k!==key&&++n===2){
        window.sawQuota=true;
        throw new DOMException('Full','QuotaExceededError');
      }
      save.call(this,k,v);
    };
  },journal);
  await page.click('#apply');
  await state(page,'error');
  assert(await page.evaluate(()=>window.sawQuota));
  assert.deepEqual(await snapshot(page),prior,'Quota left a partial save');
  await move(page,newSite);
  await preview();
  await apply(page);
  const moved=await snapshot(page);
  assert.deepEqual({...moved,[journal]:null},{...prior,...file.prefs,'rc-pal':'gold',[journal]:null});
  await move(page,newSite);
  await upload(page,file);
  await choose(page,'rc-pal','keep');
  await page.click('#apply');
  await state(page,'unchanged');
  assert.deepEqual(await snapshot(page),moved,'A no-op retry lost the recovery copy');
  await move(page,newSite);
  await page.click('#undo');
  const [backup]=await Promise.all([page.waitForEvent('download'),page.click('#backup')]);
  assert.deepEqual(JSON.parse(readFileSync(await backup.path(),'utf8')).prefs,{[zone]:prior[zone]});
  await backup.delete();
  await page.click('#cancel-undo');
  assert.deepEqual(await snapshot(page),moved);
  await page.click('#undo');
  await page.click('#confirm-undo');
  await state(page,'undone');
  assert.deepEqual(await snapshot(page),prior);
  // Reconstruct a terminated process using the actual transaction record.
  const record=JSON.parse(moved[journal]);
  await write(page,{[journal]:JSON.stringify({...record,phase:'writing'}),[riven]:moved[riven]});
  await page.evaluate(k=>sessionStorage.removeItem(k),journal);
  await page.reload();
  await state(page,'recovered');
  assert.deepEqual(await snapshot(page),prior);
  await move(page,newSite);
  await preview();
  await apply(page);
  assert.equal((await snapshot(page))[riven],file.prefs[riven]);
  // Only the initiating tab can report a verified restore, once. Simulate
  // another writer between the successful commit and its verification read.
  await page.reload();
  await state(page,'ready');
  await page.evaluate(k=>sessionStorage.setItem(k,JSON.parse(localStorage.getItem(k)).id),journal);
  await write(page,{[zone]:'Europe/Paris'});
  const later=await snapshot(page);
  await page.reload();
  await state(page,'error');
  assert(await page.isHidden('#done'));
  await page.reload();
  await state(page,'ready');
  await page.click('#undo');
  await page.click('#confirm-undo');
  await state(page,'error');
  assert.deepEqual(await snapshot(page),later,'Undo overwrote subsequent progress');
}

async function invalid(page,file){
  const badRank=JSON.parse(file.prefs[riven]);
  badRank[0].rank=20;
  const prefs={'rc-pal':'red'};
  for(const corrupt of ['{',JSON.stringify(file).padEnd(1024*1024+1),{...file,version:999},
    {...file,prefs:{...prefs,'codex-mission-push-v1':'private'}},
    {...file,prefs:{...prefs,[riven]:JSON.stringify(badRank)}}]){
    await move(page,newSite);
    await upload(page,corrupt,'error');
    assert(await page.isHidden('#review'));
    assert.deepEqual(await snapshot(page),{});
  }
}
async function partial(page){
  await page.goto(oldSite+'empty');
  await write(page,{'rc-pal':'red',[riven]:'{'});
  const original=await snapshot(page);
  await move(page,oldSite);
  await page.click('#send');
  await state(page,'error');
  const downloads=[];
  page.on('download',file=>downloads.push(file.suggestedFilename()));
  for(const accept of [false,true]){
    const download=accept?page.waitForEvent('download'):null;
    const prompt=page.waitForEvent('dialog');
    const action=page.click('#export');
    const dialog=await prompt;
    const message=dialog.message();
    await (accept?dialog.accept():dialog.dismiss());
    await action;
    assert.match(message,/Saved Rivens/);
    await state(page,accept?'exported':'cancelled');
    assert.deepEqual(await snapshot(page),original);
    if(!accept)assert.deepEqual(downloads,[]);
    else{
      const file=await download;
      assert.deepEqual(JSON.parse(readFileSync(await file.path(),'utf8')).prefs,{'rc-pal':'red'});
      await file.delete();
    }
  }
  assert.deepEqual(downloads,['codex-guest-partial.json']);
}
async function expired(page,file){
  // One valid reset in each direction, alongside an expired Steel Path purchase.
  const progress=JSON.parse(file.prefs[weekly]);
  const weekAgo=stamp=>Number(stamp)-7*86400000;
  const prefs={[honors]:JSON.stringify({start:weekAgo(progress.week),bought:true})};
  for(const [field,active] of [['week','conclave'],['friday','netracells']]){
    await move(page,newSite);
    prefs[weekly]=JSON.stringify({...progress,[field]:String(weekAgo(progress[field]))});
    await upload(page,{...file,prefs});
    assert.match(await page.innerText(row(honors)),/expired/i);
    await apply(page);
    const restored=await snapshot(page);
    assert.deepEqual(JSON.parse(restored[weekly]),{...progress,counts:{[active]:1}});
    assert(!Object.hasOwn(restored,honors));
    await page.click('#undo');
    await page.click('#confirm-undo');
    await state(page,'undone');
    assert.deepEqual(await snapshot(page),{});
  }
}
async function boundaries(page){
  await page.goto(other+'move.html');
  await state(page,'error');
  assert(await page.isHidden('#start'));
  await page.goto(oldSite+'move.html?from=test');
  await state(page,'error');
  assert(await page.isHidden('#start'));
  await write(page,{'rc-pal':'red'});
  await move(page,oldSite);
  // The intended popup is on another origin. A separate tab has the right
  // origin but is not that popup. Neither ready signal may claim the transfer.
  await page.evaluate(url=>{
    const open=window.originalOpen=window.open;
    window.open=()=>open(url);
    window.signals=0;
    window.addEventListener('message',event=>{
      if(event.data?.type==='codex-guest-ready-v1')window.signals++;
    });
  },other+'empty');
  const [peer]=await Promise.all([page.waitForEvent('popup'),page.click('#send')]);
  await state(page,'waiting');
  const [stranger]=await Promise.all([page.waitForEvent('popup'),page.evaluate(url=>{
    window.originalOpen(url);
  },newSite+'empty')]);
  for(const [i,tab] of [peer,stranger].entries()){
    await tab.evaluate(target=>opener.postMessage({type:'codex-guest-ready-v1',challenge:crypto.randomUUID()},target),local[0]);
    await page.waitForFunction(n=>window.signals===n,i+1);
    await state(page,'waiting');
  }
  await stranger.close();
  // Only after the intended popup arrives on the right origin can it proceed.
  await peer.goto(newSite+'move.html');
  await state(peer,'review');
  await state(page,'sent');
  await peer.click('#cancel');
  assert.deepEqual(await snapshot(peer),{});
  await peer.close();
  const [paused]=await Promise.all([page.waitForEvent('popup'),page.click('#send')]);
  await page.click('#stop');
  await state(page,'cancelled');
  await paused.goto(newSite+'move.html');
  await page.waitForFunction(()=>window.signals===4);
  await state(paused,'ready');
  assert.deepEqual(await snapshot(paused),{});
  await paused.close();
}
async function languages(page,file){
  for(const lang of ['en','es','pt','fr','ru','de','it','pl','zh','ja','ar']){
    await write(page,{'riven-language-preference':lang});
    await move(page,oldSite);
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    await page.click('#help summary');
    await fits(page);
    await upload(page,file);
    await fits(page);
  }
}
async function profile(viewport,run){
  const ctx=await browser.newContext({viewport,screen:viewport,locale:'en-US',hasTouch:viewport.width===393,
    serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    ctx.setDefaultTimeout(12000);
    // Keep all pages on one side of a Monday/Friday or hour boundary.
    await ctx.clock.setFixedTime(now);
    const errors=[];
    ctx.on('page',p=>p.on('pageerror',err=>errors.push(err.message)));
    ctx.on('request',request=>{
      const url=new URL(request.url());
      if(/Test_Tenno|device-only|Guest%20R4/.test(url.href))errors.push('Private data in URL');
      if(request.resourceType()==='document'&&url.pathname.endsWith('/move.html')&&
        (url.search||url.hash)&&url.search!=='?from=test')errors.push('Unexpected move arguments');
      if(!request.isNavigationRequest()&&request.frame().url().endsWith('/move.html')&&!local.includes(url.origin))errors.push('Outbound transfer request');
    });
    await ctx.route('**/*',route=>local.includes(new URL(route.request().url()).origin)?route.continue():route.abort());
    await ctx.routeWebSocket(/.*/,socket=>socket.close());
    await installFeeds(ctx,()=>now);
    const page=await ctx.newPage();
    await checkDisplay(page,viewport);
    const result=await run(page);
    assert.deepEqual(errors,[]);
    return result;
  }finally{await ctx.close()}
}

let browser;
try{
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
  for(const viewport of functionalViewports){
    console.log('Guest move',viewport.width+'x'+viewport.height);
    const file=await profile(viewport,async page=>guided(page,await populate(page)));
    await profile(viewport,page=>files(page,file));
    await profile(viewport,partial);
    await profile(viewport,async page=>{
      const damaged=JSON.stringify({phase:'writing',id:'damaged'});
      await page.goto(newSite+'empty');
      await write(page,{[journal]:damaged,'codex-dashboard-intro-v1':'seen'});
      await page.goto(newSite+'?guest=1');
      await page.waitForURL(newSite+'move.html');
      page.once('dialog',d=>d.dismiss());
      await page.click('#home');
      assert.equal(page.url(),newSite+'move.html');
      page.once('dialog',d=>d.accept());
      await page.click('#home');
      await page.waitForFunction(()=>window.codexLaunchReady);
      assert.equal((await snapshot(page))[journal],damaged);
      await page.reload();
      await page.waitForURL(newSite+'move.html');
    });
    await profile(viewport,async page=>{
      await invalid(page,file);
      await expired(page,file);
      await boundaries(page);
      await languages(page,file);
    });
    console.log('Passed',viewport.width,'all',keys.length,'settings, guest recovery, privacy gates and 11 locales');
  }
}finally{
  await browser?.close();
  for(const server of servers)server.close();
}
