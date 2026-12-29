// Build the pinned fallback twice, without changing either checkout. Exercise
// both origins in one browser profile. All personal data and providers are fake.
// node scripts/browser-dual.mjs [--source] <v9.6.0 checkout>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {checkDisplay,functionalViewports} from './browser/widescreen.mjs';
import {waitForCatalogs,waitForCheck} from './browser/wait.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
const source=process.argv.includes('--source');
const args=process.argv.slice(2).filter(arg=>arg!=='--source');
assert.equal(args.length,1,'Supply the separate v9.6.0 checkout');
const baseline=path.resolve(args[0]);
const candidate=path.resolve(repo,source?'':'dist');
const rootCandidate=process.env.CODEX_NEW_DIR?path.resolve(process.env.CODEX_NEW_DIR):candidate;
const version=dir=>fs.readFileSync(path.join(dir,'version.js'),'utf8').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
const current=version(candidate);
assert.equal(version(rootCandidate),current);
assert.equal(version(baseline),'9.6.0');
assert(current.localeCompare(version(baseline),'en',{numeric:true})>0);
const next=current.replace(/\d+$/,n=>String(Number(n)+1));
const tools=JSON.parse(fs.readFileSync(path.join(repo,'tools.json'),'utf8'));
const ids=Object.keys(tools);
const branded=site=>site.prefix==='/'&&rootCandidate!==candidate&&site.dir===rootCandidate;
async function checkTitle(page,site,id){
  const title=id==='home'?'Unified Tools':tools[id].pageTitle;
  assert.equal(await page.title(),branded(site)?'Unified Tools':title,site.prefix+' '+id+' tab title');
}
const oldPath='/Codex-Calculators/';
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};

function compile(target,release){
  const dir=path.join(temporary,target);
  fs.cpSync(baseline,dir,{recursive:true,filter:file=>!['.git','node_modules','test-results','dist'].includes(path.basename(file))});
  if(release){
    const file=path.join(dir,'version.js');
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('"9.6.0"','"'+release+'"'));
    assert.equal(version(dir),release);
  }
  for(const step of source?['build']:['build','production']){
    execFileSync(process.execPath,['scripts/'+step+'.mjs'],{cwd:dir,stdio:'pipe'});
  }
  return path.resolve(dir,source?'':'dist');
}

async function host(prefix,build){
  const site={prefix,build,offline:false,missing:new Set()};
  const server=http.createServer((request,response)=>{
    if(site.offline){response.writeHead(503).end();return}
    const {pathname}=new URL(request.url,'http://localhost');
    if(!pathname.startsWith(prefix)){site.missing.add(pathname);response.writeHead(404).end();return}
    const file=pathname.slice(prefix.length)||'index.html';
    if(['data/site-summary.json','data/visits.json'].includes(file)){
      response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({count:7,time:Date.now()}));return;
    }
    const p=path.resolve(site.dir,file);
    if(!p.startsWith(site.dir+path.sep)||!fs.statSync(p,{throwIfNoEntry:false})?.isFile()){
      site.missing.add(pathname);response.writeHead(404).end();return;
    }
    response.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});
    response.end(fs.readFileSync(p));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  site.origin='http://127.0.0.1:'+server.address().port;
  site.url=site.origin+prefix;
  site.close=()=>{server.close();server.closeAllConnections()};
  return site;
}

// Chromium can stall an activating worker's first navigation under request
// interception. Block non-loopback traffic in the browser itself and stub
// only the signed-out sign-in choices, leaving the worker network untouched.
async function isolate(ctx,width){
  await ctx.addInitScript(mobile=>{
    const realFetch=window.fetch.bind(window);
    window.fetch=async(input,options)=>{
      const url=new URL(input.url||input,location.href);
      if(url.origin===location.origin)return realFetch(input,options);
      if(url.origin==='https://codex-accounts.unified-codex.workers.dev'){
        if(url.pathname==='/api/load')return Response.json({},{status:401});
        if(url.pathname==='/api/options')return Response.json({providers:['google','discord']});
      }
      throw new TypeError('Offline fixture');
    };
    if(mobile)Object.defineProperty(navigator,'standalone',{value:true});
    for(const key of ['codex-dashboard-intro-v1','riven-calculator-share-prompt-seen-v1','codex-account-tip-v1']){
      localStorage.setItem(key,'seen');
    }
  },width===393);
}

