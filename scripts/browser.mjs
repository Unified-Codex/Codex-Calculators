import {checkDisclaimers} from './browser/disclaimers.mjs';
import {checkOfflineLanguages} from './browser/locale-layout.mjs';
import sitewide from './browser/sitewide.mjs';
import {checkToolIcons} from './browser/icons.mjs';
import widescreen,{checkDisplay,layoutDisplays} from './browser/widescreen.mjs';
import {browserPlan,runBrowserChecks} from './browser/plan.mjs';
import recovery from './browser/recovery.mjs';
import startup from './browser/startup.mjs';
import preferences from './browser/preferences.mjs';
import {installFeeds} from './browser/feeds.mjs';
import {waitForCatalogs} from './browser/wait.mjs';
// Run against a disposable HTTP origin with the same subpath as GitHub Pages.
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const {values} = parseArgs({options: {engine: {type: 'string', default: 'chromium'}, wide: {type: 'boolean'}, dist: {type: 'boolean'}, tool: {type: 'string'}, shard: {type:'string'}, parallel: {type:'boolean'}, metrics: {type: 'boolean'}}});
const plan=browserPlan(values,process.env.PORTAU_TEST_ORIGIN);
const dir = values.dist ? path.join(root, 'dist') : root;
const registry=JSON.parse(fs.readFileSync(path.join(root,'tools.json'),'utf8'));
const toolIds = Object.keys(registry);
if (values.tool && !Object.hasOwn(registry, values.tool)) {
  console.error('Unknown tool: ' + values.tool + '. Choose ' + toolIds.join(', '));
  process.exit(1);
}
if(!['chromium','firefox','webkit','msedge'].includes(values.engine))throw Error('Unknown browser: '+values.engine);
const edge=values.engine==='msedge';
const browserType=(await import('playwright'))[edge?'chromium':values.engine];
const started = performance.now();
// Exercise independent trackers before the dashboard shares their cached results.
const targets = values.tool ? [values.tool] : [...toolIds.filter(id=>id!=='dashboard'),'dashboard'];
const mode = values.dist ? 'dist' : 'source';
const prefix='/Codex-Calculators/';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/health'){
    res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({error:'offline fixture'}));return;
  }
  // The separate release build writes the real aggregate.
  if(['visits','site-summary'].some(name=>url.pathname===prefix+'data/'+name+'.json')){
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({count:123456,time:Date.now()}));return;
  }
  const p=path.resolve(dir,url.pathname.slice(prefix.length)||'index.html');
  if(!url.pathname.startsWith(prefix)||!p.startsWith(path.resolve(dir)+path.sep)||!fs.statSync(p,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);res.end();return;
  }
  res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');
  if(path.basename(p)==='index.html' && process.env.PORTAU_TEST_ORIGIN){
    const local=new URL(process.env.PORTAU_TEST_ORIGIN);
    assert(local.hostname==='127.0.0.1' && local.protocol==='http:');
    const host='codex-portau.unified-codex.workers.dev';
    res.end(fs.readFileSync(p,'utf8').replaceAll('https://'+host,local.origin).replaceAll('wss://'+host,'ws://'+local.host));
    return;
  }
  res.end(fs.readFileSync(p));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+prefix;
