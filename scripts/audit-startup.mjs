// Repeatable, local-only measurements. Pass the directory of a built tree (or dist).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {waitForCatalogs} from './browser/wait.mjs';
import {functionalViewports,checkDisplay} from './browser/widescreen.mjs';
const dir=path.resolve(process.argv[2]||'.');
const prefix='/Codex-Calculators/';
const types={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png',webp:'image/webp'};
const files=new Map(),requests=[];
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const file=url.pathname.slice(prefix.length)||'index.html',p=path.resolve(dir,file);
  if(!url.pathname.startsWith(prefix)||!p.startsWith(dir+path.sep)){res.writeHead(404).end();return}
  if(!files.has(file)){
    const data=/^data\/(visits|site-summary)\.json$/.test(file)?JSON.stringify({count:7,time:Date.now()}):
      fs.statSync(p,{throwIfNoEntry:false})?.isFile()?fs.readFileSync(p):null;
    if(!data){res.writeHead(404).end();return}
    files.set(file,gzipSync(data));
  }
  const bytes=files.get(file);
  requests.push({file,bytes:bytes.length});
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'application/octet-stream','Content-Encoding':'gzip','Cache-Control':'no-store'});
  res.end(bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const home='http://127.0.0.1:'+server.address().port+prefix+'?tool=home';
const browser=await chromium.launch();
function stats(){
  const totals={requests:requests.length,gzipBytes:requests.reduce((sum,r)=>sum+r.bytes,0),catalogs:requests.filter(r=>/^data\/(drops|loadouts)\.json$/.test(r.file)).length};
  requests.length=0;return totals;
}
async function sample(i,viewport){
  const ctx=await browser.newContext({viewport,screen:viewport,reducedMotion:'reduce',locale:'en-US'});
  const external=new Map();
  await ctx.route('https://**',route=>{const host=new URL(route.request().url()).hostname;external.set(host,(external.get(host)||0)+1);return route.abort()});
  const page=await ctx.newPage();
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  async function memory(){
    await cdp.send('HeapProfiler.collectGarbage');
    return Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(m=>['JSHeapUsedSize','JSEventListeners','Documents','Nodes'].includes(m.name)).map(m=>[m.name,m.value]));
  }
  async function launch(){
    await page.goto(home,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.codexLaunchReady&&document.querySelector('#calculatorHome')?.offsetWidth,null,{polling:10});
    return Math.round(await page.evaluate(()=>performance.now()));
  }
  stats();
  const cold=await launch();
  await checkDisplay(page,viewport);
  await waitForCatalogs(page);
  await page.waitForTimeout(500);
  const install=stats();
  assert.equal(install.catalogs,2);
  const warm=await launch();
  await page.waitForTimeout(750);
  const repeat=stats();assert.equal(repeat.catalogs,0);
  const row={...viewport,cold,warm,install,repeat};
  if(i===0){
    external.clear();
    await page.waitForTimeout(6000);row.idle6s={...stats(),external:[...external]};
    async function cycle(){
      for(const tool of ['relic','duplicate','gunco','weekly']){
        await page.evaluate(id=>document.querySelector('[data-open-calculator="'+id+'"]').click(),tool);
        await page.locator('#'+tool+'App:not([aria-busy])').waitFor();
        await page.evaluate(id=>document.querySelector('#'+id+'App [data-calc-back]').click(),tool);
        await page.locator('#calculatorHome').waitFor();
      }
    }
    await cycle();await page.waitForTimeout(500);row.first=await memory();
    for(let n=0;n<8;n++)await cycle();
    await page.waitForTimeout(500);row.final=await memory();
  }
  await ctx.close();console.log(JSON.stringify(row));
}
try{
  for(const viewport of functionalViewports){
    for(let i=0;i<Number(process.argv[3]||5);i++)await sample(i,viewport);
  }
}finally{await browser.close();server.close()}
