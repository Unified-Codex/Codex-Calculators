// Same release, changed data. Exercise both refresh buttons against a real
// service worker, including corrupted upstream data and a new offline page.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {validateDrops,validateLoadouts} from './catalog.mjs';
import {functionalViewports,checkDisplay} from './browser/widescreen.mjs';
import {waitForCatalogs} from './browser/wait.mjs';

const source=fileURLToPath(new URL('../',import.meta.url));
const pages=resolve(process.env.CODEX_MOVE_DIR||source),root=resolve(process.env.CODEX_NEW_DIR||pages);
const assets=new Set([...JSON.parse(readFileSync(join(source,'build-assets.json'))).assets,'sw.js']);
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const marker={drops:'Catalog Test Cache',loadouts:'Catalog Test Frame'};
const names=Object.keys(marker);
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,24);
const version=readFileSync(join(pages,'version.js'),'utf8').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];

function fixtures(dir){
  const files=new Map();
  for(const name of names){
    const file='data/'+name+'.json',initial=readFileSync(join(dir,file)),data=JSON.parse(initial);
    if(name==='drops'){
      if(data.schema===3)data.columns[3][0]=data.dictionaries[3].push(marker.drops)-1;
      else data.rows[0][3]=marker.drops;
      validateDrops(data);
    }else{
      data.categories.warframe.push({name:marker.loadouts,id:'family:warframe:catalogtestframe',aliases:[]});
      validateLoadouts(data);
    }
    files.set(file,{initial,updated:Buffer.from(JSON.stringify(data)),invalid:'{"schema":2}',requests:0});
  }
  return files;
}
async function host(dir,prefix){
  const site={files:fixtures(dir),stage:'initial'};
  const server=createServer((req,res)=>{
    const {pathname}=new URL(req.url,'http://localhost');
    const file=pathname.slice(prefix.length)||'index.html';
    if(site.stage==='offline'){res.writeHead(503).end();return}
    if(!pathname.startsWith(prefix)){res.writeHead(404).end();return}
    if(file==='data/site-summary.json'){
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({count:7,time:Date.now()}));return;
    }
    if(!assets.has(file)){res.writeHead(404).end();return}
    const entry=site.files.get(file);
    if(entry)entry.requests++;
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(entry?entry[site.stage]:readFileSync(join(dir,file)));
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  site.url='http://127.0.0.1:'+server.address().port+prefix;
  site.close=()=>{server.close();server.closeAllConnections()};
  return site;
}
async function read(page,site,stage,force=false){
  for(const name of names){
    const result=await page.evaluate(async({name,force})=>{
      const response=await window.codexPublicCatalog(name,force);
      const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
      const bytes=Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('');
      return [bytes,response.headers.get('X-Codex-Hash'),response.headers.get('X-Codex-Stale')];
    },{name,force});
    const expected=hash(site.files.get('data/'+name+'.json')[stage]);
    assert.deepEqual(result,[expected,expected,site.stage==='invalid'?'1':null],name+' during '+site.stage);
  }
}
async function open(page,site,name){
  await page.goto(site.url+'?tool='+(name==='drops'?'drops':'loadout'));
  for(const selector of ['#shareWelcomeClose','#accountTipClose']){
    if(await page.locator(selector).isVisible())await page.click(selector);
  }
  await page.locator((name==='drops'?'#ddRefresh':'#lrRefresh')+':enabled').waitFor();
  assert.equal(await page.getAttribute('meta[name=riven-version]','content'),version);
}
async function visible(page,name){
  const drops=name==='drops';
  await page.fill(drops?'#ddSearch':'#lrExcludeSearch',marker[name]);
  await page.locator(drops?'#ddResults':'#lrExcludeList').filter({hasText:marker[name]}).waitFor();
}
async function check(browser,site,viewport){
  const ctx=await browser.newContext({viewport,screen:viewport,hasTouch:viewport.width===393,
    locale:'en-US',reducedMotion:'reduce'});
  try{
    ctx.setDefaultTimeout(15000);
    await ctx.route(url=>url.origin!==new URL(site.url).origin,route=>route.abort());
    await ctx.routeWebSocket(/.*/,socket=>socket.close());
    site.stage='initial';
    const page=await ctx.newPage();
    await page.goto(site.url+'?tool=home');
    await checkDisplay(page,viewport);
    await waitForCatalogs(page);
    assert.equal(await page.evaluate(async()=>(await navigator.serviceWorker.ready).scope),site.url);
    site.stage='updated';
    await read(page,site,'initial'); // Daily cache remains valid until a manual check.
    for(const name of names){
      await open(page,site,name);
      const entry=site.files.get('data/'+name+'.json'),before=entry.requests;
      const button=name==='drops'?'#ddRefresh':'#lrRefresh';
      await page.click(button);
      await page.locator(button+':enabled').waitFor();
      await visible(page,name);
      assert.equal(entry.requests,before+1,name+' manual refresh');
    }
    await read(page,site,'updated');
    site.stage='invalid';
    await read(page,site,'updated',true);
    await page.close();
    site.stage='offline';
    await ctx.setOffline(true);
    const fresh=await ctx.newPage();
    for(const name of names){
      await open(fresh,site,name);
      await visible(fresh,name);
    }
    await read(fresh,site,'updated');
    console.log('Same-version catalogs passed',new URL(site.url).pathname,version,viewport.width);
  }finally{await ctx.close()}
}

const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
try{
  for(const [dir,prefix] of [[pages,'/Codex-Calculators/'],[root,'/']]){
    const site=await host(dir,prefix);
    try{for(const viewport of functionalViewports)await check(browser,site,viewport)}
    finally{site.close()}
  }
}finally{await browser.close()}

// Isolated comparison on the diagnostic branch only, after the normal catalog checks.
if(process.env.GITHUB_REF==='refs/heads/codex/compare-invigoration-oracle')await import('./audit-invigorations.mjs');