let browser;
async function checkSitewide(){
  for(const viewport of plan.sitewide){
    const tabs=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',reducedMotion:'reduce'});
    await tabs.route('https://**',r=>r.abort());
    console.log(mode,'sitewide',viewport.width+'x'+viewport.height);
    try{await sitewide(tabs,url)}finally{await tabs.close()}
  }
}
async function checkTools(viewports=plan.functional){
  for(const viewport of viewports){
    const {width,height}=viewport;
    const colorScheme=width===393?'light':'dark';
    let stage = 'setup';
    const ctx=await browser.newContext({viewport,screen:viewport,colorScheme,locale:'en-US',reducedMotion:'reduce'});
    await ctx.tracing.start({screenshots:true,snapshots:true});
    try{
    const page=await ctx.newPage(),errors=[];
    let dropRequests=0,accountRequests=0;
    page.on('request',r=>{if(r.url().startsWith('https://codex-accounts.unified-codex.workers.dev/'))accountRequests++});
    page.on('request',r=>{if(r.url().endsWith('/data/drops.json'))dropRequests++});
    page.on('console',m=>{if(m.type()==='error'&&/violates.*Content Security Policy/i.test(m.text()))errors.push(m.text())});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join(' ')));
    page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
    await ctx.route('https://**',route=>route.abort());
    await ctx.route('https://codex-accounts.unified-codex.workers.dev/api/total-accounts',route=>
      route.fulfill({json:{count:42},headers:{'Access-Control-Allow-Origin':'*'}}));
    let arbitrationTime;
    const feeds=await installFeeds(ctx,()=>arbitrationTime??Date.now());
    stage = 'homepage';
    // Start directly on the tool grid to keep feed request counts isolated.
    await page.goto(url+'?tool=home');
    await checkDisplay(page,viewport);
    const $=s=>page.locator(s);
    const wait=async fn=>{
      try{await page.waitForFunction(fn)}
      catch(error){throw new Error(String(fn)+' · '+error.message,{cause:error})}
    };
    async function welcome(){
      if(await $('#shareWelcomeClose').isVisible())await $('#shareWelcomeClose').click();
      if(await $('#accountTipClose').isVisible()){
        await $('#accountTipClose').click();
        await $('#supportTipClose').click();
      }
    }
    await welcome();
    if(targets.includes('dashboard')){
      stage='first-visit tips and order migration';
      await startup(browser,url,width);
    }
    if(targets.includes('teshin')){
      stage='Steel Essence on first hub visit';
      await $('[data-open-calculator="teshin"] .steel-essence-art').evaluate(async icon=>{
        const background=getComputedStyle(icon).backgroundImage;
        if(!icon.offsetWidth||!icon.offsetHeight||!background.startsWith('url('))throw Error('Missing Steel Essence on hub');
        const image=new Image();
        image.src=background.slice(5,-2);
        await image.decode();
        if(image.naturalWidth!==128||getComputedStyle(icon,'::after').maskImage!==background)throw Error('Missing Steel Essence artwork or tint');
      });
    }
    const checkOffsets = async selector => {
      const labels = await $(selector+' [role=option]').allTextContents();
      const offsets = labels.slice(1).map(text=>text.match(/^\(UTC[+-]\d\d:\d\d\)/)?.[0]);
      assert(offsets.length>30&&offsets.every(Boolean));
      assert.equal(new Set(offsets).size,offsets.length);
      assert(labels.some(text=>text.startsWith('(UTC-10:00) Honolulu')));
    };
    if (!values.tool) {
    assert.equal(await $('html').getAttribute('data-pal'),colorScheme==='dark'?'wally':'lotus');
    stage='manual theme priority';
    const paletteState=()=>page.evaluate(()=>{
      const root=document.documentElement,style=getComputedStyle(root);
      return [root.dataset.pal||'',style.colorScheme,style.getPropertyValue('--bg').trim(),
        style.getPropertyValue('--acc').trim(),document.querySelector('#tl [aria-checked=true]')?.dataset.k];
    });
    const themeIds=await $('#tl [data-k]').evaluateAll(items=>items.map(item=>item.dataset.k));
    assert(themeIds.includes('')&&themeIds.includes('lotus')&&themeIds.includes('wally'));
    for(const id of themeIds){
      const scheme=id==='lotus'?'light':'dark';
      await page.emulateMedia({colorScheme:scheme});
      await $('#tb').click();await $('#tl [data-k="'+id+'"]').click();
      const selected=await paletteState();
      assert.equal(selected[0],id);assert.equal(selected[1],scheme);assert.equal(selected[4],id);
      const contrast=await page.evaluate(()=>{
        const style=getComputedStyle(document.documentElement);
        // The selected filter mixes its accent into the panel. Read the
        // browser's actual sRGB colors, including color-mix() and short hex.
        const filter=getComputedStyle(document.querySelector('#weeklyApp .weekly-filter[aria-pressed=true]'));
        const pixel=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
        function luminance(color){
          pixel.fillStyle=color;pixel.fillRect(0,0,1,1);
          const [r,g,b]=Array.from(pixel.getImageData(0,0,1,1).data,v=>v/255)
            .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
          return .2126*r+.7152*g+.0722*b+.05;
        }
        const token=key=>luminance(style.getPropertyValue('--'+key).trim());
        const ratio=(a,b)=>Math.max(a/b,b/a);
        const accent=token('acc');
        return Math.min(ratio(accent,token('panel2')),ratio(accent,token('accfg')),ratio(token('pos'),token('panel')),
          ratio(luminance(filter.color),luminance(filter.backgroundColor)));
      });
      assert(contrast>=4.5,(id||'Tenno Void')+' text contrast '+contrast);
      if(id==='lotus'){
        // Until the theme script runs, CSS alone supplies the system palette.
        const [lotus,automatic,light]=await page.evaluate(()=>{
          const {dataset}=document.documentElement,{theme,pal}=dataset;
          const style=getComputedStyle(document.documentElement);
          const colors=()=>['bg','panel','panel2','pos','acc','accfg'].map(key=>style.getPropertyValue('--'+key).trim());
          const selected=colors();
          try{
            delete dataset.pal;delete dataset.theme;
            const automatic=colors();
            dataset.theme='light';
            return [selected,automatic,colors()];
          }finally{
            dataset.pal=pal;
            if(theme===undefined)delete dataset.theme;else dataset.theme=theme;
          }
        });
        assert.deepEqual(automatic,lotus,'System light palette');
        assert.deepEqual(light,lotus,'Light palette without a saved swatch');
      }
      if(id==='')assert.equal(selected[2],'#12111c');
      await page.emulateMedia({colorScheme:scheme==='dark'?'light':'dark'});
      assert.deepEqual(await paletteState(),selected,'System override for '+(id||'Tenno Void'));
      if(id===''||id==='lotus'){
        await page.reload();await welcome();
        assert.deepEqual(await paletteState(),selected,'Theme lost on reload for '+(id||'Tenno Void'));
      }
    }
    await page.emulateMedia({colorScheme});
    await $('#tb').click();await $('#tl [data-k="gold"]').click();
    const zoneInput=$('#codexTimezoneSearch');
    await zoneInput.click();
    assert.equal(await zoneInput.inputValue(),'');
    await checkOffsets('#codexTimezoneResults');
    await zoneInput.fill('UTC+03:30');
    assert.equal(await $('#codexTimezoneResults [data-zone="Asia/Tehran"]').count(),1);
    await zoneInput.fill('UTC-10:00');
    assert.equal(await $('#codexTimezoneResults [role=option]').count(),1);
    await zoneInput.fill('Tahiti');
    assert.equal(await $('#codexTimezoneResults [data-zone="Pacific/Tahiti"]').count(),1);
    await zoneInput.press('Enter');
    await zoneInput.click();
    const selectedZone=$('#codexTimezoneResults [aria-selected="true"]');
    assert.equal(await selectedZone.getAttribute('data-zone'),'Pacific/Tahiti');
    assert.equal(await $('#codexTimezoneResults [data-zone="Pacific/Honolulu"]').count(),0);
    await zoneInput.press('Enter');
    assert.equal(await $('#codexTimezone').inputValue(),'Pacific/Tahiti','Enter without a search must keep the saved city');
    assert.equal(await zoneInput.getAttribute('aria-expanded'),'false');
    await zoneInput.fill('Buenos Aires');
    assert.equal(await $('#codexTimezoneResults [role=option]').count(),1);
    assert((await $('#codexTimezoneResults').innerText()).includes('Buenos Aires, Argentina'));
    await zoneInput.fill('new york');await zoneInput.press('Enter');
    assert.equal(await $('#codexTimezone').inputValue(),'America/New_York');
    const cycle=$('#codexClockFormat');
    assert.equal(await cycle.inputValue(),'auto');
    const clockSamples=()=>page.evaluate(()=>{
      const options={hour:'numeric',minute:'2-digit',hour12:false};
      // January 2 in New York at midnight, noon and 1 PM.
      return [5,17,18].map(hour=>window.codexTime.format(Date.UTC(2026,0,2,hour,5),options,'en-US').replace(/\s/g,' '));
    });
    await cycle.selectOption('h23');
    assert.deepEqual(await clockSamples(),['00:05','12:05','13:05']);
    assert.equal(await page.evaluate(()=>codexTime.format(Date.UTC(2026,0,2,5,5),{timeStyle:'medium'},'en-US')),'00:05:00');
    await cycle.selectOption('h12');
    assert.deepEqual(await clockSamples(),['12:05 AM','12:05 PM','1:05 PM']);
    assert(await cycle.evaluate(el=>el.getBoundingClientRect().right<=innerWidth&&el.getBoundingClientRect().left>=0));
    await zoneInput.fill('auto');await zoneInput.press('Enter');
    assert.equal(await $('#codexTimezone').inputValue(),'auto');
    assert.equal(await cycle.inputValue(),'h12');
    assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('codex-timezone-preference-v1'),
      localStorage.getItem('codex-clock-format-v1')]),['auto','h12']);
    await cycle.selectOption('auto');
    assert.equal(await page.evaluate(()=>localStorage.getItem('codex-clock-format-v1')),'auto');
    console.log('Clock format passed at midnight, noon and afternoon, '+width);
    assert.equal(await $('[data-open-calculator]').count(),Object.keys(registry).length);
    assert.equal(await $('script[src*="guncoData.js"],script[src*="generated-riven.js"],script[src*="generated-notes.js"]').count(),0);
    const palettes=[...new Set([...fs.readFileSync(path.join(root,'css/themes.css'),'utf8').matchAll(/data-pal="([^"]+)"/g)].map(m=>m[1]))];
    const colors=await page.evaluate(palettes=>{
      const html=document.documentElement,original=[html.dataset.theme,html.dataset.pal];
      const icon=document.querySelector('[data-open-calculator="arbitrations"] .choice-icon');
      const set=(theme,pal)=>{
        if(theme)html.dataset.theme=theme;else delete html.dataset.theme;
        if(pal)html.dataset.pal=pal;else delete html.dataset.pal;
      };
      const colors=new Set();
      try{
        for(const theme of ['light','dark',...palettes]){
          set(theme==='light'?'light':'dark',palettes.includes(theme)?theme:null);
          const accent=getComputedStyle(icon).color;
          colors.add(accent);
          for(const [selector,prop] of [['stop','stopColor'],['circle','fill'],['path','stroke']]){
            for(const part of icon.querySelectorAll(selector))if(getComputedStyle(part)[prop]!==accent)throw Error('Vitus '+selector+' color mismatch in '+theme);
          }
        }
      }finally{set(...original)}
      return colors.size;
    },palettes);
    assert(colors>=3,'Vitus should follow the active palette');
    console.log('Vitus icon checked in',palettes.length+2,'themes');
    stage = 'feedback retry';
    let verificationRequests=0;
    await ctx.route('https://challenges.cloudflare.com/**',route=>{
      if(++verificationRequests<=2)return route.abort();
      return route.fulfill({contentType:'application/javascript',body:"window.turnstile={render(node,opts){window.failWidget=opts['error-callback'];window.verifyWidget=opts.callback;node.dataset.mounted='yes';return 1},remove(){delete document.querySelector('#feedbackTurnstile').dataset.mounted},reset(){}}"});
    });
    await $('#feedbackOpen').click();
    assert(await $('#feedbackIdentity').isHidden()&&await $('#feedbackAnonymous').isHidden());
    await wait(()=>document.querySelector('#feedbackDialog').textContent.includes('Could not load spam verification.'));
    await $('#feedbackClose').click();
    await $('#feedbackOpen').click();
    await $('#feedbackRetry').click();
    await wait(()=>document.querySelector('#feedbackTurnstile').dataset.mounted==='yes');
    assert.equal(verificationRequests,3);
    await page.evaluate(()=>window.failWidget());
    await $('#feedbackRetry').click();
    await wait(()=>document.querySelector('#feedbackTurnstile').dataset.mounted==='yes');
    assert.equal(verificationRequests,3);
    // Block all outbound traffic. Exercise the confirmation path with a
    // disposable token and a delayed local reply while editing a second draft.
    const endpoint='https://codex-tools-feedback.unified-codex.workers.dev/';
    let releaseFeedback,submitted;
    const gate=new Promise(resolve=>releaseFeedback=resolve);
    await ctx.route(endpoint,async route=>{
      submitted=route.request().postDataJSON();
      await gate;
      await route.fulfill({json:{success:true},headers:{'Access-Control-Allow-Origin':'*'}});
    });
    await $('#feedbackMessage').fill('First test draft');
    await $('#feedbackSend').click();
    assert.equal(submitted,undefined);
    await page.evaluate(()=>window.verifyWidget('fixture'));
    await Promise.all([page.waitForRequest(endpoint),$('#feedbackSend').click()]);
    await $('#feedbackMessage').fill('Second test draft');
    releaseFeedback();
    await $('#feedbackStatus.feedback-success').waitFor();
    assert.equal(submitted.message,'First test draft');
    assert.equal(await $('#feedbackMessage').inputValue(),'Second test draft');
    assert(await $('#feedbackSend').isDisabled());
    await $('#feedbackClose').click();
    stage = 'offline catalogs';
    // Third-party requests are blocked for this entire context.
    await wait(()=>document.getElementById('vcn').textContent==='123,456');
    // A new visitor who only opens the hub should have both complete catalogs.
    await waitForCatalogs(page);
    assert.equal(await $('script[src*="tools/drops.js"],script[src*="tools/loadout.js"]').count(),0);
    await ctx.setOffline(true);
    await page.reload();await welcome();
    await wait(()=>document.getElementById('vcn').textContent==='≈123,456');
    assert.equal(await $('html').getAttribute('data-pal'),'gold');
    await $('[data-open-calculator="drops"]').click();
    await $('#ddSearch').fill('Calda Toroid');
    await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
    await $('#dropsApp [data-calc-back]').click();
    await $('[data-open-calculator="loadout"]').click();
    // Reload may request a stale-while-offline response. Check the actual usable catalog.
    const gear=JSON.parse(fs.readFileSync(path.join(dir,'data/loadouts.json'),'utf8'));
    const additions={warframe:['Brysko'],primary:['Vondar'],melee:['Rain & Shine','Dabormu']};
    const sizes=Object.entries(gear.categories).map(([k,list])=>
      [k,new Set([...list.map(i=>i.name),...(additions[k]||[])]).size]);
    await page.waitForFunction(categories=>Object.entries(categories).every(([id,size])=>{
      const count=document.querySelector('[data-lr-slot="'+id+'"] [data-lr-count]');
      return count?.textContent.endsWith('· '+size)&&!document.querySelector('#lrRefresh').disabled;
    }),Object.fromEntries(sizes));
    await $('#lrRollAll').click();
    await $('#loadoutApp [data-calc-back]').click();
    await $('#calculatorHome').waitFor({state:'visible'});
    await ctx.setOffline(false);
    await page.reload();await welcome();
    dropRequests=0;
    console.log(width,'hub-only offline catalogs passed');
    }
    const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert(await overflow()<=2,'Homepage overflow at '+width);
    if (!values.tool) {
    stage = 'hub icons and languages';
    await checkToolIcons(page);
    const account=$('#calculatorHome .tm + #accountLink');
    assert(await account.isVisible());
    assert.equal(await account.innerText(),'Account & Friends');
    assert.equal(await account.getAttribute('href'),'?account=1');
    assert.equal(await $('#calculatorHome .codex-policies,#calculatorHome .ai-disclaimer-footer,#calculatorHome #disclaimersOpen').count(),0);
    assert(await account.evaluate(a=>{
      const r=a.getBoundingClientRect(),icon=a.querySelector('svg').getBoundingClientRect();
      return r.width>=44 && r.height>=44 && icon.width>=16 && r.right<=innerWidth &&
        r.left>=a.previousElementSibling.getBoundingClientRect().right;
    }),'Account fits beside Themes at '+width);
    assert.equal(accountRequests,0,'Guest browsing sends no account requests');
    await $('#versionBtn').click();await $('#versionPopup').waitFor({state:'visible'});
    await wait(()=>document.querySelector('#vcn').textContent==='123,456');
    await $('#vc + #ac').waitFor({state:'visible'});
    assert.equal(await $('#ac').getAttribute('title'),'Total Accounts Created');
    assert.equal(await $('#ac b').innerText(),'42');
    assert.equal(accountRequests,1);
    await checkDisclaimers(page,'#versionPopup');
    const publicVersion=await page.evaluate(()=>self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION);
    assert.equal(await $('#patchCurrentVersion').innerText(),'v'+publicVersion);
    const newestNote=await page.evaluate(()=>JSON.parse(document.querySelector('#patchNotesData').textContent)[0].version);
    assert((await $('#patchNotesList').innerText()).includes('Version '+newestNote));
    for (const tier of ['Major','Minor','Micro']) {
      assert((await $('#versionPopup .patch-level').allTextContents()).includes(tier),tier+' patch-note label');
    }
    // Keep three-part releases grouped with their patches. A visually hidden
    // label or a two-pixel decorative line is not a readable badge.
    await $('#patchSearch').fill('10.0.0');
    const launch=$('#patchSearchResults .patch-note.launch.major');
    assert.equal(await launch.count(),1);
    assert.equal(await launch.locator('.patch-level').textContent(),'Major');
    assert.equal(await launch.locator('.launch-url').getAttribute('href'),'https://unified-tools.com/');
    assert(await launch.evaluate(card=>{
      const box=card.getBoundingClientRect();
      const badge=card.querySelector('.patch-level').getBoundingClientRect();
      const star=card.querySelector('.launch-star').getBoundingClientRect();
      return badge.height>=16&&badge.left>=box.left&&badge.right<=box.right&&
        (badge.right<=star.left||badge.top>=star.bottom)&&card.scrollWidth<=card.clientWidth+1;
    }),'Readable major badge and launch card at '+width);
    await $('#patchSearch').fill('9.6.0');
    assert.equal(await $('#patchSearchResults .patch-note.minor .patch-level').first().textContent(),'Minor');
    await $('#patchSearch').fill('10.0.1');
    assert.equal(await $('#patchSearchResults .patch-note.micro .patch-level').first().textContent(),'Micro');
    assert.equal(await $('#patchSearchResults .patch-context').count(),0);
    await $('#patchSearch').fill('6.');
    const versions=await $('#patchSearchResults h3').allTextContents();
    const position=v=>versions.findIndex(s=>s.startsWith('Version '+v));
    assert(position('6.6')>=0&&position('6.6')<position('6.23.2'),'Search must respect releaseOrder');
    const results=$('#patchSearchResults');
    assert(await results.evaluate(el=>{el.scrollTop=200;return el.scrollTop>0}),'Long search results scroll');
    await $('#patchSearch').fill('10.');
    assert(await results.evaluate(el=>el.scrollHeight>el.clientHeight&&el.scrollTop===0),'New searches start at the first patch note');
    assert(await results.locator('.patch-context').first().evaluate(el=>
      getComputedStyle(el).color===getComputedStyle(el.previousElementSibling).color),'Parent release stays legible on the dark patch card');
    await $('#patchSearch').fill('');
    await $('#versionClose').click();
    assert(await account.isVisible());
    await page.evaluate(async()=>{
      for(const card of document.querySelectorAll('[data-open-calculator]')){
        const badge=card.querySelector('.choice-icon'),art=badge.firstElementChild;
        if(badge.offsetWidth!==42||badge.offsetHeight!==42)throw Error('Tool badge changed size');
        if(art.tagName==='svg'){
          const rect=art.getBBox(),view=art.viewBox.baseVal;
          const scale=Math.min(art.clientWidth/view.width,art.clientHeight/view.height);
          const longest=Math.max(rect.width,rect.height)*scale;
          if(longest<26||longest>38)throw Error('Icon size '+card.dataset.openCalculator+' '+longest);
        }
      }
      for(const id of ['riven','duplicate','relic','coin','nightwave']){
        const icon=document.querySelector('[data-open-calculator="'+id+'"] .choice-icon-mask');
        if(!icon?.offsetWidth||!icon.offsetHeight)throw Error('Missing card mask for '+id);
        const mask=getComputedStyle(icon).maskImage;
        const img=new Image();
        img.src=new URL('assets/icons/'+id+'.webp',document.baseURI).href;
        if(mask!=='url("'+img.src+'")')throw Error('Wrong card mask for '+id);
        await img.decode();
        if(img.naturalWidth!==112||img.naturalHeight!==112)throw Error(img.src);
        const canvas=document.createElement('canvas');
        // Measure visible pixels, accounting for the different padding in each source.
        const size=parseFloat(getComputedStyle(icon).maskSize);
        canvas.width=canvas.height=size;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0,size,size);
        const pixels=ctx.getImageData(0,0,size,size).data;
        const coords=[];
        for(let i=0;i<size*size;i++)if(pixels[4*i+3]>64)coords.push(Math.floor(i/size));
        const height=Math.max(...coords)-Math.min(...coords)+1;
        if(height<29||height>37)throw Error('Mask height '+id+' '+height);
        if(!pixels.some((v,i)=>i%4===3&&v>0)||!pixels.some((v,i)=>i%4===3&&v===0))throw Error('Blank or solid mask for '+id);
      }
    });
    for(const lang of ['es','fr','de','it','pl','zh','zh-Hant','ru','ja','ar','pt','ko','tr','uk','th','en','auto']){
      await $('#rivenLanguage').selectOption(lang);
      await page.waitForFunction(l=>document.documentElement.lang===l,lang==='auto'?'en':lang);
      const issues=await page.evaluate(registry=>{
        const {lang,dir}=document.documentElement;
        const failed=[];
        if(dir!==(lang==='ar'?'rtl':'ltr'))failed.push('direction');
        const picker=document.getElementById('rivenLanguage');
        const names=new Intl.DisplayNames(lang,{type:'language'});
        for(const option of picker.options){
          const name=option.value==='auto'?window.rivenLongTranslate('Auto (Browser)'):names.of(option.value==='zh'?'zh-Hans':option.value);
          const expected=name[0].toLocaleUpperCase(lang)+name.slice(1);
          if(option.textContent!==expected)failed.push('language name '+option.value);
        }
        for(const [id,key] of [['shareWelcomeTitle','Welcome, Tenno!'],['offlineInstallTitle','Install Unified Tools'],
          ['shareFeedbackLink','Submit Feedback'],['shareCopyLink','Copy website link']]){
          const value=document.getElementById(id)?.textContent.trim();
          if(!value||value!==window.rivenLongTranslate(key)||(lang!=='en'&&value===key))failed.push(id);
        }
        const cell=document.querySelector('#xp table td');
        if(cell?.textContent!==window.rivenLongTranslate('2 pos, 0 neg'))failed.push('Riven layout table');
        for(const [id,t] of Object.entries(registry)){
          const card=document.querySelector('[data-open-calculator="'+id+'"]');
          const title=card.querySelector('.choice-title').textContent.trim();
          const about=card.querySelector('.choice-description').textContent.trim();
          if(!title||!about||title!==window.rivenLongTranslate(t.title))failed.push(id+' title');
          if(lang!=='en'&&about===t.description)failed.push(id+' description');
        }
        const label=document.querySelector('#versionBtn').getAttribute('aria-label');
        if(!label.includes(self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION)||
          lang!=='en'&&label.includes('open patch notes'))failed.push('version');
        // Check the displayed translation, excluding the optional English details.
        const latest=JSON.parse(document.getElementById('patchNotesData').textContent)[0];
        const expected=lang==='en'?latest.content:latest.translations?.[lang];
        const card=[...document.querySelectorAll('#patchNotesList .patch-note')].find(note=>
          note.querySelector('h3').firstChild.textContent.trim().endsWith(' '+latest.version));
        if(!expected||card?.querySelector(':scope > p')?.textContent!==expected)failed.push('latest patch note');
        return failed;
      },registry);
      assert.deepEqual(issues,[],lang+' home translations');
      assert.equal(await $('#rivenLanguage').inputValue(),lang);
    }
    }
    const enter=async id=>{
      await $('[data-open-calculator="'+id+'"]').click();
      await $('#'+id+'App:not([aria-busy])').waitFor({state:'visible'});
      assert.equal(await $('#'+id+'App > button').filter({hasText:'↻ ' + registry[id].title}).count(),0,'Failed to load '+id);
      assert.equal(await $('#'+id+'App progress').count(),0,id);
      assert(await overflow()<=3,id+' horizontal overflow at '+width);
    };
    for(const id of targets){
      stage = id;
      await checkDisplay(page,viewport);
      if(id==='drops')assert.equal(dropRequests,0,'Catalog fetched before opening Drops');
      if(id==='fissures')assert.equal(feeds.fissures(),0);
      if(id==='bounties')assert.equal(feeds.bounties(),0);
      if(id==='circuit')await page.evaluate(()=>{
        localStorage.setItem('codex-circuit-wishlist-v1',JSON.stringify({steel:['Braton'],normal:['Trinity']}));
        localStorage.setItem('codex-circuit-mode-v1','normal');
      });
      // Keep the live clock from rolling the fixture into its next mission
      // halfway through assertions. Sitewide tests exercise the hour boundary.
      if(id==='arbitrations')arbitrationTime=await page.evaluate(()=>{
        const timestamp=Date.now();
        window.restoreArbitrationTime=Date.now;
        Date.now=()=>timestamp;
        localStorage.setItem('codex-arbitrations-v1',JSON.stringify({tones:{},hidden:3,plan:false}));
        localStorage.setItem('codex-arbitrations-v1-configs','{"entries":[null]}');
        return timestamp;
      });
      if(id==='portau'&&!process.env.PORTAU_TEST_ORIGIN){
        // A service-worker-controlled page can bypass Playwright's external route interception.
        await page.locator('meta[name="portau-endpoint"]').evaluate(meta=>{meta.content=location.origin});
      }
      await enter(id);
      const {default:exercise}=await import('./browser/'+id+'.mjs');
      await exercise({$,page,wait,welcome,overflow,width,ctx,checkOffsets,dropRequests:()=>dropRequests,
        requests:feeds.arbitrations,advanceExpiry:feeds.advanceExpiry});
      if(id==='arbitrations')await page.evaluate(()=>{
        Date.now=window.restoreArbitrationTime;delete window.restoreArbitrationTime;
      });
      await $('#'+id+'App [data-calc-back]').click();await $('#calculatorHome').waitFor({state:'visible'});
    }
    if (!values.tool) {
    stage = 'routing and offline reload';
    await page.goto(url+'?tool=invalid&keep=1#test');
    await wait(()=>window.codexLaunchReady);
    await welcome();
    assert.equal(new URL(page.url()).search,'?keep=1');
    assert.equal(new URL(page.url()).hash,'#test');
    await enter('relic');
    await page.goBack();
    await $('#calculatorHome').waitFor({state:'visible'});
    await page.goForward();
    await $('#relicApp').waitFor({state:'visible'});
    await $('#relicApp [data-calc-back]').click();
    await $('#calculatorHome').waitFor({state:'visible'});
    assert.equal(new URL(page.url()).search,'?keep=1');
    await page.goto(url+'?tool=loadout');
    await $('#loadoutApp:not([aria-busy]) #lrSlotGrid > *').first().waitFor({state:'visible'});
    await $('#loadoutApp [data-calc-back]').click();
    await $('[data-default-tool="relic"]').check();
    await wait(()=>!!navigator.serviceWorker.controller);
    await ctx.setOffline(true);await page.reload();await welcome();
    await $('#relicApp:not([aria-busy])').waitFor({state:'visible'});
    await $('#relicRuns').fill('2');await wait(()=>document.querySelector('#relicTotal').textContent.includes('56.95'));
    await $('#relicApp [data-calc-back]').click();
    await enter('ehp');
    await $('#ehpPreset').selectOption('Nidus Prime');
    assert.equal(await $('#ehpTotal').textContent(),'2,543.75','Offline EHP presets and player armor');
    await $('#ehpApp [data-calc-back]').click();
    await enter('drops');
    await $('#ddSearch').fill('Calda Toroid');
    await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
    await $('#dropsApp [data-calc-back]').click();
    await enter('bounties');
    assert.equal(await $('#btBoards section').first().getAttribute('data-board'),'n');
    assert.equal(await $('#btBoards section[data-board="e"]').count(),0);
    await $('#btHiddenTitle').click();
    await $('#btRestore [data-board="e"]').click();
    await $('#btOnly').check();
    assert.equal(await $('#btBoards article').count(),2);
    assert.equal(await $('#btBoards section[data-board="n"]').count(),0);
    assert.equal(await $('#btSaved > div').count(),2);
    assert.equal(await $('#btBoards .bt-match').count(),2);
    await $('#bountiesApp [data-calc-back]').click();
    // Restore the same fixture occurrence after reload, even if the real hour
    // changed while the other tools ran. Boundary behavior is checked sitewide.
    await page.evaluate(timestamp=>{
      window.restoreArbitrationTime=Date.now;Date.now=()=>timestamp;
    },arbitrationTime);
    try{
      await enter('arbitrations');
      await wait(()=>document.querySelector('#arbNow').textContent.includes('Callisto'));
      assert.equal(await $('#arbNow .ar-rank').evaluate(el=>getComputedStyle(el).color),'rgb(232, 55, 130)');
      assert.equal(await $('#arbConfig').inputValue(),'c:Pair');
      assert.equal(await $('#arbMatrix input:checked').count(),2);
      assert((await $('#arbNext').innerText()).includes('Terrorem'));
      assert.equal(await $('#arbNext article').filter({hasText:'Terrorem'}).locator('select').inputValue(),'orokin');
      assert.equal(await $('#arbNext article').filter({hasText:'Tyana Pass'}).locator('select').inputValue(),'');
      await $('#arbitrationsApp [data-calc-back]').click();
    }finally{
      await page.evaluate(()=>{Date.now=window.restoreArbitrationTime;delete window.restoreArbitrationTime});
    }
    await enter('dashboard');
    await $('#dashGrid [data-panel=fissures] .dash-row').first().waitFor();
    await wait(()=>document.querySelector('#dashStatus').classList.contains('stale'));
    assert.equal(await $('#dashGrid .dash-card').count(),20);
    if(width===393){
      stage='offline locale packs';
      await $('#rivenLanguage').selectOption('auto',{force:true});
      await checkOfflineLanguages(page);
    }
    }
    if(!values.tool&&width>=1440){
      stage='cross-tab preferences and shared links';
      await preferences(browser,url,viewport);
      stage='tracker recovery';
      await recovery(browser,url,viewport);
    }
    assert.equal(errors.length, 0, errors.slice(0, 3).join(' | '));
    console.log(mode + ' ' + width + 'x' + height + ' · ' + (values.tool || targets.length + ' tools') + ' passed');
    }catch(error){
      const trace = 'test-results/trace-' + mode + '-' + (values.tool || 'full') + '-' + width + '.zip';
      fs.mkdirSync('test-results',{recursive:true});
      let traceStatus = trace;
      try { await ctx.tracing.stop({path: trace}); }
      catch { traceStatus = 'unavailable'; }
      const detail = String(error.message || error).replace(/\s+/g, ' ').slice(0, 360);
      const location = error.stack?.split('\n').find(line => /browser(?:[\\/][\w-]+)?\.mjs:\d/.test(line));
      console.error(mode + ' ' + width + 'px · ' + stage + ' · ' + detail);
      if (location) console.error(location.trim());
      console.error('Trace: ' + traceStatus);
      process.exitCode = 1;
    }finally{await ctx.close()}

  }
}
async function checkLayouts(){
  if(plan.layout)await widescreen(browser,url,values.tool?[values.tool]:['home',...toolIds]);
}
try {
  browser = await browserType.launch(edge?{channel:'msedge'}:{});
  await runBrowserChecks(values.shard,{sitewide:checkSitewide,functional:checkTools,layout:checkLayouts},
    values.parallel&&plan.functional);
} finally {
  await browser?.close();
  server.close();
}
if (values.metrics) {
  const functional=plan.functional.map(view=>({...view,dpr:1}));
  const layout=plan.layout?layoutDisplays:[];
  console.log(JSON.stringify({mode, target: values.tool || 'all', toolCount: targets.length,
    viewports:[...new Set([...functional,...layout].map(view=>view.width))],functional,layout,
    elapsedMs: Math.round(performance.now() - started), passed: !process.exitCode}));
}
