import riven from './browser/riven.mjs';
import arbitrations from './browser/arbitrations.mjs';
import bounties from './browser/bounties.mjs';
import fissures from './browser/fissures.mjs';
// Run against a disposable HTTP origin with the same subpath as GitHub Pages.
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const {values} = parseArgs({options: {dist: {type: 'boolean'}, tool: {type: 'string'}, metrics: {type: 'boolean'}}});
const dir = values.dist ? path.join(root, 'dist') : root;
const registry=JSON.parse(fs.readFileSync(path.join(root,'tools.json'),'utf8'));
const toolIds = Object.keys(registry);
if (values.tool && !Object.hasOwn(registry, values.tool)) {
  console.error('Unknown tool: ' + values.tool + '. Choose ' + toolIds.join(', '));
  process.exit(1);
}
const {chromium} = await import('playwright');
const started = performance.now();
const targets = values.tool ? [values.tool] : toolIds;
const mode = values.dist ? 'dist' : 'source';
const prefix='/Codex-Calculators/';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const p=path.resolve(dir,url.pathname.slice(prefix.length)||'index.html');
  if(!url.pathname.startsWith(prefix)||!p.startsWith(path.resolve(dir)+path.sep)||!fs.statSync(p,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);res.end();return;
  }
  res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');
  res.end(fs.readFileSync(p));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+prefix;