const rank=page=>page.getByRole('combobox',{name:'Riven rank',exact:true});
const read=page=>page.evaluate(()=>['riven-calculator-saved-setups-v1','codex-arbitrations-v1','codex-calcs-weekly-tracker-v1']
  .map(key=>JSON.parse(localStorage.getItem(key))));
async function save(page,name,value){
  await rank(page).selectOption(String(value));
  await page.locator('#saveSetupBtn').click();
  const field=page.locator('#setupNameInput');
  await field.fill(name);
  await field.press('Enter');
  await page.locator('#setupOverlay').waitFor({state:'hidden'});
  assert.equal((await read(page))[0].find(entry=>entry.name===name)?.rank,value);
}
async function update(page,site,dir){
  await page.waitForFunction(()=>window.codexLaunchReady);
  site.dir=dir;
  const expected=version(dir);
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  await waitForCheck(page,'Installer did not finish',async()=>!!(await navigator.serviceWorker.ready).waiting,{timeout:25000});
  await page.locator('#pwaUpdateMessage').filter({hasText:'v'+expected+' '}).waitFor();
  // The app removes the update marker during boot. Observe the replacement
  // document before clicking so the version check never probes the old page.
  const committed=page.waitForURL(url=>url.origin===site.origin&&url.searchParams.get('_codex_update')===expected,
    {waitUntil:'commit',timeout:20000});
  await Promise.all([committed,page.locator('#pwaUpdateNow').click()]);
  await page.locator('meta[name="riven-version"][content="'+expected+'"]').waitFor({state:'attached'});
  await waitForCatalogs(page);
  await waitForCheck(page,'Waiting for the new worker to take control',async release=>{
    const worker=navigator.serviceWorker.controller;
    if(worker?.state!=='activated')return 'installing';
    const channel=new MessageChannel();
    const response=new Promise(resolve=>{channel.port1.onmessage=event=>resolve(event.data)});
    worker.postMessage({type:'GET_VERSION'},[channel.port2]);
    const data=await response;
    return data?.version==='v'+release||'controller '+JSON.stringify(data);
  },{arg:expected,timeout:20000});
}

async function assets(page,site){
  const meta=await page.evaluate(async()=>{
    const link=rel=>document.querySelector('link[rel="'+rel+'"]').href;
    const url=link('manifest'),manifest=await (await fetch(url)).json();
    const images=await Promise.all([...manifest.icons.map(icon=>new URL(icon.src,url).href),
      ...Array.from(document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]'),a=>a.href)]
      .map(async src=>{
        const icon=new Image();icon.src=src;
        try{await icon.decode()}catch{throw Error('Could not decode '+new URL(src).pathname)}
        return [src,icon.naturalWidth,icon.naturalHeight];
      }));
    return {url,manifest,images,scope:(await navigator.serviceWorker.ready).scope,
      canonical:link('canonical'),social:document.querySelector('meta[property="og:image"]').content};
  });
  const {url,manifest,images}=meta;
  assert.equal(meta.scope,site.url);
  assert.equal(meta.canonical,site.prefix==='/'&&rootCandidate!==candidate?'https://unified-tools.com/':site.url);
  if(site.prefix==='/'&&rootCandidate!==candidate)assert.equal(meta.social,'https://unified-tools.com/icon-512.png');
  assert.equal(url,site.url+'manifest.json');
  assert.equal(new URL(manifest.scope,url).href,site.url);
  for(const field of ['start_url','id'])assert.equal(new URL(manifest[field],url).href,site.url+'index.html');
  assert.equal(manifest.display,'standalone');
  assert(images.length>=5);
  for(const [src,w,h] of images)assert(src.startsWith(site.url)&&w===h&&w>0,src);
  assert.deepEqual(images.slice(0,2).map(([,w])=>w),[192,512]);
  for(const shortcut of manifest.shortcuts){
    const target=new URL(shortcut.url,url);
    assert.equal(target.origin+target.pathname,site.url);
    assert(ids.includes(target.searchParams.get('tool')));
  }
  return manifest;
}

async function links(page,site,manifest){
  await page.goto(site.url+'?tool=home');
  await page.locator('#accountLink').waitFor();
  await checkTitle(page,site,'home');
  assert.equal(await page.locator('#moveToUnified, a[href$="move.html"]').count(),0);
  assert.equal(await page.locator('#accountLink').evaluate(a=>a.href),site.url+'?account=1');
  const policies=['privacy.html','terms.html'].map(file=>site.url+file);
  assert.equal(await page.locator('.codex-policies,.ai-disclaimer-footer').count(),0);
  assert.equal(await page.locator('#versionPopup #disclaimersOpen').count(),1);
  const urls=await page.locator('[data-open-calculator]').evaluateAll(links=>links.map(a=>a.href));
  assert.deepEqual(urls.sort(),ids.map(id=>site.url+'?tool='+id+'&lang=en').sort());
  // Keep exercising all pre-localization bookmarks and manifest shortcuts.
  for(const id of ids){
    const target=site.url+'?tool='+id;
    await page.goto(target);
    const tool=page.locator('#'+id+'App:not([aria-busy])');
    await tool.waitFor();
    await checkTitle(page,site,id);
    assert.equal(page.url(),target);
    assert.equal(await tool.locator('[data-tool-retry]').count(),0,id+' failed to load');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),id+' overflows');
  }
  await page.goto(site.url+'?account=1&tool=weekly');
  for(const provider of ['google','discord'])await page.locator('#'+provider).waitFor();
  await checkTitle(page,site,'home');
  assert.deepEqual(await page.locator('#entry .legal a').evaluateAll(links=>links.map(a=>a.href)),policies);
  await page.goto(site.url+'?tool=home&from=guide');
  await page.locator('[data-open-calculator="relic"]').click();
  await page.locator('#relicApp:not([aria-busy])').waitFor();
  await checkTitle(page,site,'relic');
  await page.locator('#relicApp [data-calc-back]').click();
  await page.locator('#calculatorHome').waitFor();
  await checkTitle(page,site,'home');
  assert.equal(page.url(),site.url+'?tool=home&from=guide');
  return manifest.shortcuts.map(item=>new URL(item.url,site.url).href);
}

