// Run after scripts/production.mjs --root. Test the app served by the real
// routing Worker, including navigations answered by an installed service worker.
// Add --all for the complete tool by locale matrix at both widths.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname,join} from 'node:path';
import {chromium} from 'playwright';
import worker from '../hosting/site.mjs';
import {site} from '../hosting/targets.mjs';
import {toolIds} from '../hosting/search-routes.mjs';
import {locales} from './languages.mjs';
import {searchCopy} from './search-copy.mjs';
import {searchEnvironment} from './search-fixture.mjs';
import {installFeeds} from './browser/feeds.mjs';
import {waitForCatalogs} from './browser/wait.mjs';

const choice='riven-language-preference';
const all=process.argv.includes('--all');
const entries=all?toolIds.flatMap(id=>locales.map(lang=>[id,lang])):
  Array.from({length:Math.max(toolIds.length,locales.length)},(_,i)=>[toolIds[i%toolIds.length],locales[i%locales.length]]);
const files=new Set([...JSON.parse(readFileSync('build-assets.json')).assets,'sw.js','offline-shell.txt']);
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'};
const env=searchEnvironment();
const errors=[];
let offline=false;
const server=createServer(async(req,res)=>{
  if(offline)return res.writeHead(503).end();
  if(req.headers.host!==server.address().address+':'+server.address().port||req.method!=='GET')
    return res.writeHead(403).end();
  try{
    const file=req.url.slice(1).split('?')[0];
    if(!file||file==='index.html'){
      const page=await worker.fetch(new Request(site+req.url,{headers:req.headers}),env);
      return res.writeHead(page.status,Object.fromEntries(page.headers)).end(Buffer.from(await page.arrayBuffer()));
    }
    if(file==='data/site-summary.json')return res.writeHead(200,{'Content-Type':'application/json'})
      .end(JSON.stringify({count:7,time:Date.now()}));
    if(!files.has(file))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(readFileSync(join('dist',file)));
  }catch(error){errors.push(error.message);res.destroy()}
});

