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
      await enter(id);
      switch(id){
        case 'riven':
          await $('#rivenRankButtons').getByText('R0',{exact:true}).click();
          assert.match(await $('#res').innerText(),/16\.9%/);
          await $('#rivenRankButtons').getByText('R8',{exact:true}).click();
          assert.match(await $('#res').innerText(),/185\.6%/);
          await $('#s0').fill('Gas Damage');
          await $('#s0 + ul li').getByText('Gas Damage',{exact:true}).click();
          assert.equal(await $('#s0').inputValue(),'Gas Damage');
          await $('#s1').click();
          const replacementsAtBottom=await $('#s1 + ul li').evaluateAll(items=>{
            const start=items.findIndex(item=>item.classList.contains('splice-replacement'));
            return start>0&&items.slice(start).every(item=>item.classList.contains('splice-replacement'));
          });
          assert(replacementsAtBottom,'Replacement splices should be grouped at the bottom');
          await $('#s1').fill('Radiation Damage');
          const replacement=$('#s1 + ul li').getByText('Radiation Damage',{exact:true});
          assert(await replacement.evaluate(item=>item.classList.contains('splice-replacement')&&!item.classList.contains('dis')));
          await replacement.click();
          assert.equal(await $('#s0').inputValue(),'');
          assert.equal(await $('#s1').inputValue(),'Radiation Damage');
          assert.equal(await $('#rivenApp .splv').count(),1);
          const spliceColors=await $('#res .spliced').evaluate(card=>[
            getComputedStyle(card.querySelector('.name')).color,
            getComputedStyle(card.querySelector('.range')).color,
            getComputedStyle(document.querySelector('#s1')).color,
          ]);
          assert.deepEqual(spliceColors.slice(0,2),[spliceColors[2],spliceColors[2]]);
          await $('#rollCostOpen').click();
          await $('#rollClear').click();
          await $('#rollLayout').selectOption('3/1');
          const slots=$('#rollSlots .roll-slot');
          const selectStat=(index,name)=>slots.nth(index).getByText(name,{exact:true}).click();
          await selectStat(0,'Critical Chance');
          await selectStat(1,'Critical Damage');
          await selectStat(2,'Damage / Melee Damage');
          await selectStat(3,'Weapon Recoil');
          await $('#rollBudget').fill('3500');
          await $('#rollCompute').click();
          assert((await $('#rollOutput').innerText()).includes('12,484,349'));
          assert.equal(await $('#rollOutput tr').count(),3);
          await $('#rollCycles').fill('0');
          assert.equal(await $('#rollOutput').innerText(),'');
          await $('#rollLayout').selectOption('2/1');
          assert((await slots.nth(2).locator('small').innerText()).includes('Weapon Recoil'));
          await $('#rollClear').click();
          await selectStat(0,'Impact Damage');
          await $('#rollIPTitle').click();
          await $('#rollIPChecks input').first().check();
          assert.equal(await slots.nth(0).locator('input:checked').count(),0);
          await $('#rollClear').click();
          await $('#rollLayout').selectOption('2/0');
          await slots.first().getByText(/^Gas Damage/).click();
          await $('#rollCompute').click();
          assert((await $('#rollOutput').innerText()).includes('Heat Damage'));
          await $('#rollCostClose').click();break;
        case 'weekly': await $('#weeklyList .weekly-check').first().waitFor({state:'attached'});break;
        case 'duplicate':
          await $('#duplicateCritMultiplier').fill('2');await $('#duplicateCritMultiplier').press('Enter');
          await wait(()=>document.querySelector('#duplicateExpectedDamage').textContent.includes('4.00'));break;
        case 'relic':
          await $('#relicRuns').fill('2');await wait(()=>document.querySelector('#relicTotal').textContent.includes('56.95'));break;
        case 'circuit': await wait(()=>document.querySelector('#circuitWeekCards').children.length>0);break;
        case 'coin':
          await $('#coinFlipTen').click();await $('#coinSummary').waitFor({state:'visible'});
          await page.evaluate(()=>Promise.all([...document.querySelectorAll('#coinDisc img')].map(i=>i.decode())));break;
        case 'gunco':await wait(()=>document.querySelector('#guncoResultsBody').children.length>0);break;
        case 'loadout':await $('#lrRollAll').click();await wait(()=>document.querySelector('#lrSlotGrid').children.length>0);break;
        case 'nightwave':await $('#nwCalculate').click();await wait(()=>document.querySelector('#nwResult').textContent.trim().length>0);break;
        case 'arbitrations':{
          await wait(()=>document.querySelector('#arbNow').textContent.includes('Callisto')&&!document.querySelector('#arbRefresh').disabled);
          assert.equal(arbRequests,1);
          const gradeRow=$('#arbNow .ar-row');
          await $('#arbColors').click();
          assert.equal(await $('#arbSwatches input').count(),6);
          await $('#arbSwatches input[name=S]').fill('#e83782');
          await $('#arbColorMode').selectOption('row');
          await $('#arbColorSave').click();
          assert.equal(await gradeRow.getAttribute('data-tint'),'row');
          assert.equal(await gradeRow.locator('.ar-rank').evaluate(el=>getComputedStyle(el).color),'rgb(232, 55, 130)');
          await $('#arbColors').click();await $('#arbColorMode').selectOption('off');
          await $('#arbColorSave').click();
          assert.equal(await gradeRow.getAttribute('data-tint'),null);
          await $('#arbColors').click();await $('#arbColorMode').selectOption('grade');
          await $('#arbColorSave').click();
          assert.equal(await gradeRow.getAttribute('data-tint'),'grade');
          assert.equal(await $('#arbDiscord').getAttribute('href'),'https://discord.gg/arbitrations');
          assert.equal(await $('#arbPreset,#arbProfile,#arbSave,#arbRemove,#arbWatch').count(),0);
          assert.equal(await $('#arbNext article').count(),0);
          const [favoriteBox,audioBox,previewBox]=await Promise.all(['#arbFavorite','#arbAudio','#arbTest'].map(id=>$(id).boundingBox()));
          assert.equal(audioBox.y,previewBox.y);
          assert.equal(audioBox.height,previewBox.height);
          if(width>=601)assert.equal(favoriteBox.y,audioBox.y);
          else assert(favoriteBox.y<audioBox.y);
          const panel=$('#arbFilters'),grid=$('#arbMatrix input'),rows=$('#arbRows article');
          const desktop=width>=1200;
          assert.equal(await panel.evaluate(e=>e.open),desktop);
          if(!desktop)await $('#arbFiltersLabel').click();
          else assert((await panel.boundingBox()).x>(await $('#arbRows').boundingBox()).x);
          assert.equal(await grid.count(),91);
          const config=$('#arbConfig'),newConfig=$('#arbNewConfig'),nameField=$('#arbConfigName');
          const checked=()=>$('#arbMatrix input:checked').evaluateAll(boxes=>boxes.map(box=>box.getAttribute('aria-label')).sort());
          const basics=['Defense','Interception'].flatMap(type=>['S','A','B','C'].map(g=>type+' · '+g)).concat('Mirror Defense · S').sort();
          assert.deepEqual(await checked(),basics);
          assert.equal(await config.inputValue(),'basic');
          await config.selectOption('create');await nameField.fill('Mirror');await nameField.press('Enter');
          assert.equal(await $('#arbMatrix input:checked').count(),0);
          const total=await rows.count();
          assert(total>0);
          const mirror=$('#arbMatrix tr').filter({hasText:'Mirror Defense'}).locator('input').first();
          await mirror.check();
          assert.deepEqual([...new Set(await $('#arbRows .ar-place b').allTextContents())],['Tyana Pass']);
          await $('#arbSaveConfig').click();
          assert.equal(await config.inputValue(),'c:Mirror');
          await mirror.uncheck();
          assert(await newConfig.isVisible());
          assert.equal(await rows.count(),total);
          await mirror.check();assert(await newConfig.isHidden());
          await grid.first().check();await newConfig.click();await nameField.fill('Pair');await $('#arbConfirmName').click();
          assert.equal((await checked()).length,2);
          await config.selectOption('c:Mirror');assert.deepEqual(await checked(),['Mirror Defense · S']);
          await config.selectOption('all');
          await grid.first().check();
          await $('#arbReset').click();
          assert.deepEqual(await checked(),basics);
          await config.selectOption('all');
          assert.equal(await $('#arbMatrix input:checked').count(),0);
          assert.equal(await rows.count(),total);
          await $('#arbSearch').fill('dEfEnSe');
          const types=()=>$('#arbRows .ar-type').evaluateAll(list=>[...new Set(list.map(el=>el.firstChild.textContent))].sort());
          assert.deepEqual(await types(),['Defense','Mirror Defense']);
          await $('#arbSearch').fill('Mirror Defense');
          assert.deepEqual(await types(),['Mirror Defense']);
          await $('#arbSearch').fill('Tyana Pass');
          assert((await $('#arbRows').innerText()).includes('Grineer + Corpus'));
          await $('#arbSearch').fill('Terrorem');
          assert.equal(await $('#arbRows .ar-rank').first().innerText(),'?');
          await $('#arbRows .ar-star').first().click();
          await wait(()=>document.querySelector('#arbNext').textContent.includes('Terrorem'));
          const findFav=$('#arbFavorite');
          await findFav.fill('defense');
          assert((await $('#arbMatches').innerText()).includes('Tyana Pass'));
          await findFav.fill('Jupiter');
          assert((await $('#arbMatches').innerText()).includes('Callisto'));
          await findFav.fill('tyana');await findFav.press('Enter');
          const tyana=$('#arbNext article').filter({hasText:'Tyana Pass'}),terra=$('#arbNext article').filter({hasText:'Terrorem'});
          assert.equal(await terra.locator('.ar-tone label').innerText(),'Alert sound');
          assert(await terra.locator('.ar-tone label').evaluate(l=>l.control===l.parentElement.querySelector('select')));
          await terra.locator('select').selectOption('orokin');
          await tyana.locator('select').selectOption({value:''});
          await $('#arbAudio').selectOption('void');
          assert.equal(await terra.locator('select').inputValue(),'orokin');
          assert(await tyana.locator('.ar-tone button').isDisabled());
          await ctx.grantPermissions(['clipboard-read','clipboard-write']);
          await terra.locator('.ar-copy').click();
          await wait(()=>[...document.querySelectorAll('#arbNext .ar-copy')].some(b=>b.textContent==='Copied'));
          const copied=await page.evaluate(()=>navigator.clipboard.readText());
          assert(copied.includes('Terrorem')&&!copied.includes('Tyana Pass')&&copied.startsWith('<t:'));
          await $('#arbRows input').first().check();
          assert.equal(await $('#arbPlannedTitle').innerText(),'Planned Arbitrations (1)');
          assert((await $('#arbPlannedRows').innerText()).includes('Terrorem'));
          assert.match(await $('#arbPlannedRows time').innerText(),/^in \d/);
          await $('#arbSearch').fill('Tyana Pass');
          assert.equal(await $('#arbPlannedRows input:checked').count(),1);
          await $('#arbPlannedRows input').click();
          assert(await $('#arbPlanned').isHidden());
          await $('#arbSearch').fill('Terrorem');
          assert.equal(await $('#arbRows input:checked').count(),0);
          await $('#arbRows input').first().check();
          await $('#arbView').selectOption('plan');
          assert.equal(await $('#arbRows article').count(),1);
          await $('#arbRows .ar-rank').first().click();
          await $('#arbGrade').selectOption('F');
          assert.equal(await $('#arbRows .ar-rank').first().innerText(),'F');
          await $('#arbGrade').selectOption({value:''});
          assert.equal(await $('#arbMatrix input:checked').count(),0);
          await $('#arbCompareSearch').click();
          await checkOffsets('#arbCompareResults');
          await $('#arbCompareSearch').fill('Tokyo');
          await $('#arbCompareSearch').press('Enter');
          assert.equal(await $('#arbCompare').inputValue(),'Asia/Tokyo');
          assert.equal(await $('#codexTimezone').inputValue(),'auto');
          await $('#arbCompareSearch').fill('UTC');await $('#arbCompareSearch').press('Enter');
          assert.equal(await $('#arbCompare').inputValue(),'UTC');
          assert(await overflow()<=3,'Arbitration filter overflow');
          await config.selectOption('c:Pair');
          await $('#arbFiltersLabel').click();
          await $('#arbRefresh').click();
          await wait(()=>document.querySelector('#arbStatus').textContent.includes('Saved'));
          assert((await $('#arbNow').innerText()).includes('Callisto'));
          await $('#arbClear').click();
          assert(await $('#arbPlanned').isHidden());
          await $('#arbSearch').fill('');
          await $('#arbView').selectOption('all');
          await $('#arbFiltersLabel').click();
          await config.selectOption('all');
          await $('#arbFiltersLabel').click();
          await $('#arbPlanAll').click();
          const plannedCount=await $('#arbPlannedRows article').count();
          assert(plannedCount>10);
          for(const host of ['#arbNow','#arbRows','#arbPlannedRows']){
            const first=$(host+' article').first();
            await first.locator('.ar-copy').click();
            await first.locator('.ar-copy').filter({hasText:'Copied'}).waitFor();
            const line=await page.evaluate(()=>navigator.clipboard.readText());
            assert(line.includes(await first.locator('.ar-place b').innerText())&&!line.includes('\n'));
          }
          await $('#arbCopy').click();
          await $('#arbCopy').filter({hasText:'Copied'}).waitFor();
          const lines=(await page.evaluate(()=>navigator.clipboard.readText())).split('\n');
          assert.equal(lines.length,10);
          const names=await $('#arbPlannedRows .ar-place b').allTextContents();
          assert(lines.every((line,i)=>line.includes(' — '+names[i]+' (')));
          const epochs=lines.map(line=>Number(line.match(/^<t:(\d+):F>/)[1]));
          assert(epochs.every((epoch,i)=>!i||epoch>epochs[i-1]));
          assert.equal(names.length,plannedCount);
          await $('#arbClear').click();
          await $('#arbFiltersLabel').click();
          await config.selectOption('c:Pair');
          await $('#arbFiltersLabel').click();
          break;
        }
        case 'bounties':{
          await wait(()=>document.querySelectorAll('#btBoards section').length===7&&!document.querySelector('#btRefresh').disabled);
          const cards=$('#btBoards article');
          const total=17+2+3+8+6; // Main, special and Narmer jobs, night hunts, then field offers by board.
          assert.equal(await cards.count(),total);
          // Each board follows its own column, including after lazy reward tables change height.
          const boardRects=()=>$('#btBoards section').evaluateAll(async list=>{
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
            // Clicking a summary can scroll it into view on a short screen.
            const origin=list[0].getBoundingClientRect().top;
            return list.map(el=>{
              const {x,top,bottom}=el.getBoundingClientRect();
              return {x,top:top-origin,bottom:bottom-origin};
            });
          });
          const columns=width>=1072?2:1;
          const checkGaps=rects=>rects.slice(columns).forEach((rect,i)=>{
            assert.equal(rect.x,rects[i].x);
            assert(Math.abs(rect.top-rects[i].bottom-16)<1,'Unexpected gap between bounty boards');
          });
          const before=await boardRects();
          checkGaps(before);
          const rewards=$('#btBoards section').first().locator('article details > summary').first();
          await rewards.click();
          await wait(()=>document.querySelector('#btBoards section article details[open]')?.children.length>1);
          const expanded=await boardRects();
          checkGaps(expanded);
          assert(expanded[columns].top>before[columns].top);
          if(columns===2)assert.equal(expanded[3].top,before[3].top);
          await rewards.click();
          const closed=await boardRects();
          checkGaps(closed);
          assert.equal(closed[columns].top,before[columns].top);
          const nightcap=$('#btBoards section[data-board="n"]');
          const boardOrder=await $('#btBoard option').allTextContents();
          await nightcap.locator('.bt-pin').click();
          assert.equal(await $('#btBoards section').first().getAttribute('data-board'),'n');
          assert.equal(await $('#btSaved button').count(),0);
          assert.deepEqual(await $('#btBoard option').allTextContents(),boardOrder);
          await $('#btOnly').check();
          assert.equal(await cards.count(),0);
          await $('#btOnly').uncheck();
          await nightcap.locator('.bt-hide').click();
          assert.equal(await $('#btBoard option[value="n"]').count(),0);
          assert.equal(await $('#btMission optgroup[label*="Nightcap"]').count(),0);
          await $('#btReset').click();
          assert.equal(await cards.count(),total-3);
          await $('#btHiddenTitle').click();
          await $('#btRestore [data-board="n"]').click();
          assert.equal(await nightcap.locator('.bt-pin').getAttribute('aria-pressed'),'true');
          await nightcap.locator('.bt-pin').click();
          assert.equal(await cards.count(),total);
          assert(!(await $('#btBoard').innerText()).includes('Steel Meridian'));
          assert((await $('#btBoard').innerText()).includes('Entrati · Necralisk'));
          assert(!(await $('#btMission').innerText()).includes('Terrorem'));
          assert.equal(await $('#btMission option').filter({hasText:/^Void Armageddon$/}).count(),1);
          const cetus=$('#btBoards section').filter({hasText:'Ostrons'});
          assert((await cetus.locator('article').first().innerText()).includes('Search and Rescue'));
          const boardPanel=b=>$('#btBoards section[data-board="'+b+'"]');
          const subgroup=(b,tier)=>boardPanel(b).locator('.bt-subgroup[data-tier="'+tier+'"]');
          const locations=b=>boardPanel(b).locator('.bt-location');
          const toggleGroup=el=>el.locator(':scope > summary').click();
          assert.equal(await $('#btBoards details[open]').count(),0);
          for(const [b,tiers,sites] of [
            ['e',['field','hunt','N'],['TentA','TentB','TentC']],
            ['v',['field','heist','N'],['BountyCoolantCoil','BountyDigSite','BountyNefsHead','BountyPufferFarm','BountyRepairBay','BountySunDial','BountyWarehouse']],
            ['d',['field','V','A'],['ChamberA','ChamberB','ChamberC','TentA','TentB']]
          ]){
            assert.deepEqual(await boardPanel(b).locator('.bt-subgroup').evaluateAll(list=>list.map(x=>x.dataset.tier)),tiers);
            assert.deepEqual(await locations(b).evaluateAll(list=>list.map(x=>x.dataset.site)),sites);
            await toggleGroup(subgroup(b,'field'));
            assert(await locations(b).first().locator('article').first().isHidden());
          }
          const chamber=locations('d').first(),warehouse=locations('v').last();
          for(const [site,label,names] of [[chamber,'Chamber A',["Reclaim What's Ours",'Cleanse the Land']],
            [warehouse,'Warehouse',['Tax the Taxmen','Financial Liberation']]]){
            await toggleGroup(site);
            assert.equal(await site.locator(':scope > summary').textContent(),label);
            assert.deepEqual(await site.locator('strong').allInnerTexts(),names);
            assert(await site.locator('article').first().isVisible());
            await site.locator('button').first().click();
            assert.equal(await $('#btBoards .bt-location button[aria-pressed="true"]').count(),2);
            assert.equal(await $('#btSaved > div').count(),1);
            await site.locator('button').first().click();
          }
          assert.equal(await $('#btBoards .bt-location[open]').count(),2);
          assert(await overflow()<=3,'Expanded field locations overflow');
          checkGaps(await boardRects());
          await $('#btSearch').fill('Chamber B');
          assert.equal(await locations('d').count(),1);
          assert.equal(await locations('d').first().getAttribute('data-site'),'ChamberB');
          await $('#btReset').click();
          const tents=locations('e');
          assert.deepEqual(await tents.locator('strong').allTextContents(),['Capture the Grineer Agent','Find the Hidden Artifact','Capture the Grineer Agent']);
          await toggleGroup(tents.first());
          await tents.first().locator('button').click();
          assert.equal(await tents.locator('button[aria-pressed="true"]').count(),2);
          assert.equal(await $('#btSaved > div').count(),1);
          await $('#btSearch').fill('Tent C');
          assert.equal(await tents.count(),1);
          assert.equal(await tents.first().getAttribute('data-site'),'TentC');
          await toggleGroup(tents.first());
          await tents.first().locator('button').click();
          await $('#btReset').click();
          for(const [b,local,foreign] of [['e','Unum','Crush'],['v','Crush','Unum']]){
            const panel=$('#btBoards section[data-board="'+b+'"]');
            assert.equal(await subgroup(b,'N').getAttribute('open'),null);
            await toggleGroup(subgroup(b,'N'));
            const narmer=panel.locator('.bt-subgroup[data-tier="N"] article');
            assert.equal(await narmer.count(),1);
            assert(await narmer.isVisible());
            assert((await narmer.innerText()).includes(local));
            await $('#btBoard').selectOption(b);
            await $('#btTier').selectOption('N');
            assert.equal(await cards.count(),1);
            const options=await $('#btMission').innerText();
            assert(options.includes(local)&&!options.includes(foreign));
            await $('#btReset').click();
          }
          await $('#btBoard').selectOption('n');
          assert.equal(await cards.count(),3);
          await cards.first().locator('summary').click();
          await wait(()=>document.querySelector('#btBoards').textContent.includes('Nokko Chassis Blueprint'));
          await $('#btReset').click();
          assert.equal(await $('#btPath').count(),0);
          const groups=async id=>$(id+' optgroup').evaluateAll(gs=>gs.map(g=>g.label));
          const boards=await $('#btBoard option').allTextContents();
          assert.deepEqual(await groups('#btMission'),boards.slice(1));
          assert.deepEqual(await groups('#btTask'),boards.slice(1,4));
          assert((await $('#btBoards').innerText()).includes('Arthur'));
          for(const [b,location] of [['z','Zariman'],['c','Cavia'],['h','Höllvania']]){
            await $('#btMission').selectOption('type:EXTERMINATE|'+b);
            assert.equal(await $('#btBoard').inputValue(),'');
            assert.equal(await cards.count(),1);
            assert.equal(await $('#btBoards section').getAttribute('data-board'),b);
            assert.equal(await $('#btTask optgroup').count(),1);
            assert((await $('#btTask optgroup').getAttribute('label')).includes(location));
            const pay=await cards.locator('.bt-earn').allTextContents();
            assert.equal(pay.length,2);
            assert(pay[0].includes('Base')&&pay[1].includes('Steel Path'));
          }
          await $('#btReset').click();
          await $('#btBoard').selectOption('z');
          assert.equal(await $('#btMission optgroup, #btTask optgroup').count(),0);
          await $('#btTier').selectOption('1');
          await $('#btMission').selectOption('SolNode231');
          assert(!/Rupture|Vitoplast|Exolizer|Argozene|Void Angel/.test(await $('#btTask').innerText()));
          await $('#btTask').selectOption('ZarimanExterminateFastCompleteChallenge');
          await $('#btSave').click();
          assert.equal(await $('#btBoards .bt-match').count(),1);
          await $('#btTier').selectOption('2');
          assert.equal(await cards.count(),0);
          await $('#btReset').click();
          await $('#btOnly').check();
          assert.equal(await cards.count(),1);
          assert((await cards.first().innerText()).includes('6 minutes'));
          await $('#btReset').click();
          await $('#btSearch').fill('spy catcher');
          assert.equal(await cards.count(),1);
          assert((await cards.first().innerText()).includes('1,500 Standing'));
          await cards.first().locator('summary').click();
          await wait(()=>document.querySelector('#btBoards').textContent.includes('Redirection'));
          assert(!(await cards.first().innerText()).includes('Rotation B'));
          await cards.locator('button').click();
          await $('#btReset').click();
          await $('#btOnly').check();
          assert.equal(await cards.count(),2);
          await $('#btBoard').selectOption('e');
          assert.equal(await cards.count(),1);
          assert(await $('#btPreview').isDisabled());
          await page.evaluate(()=>{
            window.bountyNotes=0;
            const proto=AudioContext.prototype,original=proto.createOscillator;
            window.restoreBountyAudio=()=>{proto.createOscillator=original};
            proto.createOscillator=function(...args){window.bountyNotes++;return original.apply(this,args)};
          });
          await $('#btSound').selectOption('orokin');
          await $('#btVolume').fill('38');
          await $('#btPreview').click();
          const tones=()=>page.evaluate(()=>window.bountyNotes);
          const initialNotes=await tones();
          assert(initialNotes>0);
          await $('#btRefresh').click();
          await wait(()=>document.querySelector('#btStatus').textContent.includes('Saved rotation'));
          assert.equal(await cards.count(),1);
          assert.equal(await tones(),initialNotes);
          const refreshBoard=async()=>{
            await $('#btRefresh').click();
            await wait(()=>!document.querySelector('#btRefresh').disabled);
          };
          bountyExpiry+=9000000;
          await refreshBoard();
          assert.equal(await tones(),initialNotes+8,'One Orokin alert for both favorites');
          await refreshBoard();
          assert.equal(await tones(),initialNotes+8,'Duplicate alert on unchanged feed');
          await $('#btSound').selectOption('');
          bountyExpiry+=9000000;
          await refreshBoard();
          assert.equal(await tones(),initialNotes+8,'Silent mode');
          await page.evaluate(()=>window.restoreBountyAudio());
          await $('#btReset').click();
          for(const lang of ['es','ar','auto']){
            await page.evaluate(l=>{const select=document.getElementById('rivenLanguage');select.value=l;select.dispatchEvent(new Event('change',{bubbles:true}))},lang);
            await page.waitForFunction(l=>document.querySelector('#btTitle').textContent===window.bountyWords[l].split('|')[0],lang==='auto'?'en':lang);
            assert.equal(await $('#calcChoiceTitle-bounties').textContent(),await $('#btTitle').textContent());
            assert(await overflow()<=3,'Bounty layout '+lang);
          }
          await nightcap.locator('.bt-pin').click();
          await $('#btBoards section[data-board="e"] .bt-hide').click();
          break;
        }
        case 'fissures':{
          await $('#fxRows article').first().waitFor();
          await page.evaluate(()=>{const select=document.getElementById('rivenLanguage');select.value='es';select.dispatchEvent(new Event('change',{bubbles:true}))});
          await wait(()=>document.querySelector('#fxRows').textContent.includes('Captura'));
          assert.equal(await $('#calcChoiceTitle-fissures').textContent(),'Fisuras del Vacío');
          await page.evaluate(()=>{const select=document.getElementById('rivenLanguage');select.value='auto';select.dispatchEvent(new Event('change',{bubbles:true}))});
          await wait(()=>document.querySelector('#fxRows').textContent.includes('Capture'));
          await page.evaluate(()=>{
            window.cueCount=0;
            const start=OscillatorNode.prototype.start;
            OscillatorNode.prototype.start=function(...args){window.cueCount++;return start.apply(this,args)};
          });
          await $('#fxSearch').fill('hepit');
          await $('#fxSuggestions .fx-star').first().click();
          await $('#fxSearch').fill('test 0');
          await $('#fxRows .fx-star').click();
          await wait(()=>window.cueCount>0);
          assert.equal(await $('#fxRows article.fx-watched').count(),1);
          const once=await page.evaluate(()=>window.cueCount);
          await $('#fxSaved').click();
          await $('#fxSaved').click();
          assert.equal(await page.evaluate(()=>window.cueCount),once);
          await $('#fxSummary').click();
          for(const sound of ['sonar','orokin','surge','void']){
            const count=await page.evaluate(()=>window.cueCount);
            await $('#fxSound').selectOption(sound);
            assert(await page.evaluate(()=>window.cueCount)>count);
          }
          const wav=Buffer.alloc(1644);
          wav.write('RIFF');wav.writeUInt32LE(1636,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
          wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);
          wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(1600,40);
          await $('#fxFile').setInputFiles({name:'test.wav',mimeType:'audio/wav',buffer:wav});
          await wait(()=>document.querySelector('#fxSound').value==='custom');
          await $('#fxPreview').click();await $('#fxDelete').click();
          await wait(()=>document.querySelector('#fxDelete').hidden);
          await $('#fxSound').selectOption({value:''});
          assert(await $('#fxPreview').isDisabled());
          assert(await overflow()<=3);
          await $('#fxSummary').click();
          assert.equal(await $('#fxModes button').count(),3);
          for(let i=0;i<3;i++){
            await $('#fxModes button').nth(i).click();
            assert.equal(await $('#fxRows article').count(),1);
            assert((await $('#fxRows').innerText()).includes('Test '+i));
            assert.match(await $('#fxRows time').innerText(),/^[0-9]{2}:[0-9]{2}:[0-9]{2}$/);
          }
          await $('#fxTier').selectOption('Axi');assert.equal(await $('#fxRows article').count(),0);
          await $('#fxTier').selectOption('');
          assert((await $('#fxNote').innerText()).includes('share the same'));
          await $('#fxRows .fx-star').click();
          await $('#fxRefresh').click();
          await wait(()=>!document.querySelector('#fxRefresh').disabled);
          assert.equal(await $('#fxRows article.fx-watched').count(),1);
          await $('#fxRefresh').click();
          await wait(()=>document.querySelector('#fxStatus').textContent.includes('Last known'));
          assert.equal(await $('#fxRows article').count(),1);
          assert(await overflow()<=3);
          break;
        }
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
      const location = error.stack?.split('\n').find(line => /browser\.mjs:\d/.test(line));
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