async function offline(ctx,page,site,targets){
  site.offline=true;
  await ctx.setOffline(true);
  try{
    for(const url of targets){
      const response=await page.goto(url);
      assert(response.ok()&&response.fromServiceWorker(),url+' was unavailable from cache');
      const id=new URL(url).searchParams.get('tool');
      if(branded(site))assert.equal(await page.title(),'Unified Tools',url);
      if(id){
        await page.locator('#'+id+'App:not([aria-busy]) [data-calc-back]').waitFor();
        assert.equal(await page.locator('[data-tool-retry]').count(),0,id+' could not open offline');
      }
      if(/\/(privacy|terms)\.html$/.test(url)){
        assert.equal(await page.locator('header a').evaluate(a=>a.href),site.url);
        assert.deepEqual(await page.locator('.legal a').evaluateAll(links=>links.slice(0,2).map(a=>a.href)),
          [site.url+'?account=1',site.url+'?guest=1']);
      }
    }
  }finally{
    site.offline=false;
    await ctx.setOffline(false);
  }
}

async function exercise(ctx,sites,viewport,prior,recovery){
  const [legacy,root]=sites;
  const errors=[];
  const page=await ctx.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  if(process.env.CODEX_DUAL_TRACE){
    page.on('framenavigated',frame=>{if(frame===page.mainFrame())console.log('Navigation',frame.url().split('#')[0])});
    page.on('requestfailed',r=>{if(r.isNavigationRequest())console.log('Failed',r.failure())});
    page.on('pageerror',err=>console.log(err.message));
  }
  page.setDefaultTimeout(20000);
  legacy.dir=prior;
  root.dir=root.build;
  await page.goto(legacy.url+'index.html?tool=riven');
  await checkDisplay(page,viewport);
  await waitForCatalogs(page);
  if(viewport.width===393)assert.equal(await page.locator('html').getAttribute('data-ios-standalone'),'1');
  await save(page,'Before update',4);
  const snapshot=await page.evaluate(()=>setupSnapshot());
  const fragment='#setup='+Buffer.from(JSON.stringify(snapshot)).toString('base64url');
  const previous=await read(page);
  // The first document predates its controller. Exercise a returning install
  // so Chromium has served a navigation with the old worker before replacing it.
  const reopened=await page.reload();
  assert(reopened.ok()&&reopened.fromServiceWorker(),'The pinned worker must serve the saved profile before upgrade');
  assert.equal(await page.locator('meta[name="riven-version"]').getAttribute('content'),version(prior));
  await waitForCatalogs(page);
  await rank(page).waitFor();
  assert.deepEqual(await read(page),previous);
  await update(page,legacy,legacy.build);
  assert.deepEqual(await read(page),previous);
  // First visit to the root is only the hub. No other tool is used before
  // reopening installed shortcuts offline. The origins must share no storage.
  await page.goto(root.url+'?tool=home');
  await waitForCatalogs(page);
  assert.deepEqual(await read(page),[null,null,null]);
  const manifest=await assets(page,root);
  await offline(ctx,page,root,manifest.shortcuts.map(item=>new URL(item.url,root.url).href));
  assert.equal((await read(page))[0],null,'No local setups should cross origins');
  const expected=new Map();
  for(const site of sites){
    await page.goto(site.url+'?tool=home');
    await waitForCatalogs(page);
    const shortcuts=await links(page,site,await assets(page,site));
    await page.goto(site.url+'?from=guide'+fragment);
    await rank(page).waitFor();
    assert.deepEqual(await page.evaluate(()=>setupSnapshot()),snapshot);
    assert.equal(new URL(page.url()).hash,fragment);
    assert.deepEqual((await read(page))[0],site===root?null:previous[0]);
    await page.locator('#rivenApp [data-calc-back]').click();
    await page.locator('#calculatorHome').waitFor();
    assert.equal(page.url(),site.url+'?from=guide');
    await offline(ctx,page,site,['privacy.html','terms.html'].map(name=>site.url+name));
    await page.goto(site.url+'?tool=riven');
    const value=site===root?7:2;
    await save(page,'After update',value);
    await page.goto(site.url+'?tool=weekly');
    await page.locator('[data-w-id=netracells][data-w-change="1"]').click();
    await page.locator('#weeklyPulseCount').filter({hasText:'1 / 5'}).waitFor();
    await page.goto(site.url+'?tool=arbitrations');
    await page.locator('#arbFavorite').fill('Cerberus');
    await page.locator('#arbFavorite').press('Enter');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-arbitrations-v1')||'null')?.favorites?.includes('SolNode43'));
    const saved=await read(page);
    expected.set(site,saved);
    await page.goto(site.url+'index.html?tool=home');
    await update(page,site,recovery);
    assert.deepEqual(await read(page),saved);
    await offline(ctx,page,site,[...shortcuts,site.url+'index.html?tool=weekly']);
    await page.locator('#weeklyPulseCount').filter({hasText:'1 / 5'}).waitFor();
    await offline(ctx,page,site,[site.url+'?tool=riven']);
    await page.locator('#loadSetupBtn').click();
    await page.locator('#setupDialogContent .saved-load').filter({hasText:'After update'}).click();
    assert.equal(await rank(page).inputValue(),String(value));
    assert.deepEqual(await read(page),saved);
    assert.deepEqual([...site.missing],[]);
  }
  for(const site of sites){
    await page.goto(site.url+'?tool=home');
    assert.deepEqual(await read(page),expected.get(site));
  }
  assert.deepEqual(errors,[]);
}

const temporary=fs.mkdtempSync(path.join(repo,'test-results-dual-'));
let browser;
const sites=[];
try{
  const prior=compile('legacy'),recovery=compile('recovery',next);
  sites.push(await host(oldPath,candidate),await host('/',rootCandidate));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--proxy-server=127.0.0.1:0','--proxy-bypass-list=127.0.0.1']});
  for(const viewport of functionalViewports){
    const mobile=viewport.width===393;
    const ctx=await browser.newContext({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',locale:'en-US'});
    try{
      await isolate(ctx,viewport.width);
      await exercise(ctx,sites,viewport,prior,recovery);
      console.log(viewport.width+'x'+viewport.height,'both mounts',ids.length,'tools / share / install / offline,',
        version(prior)+' → '+current+' → '+next,'preserved separate profiles');
    }finally{await ctx.close()}
  }
}finally{
  await browser?.close();
  for(const site of sites)site.close();
  fs.rmSync(temporary,{recursive:true,force:true});
}