async function run(browser,origin,width,installed=false){
  const viewport={width,height:900},mobile=width===393;
  const preferred=installed?null:'fr';
  const ctx=await browser.newContext({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile,
    serviceWorkers:installed?'allow':'block',reducedMotion:'reduce',locale:'en-US',
    storageState:installed?undefined:{cookies:[],origins:[{origin,localStorage:[{name:choice,value:preferred}]}]}});
  try{
    // Don't intercept the installing worker's first navigation. Chromium
    // blocks all external traffic even when Playwright routing is disabled.
    if(!installed){
      await ctx.route('https://**',route=>route.abort());
      await installFeeds(ctx);
    }
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>{
      if(e.violatedDirective.startsWith('script-src'))throw Error('Blocked script in search page');
    }));
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>{if(new URL(req.url()).pathname==='/api/load')errors.push('Unexpected account load')});
    const saved=()=>page.evaluate(key=>localStorage.getItem(key),choice);
    async function checkEntry(id,lang){
      const path='/?tool='+id+'&lang='+lang;
      const copy=searchCopy(id,lang);
      assert.equal(await page.locator('link[rel="canonical"]').evaluate(el=>el.href),site+path);
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),site+path);
      if(!installed){
        const result=await page.evaluate(()=>({
          links:[...document.querySelectorAll('link[hreflang]')].map(link=>link.href),
          graph:JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)
        }));
        assert.deepEqual(result.links,[...locales,'en'].map(key=>site+'/?tool='+id+'&lang='+key));
        assert.equal(result.graph.url,site+path);
        assert.equal(result.graph.breadcrumb.itemListElement[1].item,site+path);
      }
      assert((await page.title()).includes(copy.title),path+' title');
      const guide=page.locator('[data-search-guide="'+id+'"]');
      await guide.waitFor();
      // The calculator deliberately uses a left-to-right body for numeric
      // controls. Check the actual reading direction of the localized prose.
      const direction=lang==='ar'?'rtl':'ltr';
      assert(await guide.evaluate((box,dir)=>[...box.children].every(el=>getComputedStyle(el).direction===dir),direction),
        path+' reading direction');
      const text=await guide.innerText();
      for(const value of [copy.title,copy.description,copy.guide])assert(text.includes(value),path+' guide');
      assert.equal(await page.locator('meta[name="description"]').getAttribute('content'),copy.description,path);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),path+' overflow');
    }
    async function visit(id,lang,mode='cold'){
      const path='/?tool='+id+'&lang='+lang;
      const response=await (mode==='reload'?page.reload():page.goto(origin+path));
      assert.equal(response.status(),200,path);
      assert.equal(response.fromServiceWorker(),mode!=='cold',mode+' '+path);
      await page.waitForFunction(()=>window.codexLaunchReady);
      const app=page.locator('#'+id+'App:not([aria-busy])');
      await app.waitFor();
      assert.equal(await app.locator('[data-tool-retry]').count(),0,path);
      await page.locator('html[lang="'+lang+'"][dir="'+(lang==='ar'?'rtl':'ltr')+'"]').waitFor({state:'attached'});
      assert.equal(await page.evaluate(()=>window.codexResolvedLanguage()),lang,path);
      assert.equal(await saved(),preferred,'Link must leave saved language untouched');
      await checkEntry(id,lang);
      assert(!response.headers()['x-robots-tag']?.includes('noindex'),path);
      if(!installed){
        const packs=await page.evaluate(()=>performance.getEntriesByType('resource')
          .map(item=>new URL(item.name).pathname).filter(path=>path.startsWith('/i18n/generated-')));
        assert.deepEqual([...new Set(packs)],lang==='en'?[]:['/i18n/generated-'+lang+'.js'],path+' language packs');
      }
    }
    if(installed){
      await visit('riven','ar');
      await waitForCatalogs(page);
      await visit('weekly','zh-Hant','warm');
      offline=true;
      await ctx.setOffline(true);
      await visit('weekly','zh-Hant','reload');
      await visit('riven','ar','offline');
      const cached=await page.evaluate(async()=>{
        const files=[];
        for(const name of await caches.keys())for(const key of await (await caches.open(name)).keys()){
          const url=new URL(key.url);
          if(url.pathname.startsWith('/_search/')||url.searchParams.has('lang'))files.push(url.pathname);
        }
        return files;
      });
      assert.deepEqual(cached,[],'Search pages must not enlarge the offline install');
    }else{
      for(const [id,lang] of entries){
        try{await visit(id,lang)}
        catch(error){throw Error('Search entry '+id+' / '+lang+' at '+width,{cause:error})}
      }
    }
    async function checkHub(){
      await page.locator('#calculatorHome').waitFor();
      assert.equal(await page.title(),'Unified Tools','Stale entry title');
      assert.equal(await page.locator('link[hreflang],script[type="application/ld+json"]').count(),0);
      assert.equal(await page.locator('[data-search-guide]:visible').count(),0,'Stale guide');
      const links=await page.locator('#calculatorHome a[data-open-calculator]:visible').evaluateAll(items=>items.map(link=>{
        const url=new URL(link.href),id=link.dataset.openCalculator;
        return url.origin===location.origin&&url.searchParams.get('tool')===id&&
          url.searchParams.get('lang')===window.codexResolvedLanguage()?id:null;
      }));
      assert.deepEqual(links.sort(),[...toolIds].sort(),'Every tool needs a visible, localized link');
    }
    const open=link=>mobile?link.tap():link.click();
    await open(page.locator('main:visible [data-calc-back]').first());
    await checkHub();
    await open(page.locator('[data-open-calculator="coin"]'));
    await page.locator('#coinApp:not([aria-busy])').waitFor();
    assert.equal(page.url(),origin+'/?tool=coin&lang='+await page.evaluate(()=>window.codexResolvedLanguage()));
    await checkEntry('coin',await page.evaluate(()=>window.codexResolvedLanguage()));
    await page.goBack();
    await checkHub();
    assert.equal(await saved(),preferred);
    await page.selectOption('#rivenLanguage','es');
    await page.locator('html[lang="es"]').waitFor({state:'attached'});
    assert.equal(await saved(),'es','Only an explicit selection should persist');
    await checkHub();
    // An older history entry must not undo the language selected on the hub.
    await page.goForward();
    await page.locator('#coinApp:not([aria-busy])').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('lang'),null);
    await page.reload();
    await page.locator('html[lang="es"] #coinApp:not([aria-busy])').waitFor();
    assert.equal(await saved(),'es');
    await page.goto(origin+'/?tool=coin');
    await page.locator('#coinApp:not([aria-busy])').waitFor();
    await page.locator('html[lang="es"]').waitFor({state:'attached'});
    assert.equal(await saved(),'es');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
  args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--proxy-server=127.0.0.1:0','--proxy-bypass-list=127.0.0.1']});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  // The public description and guidance should also survive a blocked script.
  const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:393,height:800}});
  await plain.goto(origin+'/?tool=riven&lang=ar');
  const guide=plain.locator('html[lang="ar"][dir="rtl"] [data-search-guide]');
  assert(await guide.isVisible()&&(await guide.innerText()).includes(searchCopy('riven','ar').guide));
  assert.equal(await guide.locator('a').evaluate(el=>el.href),origin+'/');
  await plain.close();
  await run(browser,origin,1440);
  if(all)await run(browser,origin,393);
  await run(browser,origin,393,true);
  console.log('Search links:',entries.length,'URLs at',all?'1440 and 393':'1440',
    'plus mobile install, warm and offline navigation passed');
}finally{
  server.close();
  server.closeAllConnections();
  await browser.close();
}