let browser;
try {
  browser = await chromium.launch();
  for(const width of [1440,393]){
    let stage = 'setup';
    const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:width===1440?'dark':'light',locale:'en-US',reducedMotion:'reduce'});
    await ctx.tracing.start({screenshots:true,snapshots:true});
    try{
    const page=await ctx.newPage(),errors=[];
    let dropRequests=0;
    page.on('request',r=>{if(r.url().endsWith('/data/drops.json'))dropRequests++});
    page.on('console',m=>{if(m.type()==='error'&&/violates.*Content Security Policy/i.test(m.text()))errors.push(m.text())});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
    await ctx.route('https://**',route=>route.abort());
    let arbRequests=0;
    await ctx.route('https://browse.wf/arbys.txt',route=>{
      arbRequests++;
      if(arbRequests>1)return route.abort();
      const first=Math.floor(Date.now()/3600000)*3600;
      const body=Array.from({length:91*24+1},(_,i)=>(first+i*3600)+','+['SolNode25','SolNode711','SolNode87','SolNode450','SettlementNode11'][i%5]).join('\n');
      return route.fulfill({body,headers:{'access-control-allow-origin':'*'}});
    });
    let bountyRequests=0;
    let bountyExpiry=Date.now()+5400000;
    const board=(tag,jobs=[],nodes=[])=>({id:bountyExpiry+tag+'Syndicate',expiry:new Date(bountyExpiry).toISOString(),jobs,nodes});
    const bountyRoute=(route,json)=>{
      if(++bountyRequests>4&&bountyRequests<=8)return route.abort();
      return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
    };
    await ctx.route('https://api.warframestat.us/pc/syndicateMissions',route=>bountyRoute(route,[
      board('Cetus',[{id:'CaptureBountyCapTwo'+bountyExpiry,type:'Spy Catcher',enemyLevels:[5,15],standingStages:[500,500,500],uniqueName:'/TierATableARewards'},
        {id:'RescueBountyResc'+bountyExpiry,type:'Search and Rescue',enemyLevels:[100,100]},
        {id:'AttritionBountyExt'+bountyExpiry,type:'For the Unum (Narmer)',enemyLevels:[50,70]}]),
      board('Solaris',[{id:'NarmerVenusCullJobExterminate'+bountyExpiry,type:'Crush the Cult (Narmer)',enemyLevels:[50,70]}]),
      board('Entrati',[{type:'Isolation Vault Chamber B',enemyLevels:[30,40],uniqueName:'/VaultBountyTierATableBRewards'}]),
      ...['SteelMeridian','Arbiters','CephalonSuda','Perrin','RedVeil','NewLoka'].map(k=>board(k,[],['Everest (Earth)']))
    ]));
    await ctx.route('https://api.warframestat.us/pc/cetusCycle',route=>bountyRoute(route,{isDay:false,expiry:new Date(bountyExpiry).toISOString()}));
    await ctx.route('https://oracle.browse.wf/location-bounties',route=>bountyRoute(route,{expiry:bountyExpiry,CetusSyndicate:{
      TentA:['/ReclamationBountyCap'],TentB:['/ReclamationBountyCache'],TentC:['/ReclamationBountyCap']
    },SolarisSyndicate:{
      BountyWarehouse:['/VenusTheftJobResource','/VenusIntelJobSpy'],BountyRepairBay:['/VenusTheftJobResource'],
      BountyDigSite:['/VenusIntelJobResource'],BountyPufferFarm:['/VenusHelpingJobSpy'],
      BountyCoolantCoil:['/VenusIntelJobRecovery'],BountySunDial:['/VenusWetworkJobSpy'],BountyNefsHead:['/VenusArtifactJobAmbush']
    },EntratiSyndicate:{
      ChamberA:['/DeimosAreaDefenseBounty','/DeimosAssassinateBounty'],ChamberB:['/DeimosAreaDefenseBounty'],
      ChamberC:['/DeimosExcavateBounty'],TentA:['/DeimosPurifyBounty'],TentB:['/DeimosKeyPiecesBounty']
    }}));
    await ctx.route('https://oracle.browse.wf/bounty-cycle',route=>bountyRoute(route,{expiry:bountyExpiry,bounties:{
      ZarimanSyndicate:[{node:'SolNode231',challenge:'/ZarimanExterminateFastCompleteChallenge'}],
      EntratiLabSyndicate:[{node:'SolNode716',challenge:'/EntratiLabLootCratesChallenge'}],
      HexSyndicate:[{node:'SolNode854',challenge:'/VaniaDestroyPropsEasy',ally:'/ArthurAllyAgent'}]
    }}));
    let fissureRequests=0;
    await ctx.route('https://api.warframestat.us/pc/fissures',route=>{
      fissureRequests++;
      if(fissureRequests===3)return route.abort();
      const sample=Array.from({length:6},(_,i)=>({
        id:String(i),node:'Test '+i+' (Earth)',missionType:'Capture',enemy:'Grineer',
        isHard:i%2===1,isStorm:i===2||i===3,tier:'Lith',tierNum:1,
        activation:new Date(Date.now()+(i===5?60000:-60000)).toISOString(),
        expiry:new Date(Date.now()+(i===4?-1000:1800000)).toISOString()
      }));
      sample[3]={...sample[2],id:'3',isHard:true};
      return route.fulfill({json:sample.filter(m=>m.id!=='3'||fissureRequests===1),headers:{'access-control-allow-origin':'*'}});
    });
    stage = 'homepage';
    await page.goto(url);
    const $=s=>page.locator(s);
    const wait=fn=>page.waitForFunction(fn);
    async function welcome(){if(await $('#shareWelcomeClose').isVisible())await $('#shareWelcomeClose').click()}
    await welcome();
    const checkOffsets = async selector => {
      const labels = await $(selector+' [role=option]').allTextContents();
      const offsets = labels.slice(1).map(text=>text.match(/^\(UTC[+-]\d\d:\d\d\)/)?.[0]);
      assert(offsets.length>30&&offsets.every(Boolean));
      assert.equal(new Set(offsets).size,offsets.length);
      assert(labels.some(text=>text.startsWith('(UTC-10:00) Honolulu')));
    };
    if (!values.tool) {
    assert.equal(await $('html').getAttribute('data-pal'),width===1440?'wally':'lotus');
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
      if(id==='')assert.equal(selected[2],'#12111c');
      await page.emulateMedia({colorScheme:scheme==='dark'?'light':'dark'});
      assert.deepEqual(await paletteState(),selected,'System override for '+(id||'Tenno Void'));
      if(id===''||id==='lotus'){
        await page.reload();await welcome();
        assert.deepEqual(await paletteState(),selected,'Theme lost on reload for '+(id||'Tenno Void'));
      }
    }
    await page.emulateMedia({colorScheme:width===1440?'dark':'light'});
    await $('#tb').click();await $('#tl [data-k="gold"]').click();
    const zoneInput=$('#codexTimezoneSearch');
    await zoneInput.click();
    assert.equal(await zoneInput.inputValue(),'');
    await checkOffsets('#codexTimezoneResults');
    await zoneInput.fill('UTC-10:00');
    assert.equal(await $('#codexTimezoneResults [role=option]').count(),1);
    await zoneInput.fill('Tahiti');
    assert.equal(await $('#codexTimezoneResults [data-zone="Pacific/Tahiti"]').count(),1);
    await zoneInput.fill('Buenos Aires');
    assert.equal(await $('#codexTimezoneResults [role=option]').count(),1);
    assert((await $('#codexTimezoneResults').innerText()).includes('Buenos Aires, Argentina'));
    await zoneInput.fill('new york');await zoneInput.press('Enter');
    assert.equal(await $('#codexTimezone').inputValue(),'America/New_York');
    await zoneInput.fill('auto');await zoneInput.press('Enter');
    assert.equal(await $('#codexTimezone').inputValue(),'auto');
    assert.equal(await $('[data-open-calculator]').count(),Object.keys(registry).length);
    assert.equal(await $('script[src*="guncoData.js"]').count(),0);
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
    stage = 'offline catalogs';
    // A new visitor who only opens the hub should have both complete catalogs.
    await page.waitForFunction(async()=>{
      const cache=await caches.open('codex-calcs-catalogs-v3');
      return (await Promise.all(['drops','loadouts'].map(name=>cache.match(new URL('./data/'+name+'.json',location.href))))).every(Boolean);
    },null,{timeout:25000});
    assert.equal(await $('script[src*="tools/drops.js"],script[src*="tools/loadout.js"]').count(),0);
    await ctx.setOffline(true);
    await page.reload();await welcome();
    assert.equal(await $('html').getAttribute('data-pal'),'gold');
    await $('[data-open-calculator="drops"]').click();
    await $('#ddSearch').fill('Calda Toroid');
    await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
    await $('#dropsApp [data-calc-back]').click();
    await $('[data-open-calculator="loadout"]').click();
    await wait(()=>JSON.parse(localStorage.getItem('codex-loadout-catalog-v2'))?.categories?.primary?.length>=75);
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
    await $('#versionBtn').click();
    const publicVersion=await page.evaluate(()=>self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION);
    assert.equal(await $('#patchCurrentVersion').innerText(),'v'+publicVersion);
    const newestNote=await page.evaluate(()=>JSON.parse(document.querySelector('#patchNotesData').textContent)[0].version);
    assert((await $('#patchNotesList').innerText()).includes('Version '+newestNote));
    for (const tier of ['Major','Minor','Micro']) {
      assert((await $('#versionPopup .patch-level').allTextContents()).includes(tier),tier+' patch-note label');
    }
    await $('#versionClose').click();
    await page.evaluate(async()=>{
      for(const icon of document.querySelectorAll('.choice-icon-mask')){
        const mask=getComputedStyle(icon).maskImage;
        if(!mask.startsWith('url(')||!icon.offsetWidth)throw Error('Missing card mask');
        const img=new Image();img.src=mask.slice(5,-2);await img.decode();
        if(!img.naturalWidth)throw Error(img.src);
      }
    });
    for(const lang of ['es','fr','de','it','pl','zh','ru','ja','ar','pt','en','auto']){
      await $('#rivenLanguage').selectOption(lang);
      await page.waitForFunction(l=>document.documentElement.lang.split('-')[0]===l,lang==='auto'?'en':lang);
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
      if(id==='drops')assert.equal(dropRequests,0,'Catalog fetched before opening Drops');
      if(id==='fissures')assert.equal(fissureRequests,0);
      if(id==='bounties')assert.equal(bountyRequests,0);
      if(id==='circuit')await page.evaluate(()=>{
        localStorage.setItem('codex-circuit-wishlist-v1',JSON.stringify({steel:['Braton'],normal:['Trinity']}));
        localStorage.setItem('codex-circuit-mode-v1','normal');
      });
      if(id==='arbitrations')await page.evaluate(()=>{
        localStorage.setItem('codex-arbitrations-v1',JSON.stringify({tones:{},hidden:3,plan:false}));
        localStorage.setItem('codex-arbitrations-v1-configs','{"entries":[null]}');
      });
      await enter(id);
      switch(id){
        case 'riven': await riven({$,page,wait});break;
        case 'weekly': await $('#weeklyList .weekly-check').first().waitFor({state:'attached'});break;
        case 'duplicate':
          await $('#duplicateCritMultiplier').fill('3');
          await $('#duplicateCritMultiplier').fill('2');
          await wait(()=>document.querySelector('#duplicateExpectedDamage').textContent.includes('4.00'));break;
        case 'relic':
          for(const bad of ['0','1.5','1000','']){
            await $('#relicRuns').fill(bad);
            assert.equal(await $('#relicRuns').getAttribute('aria-invalid'),'true');
            assert.equal(await $('#relicTotal').textContent(),'—');
          }
          await $('#relicRuns').fill('2');await wait(()=>document.querySelector('#relicTotal').textContent.includes('56.95'));break;
        case 'circuit':{
          await $('#circuitWeekCards .circuit-star[aria-pressed=false]').first().click();
          const lists=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-circuit-wishlist-v1')));
          assert(lists.normal.includes('Trinity')&&lists.normal.length===2);
          assert.deepEqual(lists.steel,['Braton']);break;
        }
        case 'coin':
          await $('#coinFlipTen').click();await $('#coinSummary').waitFor({state:'visible'});
          await page.evaluate(()=>Promise.all([...document.querySelectorAll('#coinDisc img')].map(i=>i.decode())));break;
        case 'gunco':await wait(()=>document.querySelector('#guncoResultsBody').children.length>0);break;
        case 'loadout':{
          await $('#lrRollAll').click();
          const lock=$('[data-lr-lock="warframe"]'),slot=$('[data-lr-slot="warframe"] [data-lr-result]');
          await lock.check();
          const selected=await slot.innerText();
          await $('#lrExcludeSearch').fill(selected);
          await page.evaluate(name=>[...document.querySelectorAll('#lrExcludeList label')].find(el=>el.textContent===name).querySelector('input').click(),selected);
          assert(!(await lock.isChecked())&&await lock.isDisabled());
          assert.notEqual(await slot.innerText(),selected);
          const saved=()=>page.evaluate(()=>localStorage.getItem('codex-loadout-settings-v1'));
          const prior=await saved();
          await $('#lrImport').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":2,"excluded":[],"genesis":{}}')});
          await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Invalid'));
          assert.equal(await saved(),prior);break;
        }
        case 'nightwave':await $('#nwCalculate').click();await wait(()=>document.querySelector('#nwResult').textContent.trim().length>0);break;
        case 'arbitrations': await arbitrations({$,page,wait,overflow,width,ctx,checkOffsets,requests:()=>arbRequests});break;
        case 'bounties': await bounties({$,page,wait,overflow,width,advanceExpiry:()=>{bountyExpiry+=9000000}});break;
        case 'fissures': await fissures({$,page,wait,overflow});break;
        case 'teshin':await wait(()=>document.querySelector('#teshinWeeks').children.length>0);break;
        case 'drops':await $('#ddSearch').fill('Calda Toroid');await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
          assert.equal(dropRequests,1);
          await $('#ddSearch').fill('zzzzzz-no-result');
          await wait(()=>document.querySelector('#ddMore').hidden&&document.querySelector('#ddResults .dd-empty'));
          break;
      }
      await $('#'+id+'App [data-calc-back]').click();await $('#calculatorHome').waitFor({state:'visible'});
    }
    if (!values.tool) {
    stage = 'routing and offline reload';
    await page.goto(url+'?tool=invalid&keep=1#test');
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
    await enter('arbitrations');
    await wait(()=>document.querySelector('#arbNow').textContent.includes('Callisto'));
    assert.equal(await $('#arbNow .ar-rank').evaluate(el=>getComputedStyle(el).color),'rgb(232, 55, 130)');
    assert.equal(await $('#arbConfig').inputValue(),'c:Pair');
    assert.equal(await $('#arbMatrix input:checked').count(),2);
    assert((await $('#arbNext').innerText()).includes('Terrorem'));
    assert.equal(await $('#arbNext article').filter({hasText:'Terrorem'}).locator('select').inputValue(),'orokin');
    assert.equal(await $('#arbNext article').filter({hasText:'Tyana Pass'}).locator('select').inputValue(),'');
    }
    assert.equal(errors.length, 0, errors.slice(0, 3).join(' | '));
    console.log(mode + ' ' + width + 'px · ' + (values.tool || targets.length + ' tools') + ' passed');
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
 } finally {
  await browser?.close();
  server.close();
}
if (values.metrics) {
  console.log(JSON.stringify({mode, target: values.tool || 'all', toolCount: targets.length,
    viewports: [1440, 393], elapsedMs: Math.round(performance.now() - started), passed: !process.exitCode}));
}
