import {checkDisclaimers} from '../scripts/browser/disclaimers.mjs';
import {checkOfflineLanguages} from '../scripts/browser/locale-layout.mjs';
import {locales} from '../scripts/languages.mjs';
import {bindings,wireGame} from '../scripts/portau-fixture.mjs';
import sitewide,{installLobbies} from '../scripts/browser/sitewide.mjs';
import {checkDisplay} from '../scripts/browser/widescreen.mjs';
import {accountPlan,desktopSize,phone} from '../scripts/browser/plan.mjs';
import {parseArgs} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {waitForCatalogs,waitForCheck} from '../scripts/browser/wait.mjs';
import {installFeeds} from '../scripts/browser/feeds.mjs';
import {chromium} from 'playwright';
import {fake,sizedSetups} from './fixture.mjs';
import {shell} from '../scripts/shell.mjs';
import {handle} from './routes.mjs';
import assert from 'node:assert/strict';
import {random} from './identity.mjs';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:https';
import {createSecureServer} from 'node:http2';
import {X509Certificate,createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
let env,rows,authorize;
const {values}=parseArgs({options:{shard:{type:'string'},'audit-startup':{type:'boolean'},'audit-layout':{type:'boolean'},
  baseline:{type:'string'},samples:{type:'string'},'asset-ms':{type:'string'},'load-ms':{type:'string'},
  'auth-ms':{type:'string'},'settings-ms':{type:'string'},'refresh-ms':{type:'string'},'preflight-ms':{type:'string'}}});
const audit=values['audit-startup'],layout=values['audit-layout'];
if([audit,layout,values.shard].filter(Boolean).length>1)throw Error('Run each audit or account shard separately');
if(!audit&&Object.keys(values).some(key=>!['shard','audit-layout'].includes(key)))throw Error('Timing options require --audit-startup');
const plan=audit||layout?[]:accountPlan(values.shard);
let baseline='',assetDelay=0,loadDelay=0;
const delays={};
let sessions;
// Exercise real browser cookie, CORS and sandbox behavior without a public server.
const dir=mkdtempSync(join(tmpdir(),'codex-https-'));
let tls;
try {
  execFileSync('openssl',['req','-new','-newkey','rsa:2048','-nodes','-x509','-days','1',
    '-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,DNS:move.invalid,IP:127.0.0.1','-keyout','key','-out','cert'],{cwd:dir,stdio:'ignore'});
  tls={key:readFileSync(join(dir,'key')),cert:readFileSync(join(dir,'cert'))};
} finally {rmSync(dir,{recursive:true,force:true})}
const pushActions=[];
let nextUser,production=false,upgrade='',pauseSave=false,pushFailure,loseSaveReply=false;
const original=readFileSync('version.js','utf8').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
const transfers=new Map();
let rewardFixture='',alterInstallPage=false,firstInstall;
function asset(file){
  let body=readFileSync(production?join(baseline||'dist',file):file);
  if(rewardFixture==='changed'&&file==='data/bounty-rewards.js')
    body=body.toString().replaceAll('[["','[["Catalog update ');
  if(upgrade&&(file==='version.js'||file==='index.html'))body=body.toString().replaceAll(original,upgrade);
  if(file==='index.html'||file==='js/generated-launch.js')
    return body.toString().replaceAll('https://codex-accounts.unified-codex.workers.dev',origin)
      .replace('data-old-site="https://unified-codex.github.io/Codex-Calculators/"','data-old-site="'+pages+'"')
      .replace('data-new-site="https://unified-tools.com/"','data-new-site="'+destination+'"')
      .replaceAll('https://codex-alerts.unified-codex.workers.dev',origin);
  return body;
}
// Multiplex the timing runs so a browser's HTTP/1 connection limit doesn't
// exaggerate the gain from reordering independent static requests.
const server=(audit?createSecureServer:createServer)(tls,async(req,res)=>{
  const host=req.headers[':authority']||req.headers.host;
  if(host===new URL(pages).host||host===new URL(destination).host){
    const base=new URL(host===new URL(pages).host?pages:destination);
    const path=new URL(req.url,base).pathname;
    const file=path.slice(base.pathname.length)||'index.html';
    if(!path.startsWith(base.pathname)||!/^[\w./-]+$/.test(file)||file.includes('..')){
      res.writeHead(404);res.end();return;
    }
    if(file==='data/site-summary.json'){
      // No CORS header: a direct request from an opaque frame cannot read this.
      transfers.set(file,(transfers.get(file)||0)+1);
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({count:123456,time:Date.now()}));return;
    }
    const types={js:'text/javascript',css:'text/css',json:'application/json',html:'text/html',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2'};
    let body;
    try{
      if(file==='sw.js'){
        if(firstInstall)await firstInstall.promise;
        // The source tests inject script failures. The production pass below
        // uses the real worker with hashes matching the local HTTPS origins.
        if(!production&&!rewardFixture){res.writeHead(404);res.end();return}
        const files=JSON.parse(readFileSync(join(baseline,'build-assets.json'))).files;
        body=shell(readFileSync(join(baseline,'templates/sw.js'),'utf8'),
          upgrade?files.map(path=>path.replace('?v='+original,'?v='+upgrade)):files,asset);
        // Exercise malformed and duplicate signals through a genuine worker.
        if(rewardFixture)body+=`
          self.addEventListener('message',e=>{
            if(e.data?.type!=='REWARD_PROBES')return;
            for(const data of e.data.probes)e.source.postMessage(data);
            e.source.postMessage({type:'PROBES_SENT'});
          });
        `;
      }else if(file==='offline-shell.txt'){
        // Same post-build document, including loopback origins, as the
        // release digest computed for the HTTPS fixture above.
        body=asset('index.html');
      }else{
        body=asset(file);
        if(alterInstallPage&&path.endsWith('/index.html'))
          body=body.toString().replace('</head>','<meta name="test-added-by-network"></head>');
      }
    }catch(error){
      if(production&&file!=='data/visits.json')console.log('Missing test asset',file,error.message);
      res.writeHead(404);res.end();return;
    }
    // An update checks this unversioned worker import independently of tools.
    // Keep versioned page requests in the measured startup/download counts.
    const metric=file==='js/catalog-validation.js'&&!new URL(req.url,pages).search?'worker validation import':file;
    transfers.set(metric,(transfers.get(metric)||0)+1);
    if(assetDelay)await delay(assetDelay);
    res.writeHead(200,{'Content-Type':file==='offline-shell.txt'?'text/plain':types[file.split('.').pop()]||'application/octet-stream',
      'Access-Control-Allow-Origin':'*'});
    res.end(body);return;
  }
  if(req.method==='POST')transfers.set(req.url,(transfers.get(req.url)||0)+1);
  if(req.method==='OPTIONS'&&req.url==='/api/load'){
    transfers.set('load preflight',(transfers.get('load preflight')||0)+1);
    if(req.headers['access-control-request-headers']?.includes('cache-control'))
      transfers.set('return preflight',(transfers.get('return preflight')||0)+1);
    if(audit&&delays.preflight)await delay(delays.preflight);
  }
  if(audit&&req.method==='POST'&&req.url==='/api/load'){
    if(loadDelay)await delay(loadDelay);
    if(delays.refresh)for(const store of sessions.values()){
      const record=store.get('session');
      if(record)record.expires=0;
    }
  }
  const chunks=[];
  for await(const chunk of req)chunks.push(chunk);
  if(req.url==='/v1'){
    const op=req.method==='POST'?JSON.parse(Buffer.concat(chunks).toString()):{op:'key'};
    const failure=op.op==='test'&&pushFailure;
    res.writeHead(failure?.status||200,{'Access-Control-Allow-Origin':req.headers.origin===newOrigin?newOrigin:site,'Access-Control-Allow-Headers':'content-type',
      'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Content-Type':'application/json'});
    if(req.method==='OPTIONS'){res.end();return}
    pushActions.push(op);
    res.end(JSON.stringify(failure||(op.op==='key'?{publicKey:'B'+'A'.repeat(86)}:{ok:true,...(op.op==='test'&&op.delay===15?{delayed:true}:{})})));return;
  }
  const input=new Request(origin+req.url,{method:req.method,
    headers:audit?Object.entries(req.headers).filter(([key])=>!key.startsWith(':')):req.headers,
    body:chunks.length?Buffer.concat(chunks):undefined});
  if(pauseSave&&req.method==='POST'&&req.url==='/api/save'){
    res.writeHead(503,{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true','Content-Type':'application/json'});
    res.end('{}');return;
  }
  const output=await handle(input,env);
  const headers=Object.fromEntries(output.headers);
  if(loseSaveReply&&req.method==='POST'&&req.url==='/api/save'){
    loseSaveReply=false;
    assert.equal(output.status,200);
    res.writeHead(503,headers);res.end('{}');return;
  }
  // Playwright routing only intercepts the first navigation in a redirect chain.
  // Stand in for the provider at this boundary while retaining the real cookies.
  if(headers.location?.startsWith(env.SUPABASE_URL+'/auth/v1/authorize?')){
    assert.equal(new URL(headers.location).searchParams.get('provider'),nextUser.provider);
    headers.location=nextUser.cancel?origin+'/callback?error=denied':authorize(headers.location,nextUser.id);
    nextUser=null;
  }
  if(output.headers.has('set-cookie'))headers['set-cookie']=output.headers.getSetCookie();
  res.writeHead(output.status,headers);
  res.end(Buffer.from(await output.arrayBuffer()));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='https://127.0.0.1:'+server.address().port;
const pages='https://localhost:'+server.address().port+'/Codex-Calculators/';
const site=new URL(pages).origin;
const newOrigin='https://move.invalid:'+server.address().port;
const destination=newOrigin+'/';
// Trust this ephemeral loopback key for service worker requests as well as pages.
const spki=new X509Certificate(tls.cert).publicKey.export({type:'spki',format:'der'});
const pin=createHash('sha256').update(spki).digest('base64');
const hosts='--host-resolver-rules=MAP move.invalid 127.0.0.1';
const args=['--ignore-certificate-errors-spki-list='+pin,hosts+(audit?', MAP localhost 127.0.0.1, EXCLUDE 127.0.0.1, MAP * ~NOTFOUND':'')];
if(audit)args.push('--no-proxy-server');
const browser=await chromium.launch({args});
const issues=[];
async function setup(size,existing,rooms) {
  const context=existing||await browser.newContext({viewport:size,screen:size});
  if(!production||layout){
    await context.route(url=>url.origin!==origin&&url.origin!==site&&url.origin!==newOrigin,route=>route.abort());
    if(rooms)await wireGame(context,newOrigin,rooms);
    else await installLobbies(context,site);
  }
  context.on('page',page=>{
    page.setDefaultTimeout(9000);
    page.on('pageerror',err=>issues.push(err.name+' '+err.message.slice(0,90)+' '+(err.stack||'').split('\n')[1]?.split('?')[0].slice(0,120)));
    page.on('console',log=>{
      if(log.type()==='error'&&/content security policy/i.test(log.text()))issues.push('CSP violation '+log.text().slice(0,105));
    });
  });
  return context;
}
async function open(context,id,provider='google',route='',base=pages){
  const page=await context.newPage();
  const start=new URL(route.replace(/^\//,''),base);
  if(id)start.searchParams.set('account','1');
  await page.goto(start.href);
  if(id) {
    assert.equal(await page.locator('input:not(#confirmDelete,#handleField,#friendField,#friendSearch),form').count(),0);
    assert(await page.locator('#shareDialog #friendField').isHidden());
    assert(await page.locator('#shareDialog #friendSearch[type=search]').isHidden());
    const field=page.locator('#handleDialog input#handleField[type=text]');
    assert(await field.isHidden()&&await field.isDisabled());
    assert.equal(await page.locator('#entry input').count(),0);
    assert(await page.locator('#accountPane input#confirmDelete[type=text]').isHidden());
    await page.locator('#'+provider).waitFor();
    nextUser={id,provider};
    await page.click('#'+provider);
  }
  try{await page.waitForSelector('iframe[aria-busy=false], iframe:not([aria-busy])')}
  catch(error){
    console.log('Sign-in state',page.frames().map(f=>new URL(f.url()).pathname),
      await page.evaluate(()=>['notice','status'].map(id=>document.getElementById(id)?.textContent)),
      (await context.cookies()).map(c=>c.name));
    throw error;
  }
  assert.equal(await page.evaluate(()=>document.cookie==='' && Object.keys(localStorage).every(k=>['codex-account-enabled-v1','riven-calculator-public-views-v1'].includes(k)) && localStorage.getItem('codex-account-enabled-v1')==='1' && !sessionStorage.getItem('codex-sign-in-proof')),true);
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument===null),true);
  const frame=page.frameLocator('iframe[title="Unified Tools"]');
  assert(await frame.locator('body').evaluate(()=>!window.goatcounter&&!document.querySelector('script[data-goatcounter]')));
  assert.equal(await frame.locator('body').evaluate(async()=>{
    try{
      const res=await fetch(window.codexApiOrigin+'/api/load',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Codex':'1'},body:'{}'});
      return res.status!==403 || await res.text()!=='{}';
    }catch{return false}
  }),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  return {page,frame};
}
async function openAccount(page) {
  await page.click('#openInbox');
  if(await page.locator('#accountTab').isVisible())await page.click('#accountTab');
  await page.locator('#accountPane').waitFor();
}
async function home(frame) {
  await frame.locator('#dashGotIt').click();
  await frame.locator('#dashboardApp [data-calc-back]').click();
  await frame.locator('#tb').waitFor({state:'visible'});
}
async function checkStartup(context,width){
  // Hold the private reply until the public shell has finished loading.
  // Neither remembered sign-in nor a ready iframe may expose cached settings.
  const cookie=(await context.cookies()).find(c=>c.name==='__Host-codex-pages');
  for(const status of [200,401,503]){
    const page=await context.newPage();
    let release,seen,loads=0;
    const requested=new Promise(resolve=>{seen=resolve});
    await page.route(origin+'/api/load',route=>{
      loads++;seen();
      return new Promise(resolve=>{
        release=()=>{
          const response=status===200?route.continue():route.fulfill({
            status,contentType:'application/json',body:'{}',headers:{
              'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true',
              'Cache-Control':'private, no-store'
            }
          });
          return response.then(resolve);
        };
      });
    },{times:1});
    const loaded=Promise.all(['js/generated-bridge.js','js/generated-home.js','css/bundle.css'].map(file=>
      page.waitForEvent('requestfinished',{predicate:req=>new URL(req.url()).pathname.endsWith('/'+file)})));
    try{
      await page.goto(pages+'?tool=home',{waitUntil:'domcontentloaded'});
      await Promise.all([requested,loaded]);
      const frame=page.frames().find(f=>f!==page.mainFrame());
      assert(frame,'The public calculator shell must load during the account check');
      assert.equal(await page.locator('#title').innerText(),'Opening Unified Tools…');
      assert.equal(await page.locator('#entry').getAttribute('aria-busy'),'true');
      assert(await page.locator('#desk').isHidden());
      assert(await frame.evaluate(()=>document.body.hidden&&!window.codexMemory&&!window.codexTools));
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('link[rel="preconnect"]')]
        .filter(link=>new URL(link.href).origin===window.codexApiOrigin).length),1);
      const hints=await frame.evaluate(()=>[...document.querySelectorAll('link[rel=preload]')].map(link=>{
        const url=new URL(link.href);
        return url.origin===new URL(location.href).origin&&url.search==='?v='+window.CODEX_VERSION?
          link.as+' '+url.pathname.split('/').slice(-2).join('/'):'unexpected';
      }).sort());
      assert.deepEqual(hints,['script js/calculatorRouteBoot.js','script js/generated-home.js',
        'script js/registry.js','script js/theme-preference.js','style css/bundle.css']);
      assert.equal(await frame.evaluate(()=>document.querySelectorAll('script[src*="generated-home"],link[rel=stylesheet][href*="bundle.css"]').length),0);
      assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument),null);
      // The DOM removal and Chromium's separate frame detach event can arrive in either order.
      const detached=status!==200&&page.waitForEvent('framedetached',{predicate:removed=>removed===frame});
      await release();release=null;
      if(status===200){
        await page.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
        await page.frameLocator('iframe[title="Unified Tools"]').locator('#calculatorHome').waitFor();
        assert.equal(page.frames().find(f=>f!==page.mainFrame()),frame,'Reuse the prepared frame');
      }else{
        await Promise.all([detached,page.locator('iframe[title="Unified Tools"]').waitFor({state:'detached'})]);
        assert(frame.isDetached(),'Failed authentication must discard the prepared frame');
        assert.equal(await page.locator('#entry a[data-t="2"]').getAttribute('href'),'?guest=1&tool=home');
        assert(await page.locator('#entry:not([aria-busy])').isVisible());
        assert.equal(await page.locator('#title').innerText(),'Sign in');
        assert(await page.locator('#desk').isHidden());
        if(status===401){
          // Auto must pick the first supported browser language in both shells.
          const regions=[
            ['ar-EG','ar'],['zh-TW','zh-Hant'],['zh-hk','zh-Hant'],['zh-MO','zh-Hant'],
            ['zh-Hant-CN','zh-Hant'],['zh-Hans-TW','zh'],['zh-CN','zh'],['zh-SG','zh'],
            ['ko-KR','ko'],['tr-TR','tr'],['uk-UA','uk'],['th-TH','th']
          ];
          const result=await page.evaluate(regions=>{
            try{
              return regions.map(([region])=>{
                Object.defineProperty(navigator,'languages',{configurable:true,value:['xx-XX',region,'en']});
                window.dispatchEvent(new Event('languagechange'));
                return [document.documentElement.lang,document.documentElement.dir];
              });
            }finally{
              delete navigator.languages;
              window.dispatchEvent(new Event('languagechange'));
            }
          },regions);
          assert.deepEqual(result,regions.map(([,code])=>[code,code==='ar'?'rtl':'ltr']));
          await page.locator('#google').waitFor();
          assert(await page.locator('#discord').isVisible());
          assert.equal(await page.evaluate(()=>localStorage.getItem('codex-account-enabled-v1')),null);
        }else{
          await page.locator('#notice').filter({hasText:'Unavailable. Try again later.'}).waitFor();
          assert(await page.locator('#oauth').isHidden());
          assert.equal(await page.evaluate(()=>localStorage.getItem('codex-account-enabled-v1')),'1');
        }
        assert.equal((await context.cookies()).find(c=>c.name===cookie.name)?.value,cookie.value);
      }
      assert.equal(loads,1,'Only one account load may run');
      console.log(width,'prepared startup',status,'kept private settings gated and handled the reply.');
    }finally{
      if(release)await release();
      // The failed replies are synthetic; keep the real session for later checks.
      if(status!==200)await page.evaluate(()=>localStorage.setItem('codex-account-enabled-v1','1'));
      await page.close();
    }
  }
}
// Use actual buttons in the opaque frame. A visible tool alone does not prove
// that any of its actions work in the sandbox.
async function checkActions(context,width){
  const id=random();
  const {page,frame}=await open(context,id,width===393?'discord':'google','/?tool=invigorations');
  const at=css=>frame.locator(css);
  const synced=()=>page.locator('#status').filter({hasText:/^Synced$/}).waitFor();
  await at('#invigorationsApp:not([aria-busy])').waitFor();
  assert(await at('#invRemember').isHidden());
  await at('#invRun').click();
  await at('#invStatus').filter({hasText:/four characters/i}).waitFor();
  const frames=await at('body').evaluate(()=>window.invigorationsData.frames);
  await page.route('https://oracle.browse.wf/invigorations?*',route=>{
    const upgrades=(kind,names)=>names.map(n=>'/Lotus/Upgrades/Invigorations/'+kind+'/'+kind+'Invigoration'+n);
    return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{
      suits:[frames.Harrow,frames.Garuda,frames.Limbo],
      offensiveUpgrades:upgrades('Offensive',['PowerDuration','MeleeCritChance','MeleeDamage']),
      defensiveUpgrades:upgrades('Utility',['Armor','PowerEfficiency','Energy'])
    }});
  });
  await at('#invPlatform').selectOption('switch');
  await at('#invName').fill('Test_Tenno');await at('#invName').press('Enter');
  await at('#invWeeks article').nth(5).waitFor();
  assert.equal(await at('#invTag').innerText(),'Nintendo Switch · #867');
  assert(await at('#invAccuracy').isVisible());
  await at('#invigorationsApp [data-calc-back]').click();
  await at('[data-open-calculator="ehp"]').click();
  await at('#ehpApp:not([aria-busy])').waitFor();
  await page.waitForURL(u=>u.searchParams.get('tool')==='ehp');
  assert.equal(await at('#ehpPreset option:checked').innerText(),'Misc.');
  assert.equal(await at('#ehpTotal').textContent(),'0');
  assert.equal(await at('#ehpHealth').inputValue(),'');
  await at('#ehpNotice button').last().click();
  assert(await at('#ehpRedirectionDialog').isVisible());
  assert.equal(await at('#ehpSourceList li').count(),9);
  await at('#ehpListClose').click();
  await at('#ehpPreset').selectOption('Excalibur');
  assert.equal(await at('#ehpTotal').textContent(),'1,406');
  await at('#ehpPin').click();
  await at('#ehpSources input').fill('50');
  assert.equal(await at('#ehpDelta').textContent(),'+1,406 EHP (+100%)');
  await at('#ehpBypass').check();
  assert.equal(await at('#ehpTotal').textContent(),'1,332');
  await at('#ehpOverguard').fill('1000');
  assert.equal(await at('#ehpGuardPart').textContent(),'1,000');
  const redirects=at('#ehpRedirections input');
  await redirects.fill('90');
  assert.equal(await at('#ehpGuardPart').textContent(),'10,000');
  assert.equal(await at('#ehpGuardMultiplier').textContent(),'10×');
  assert.equal(await at('#ehpTotal').textContent(),'23,320');
  await at('#ehpAddRedirection').click();
  await redirects.last().fill('50');
  assert.equal(await redirects.count(),2);
  assert.equal(await at('#ehpGuardPart').textContent(),'20,000');
  assert.equal(await at('#ehpGuardMultiplier').textContent(),'20×');
  assert.equal(await at('#ehpShieldMultiplier').textContent(),'—');
  assert.equal(await at('#ehpTotal').textContent(),'46,640');
  assert.equal(await at('.ehp-bypass').innerText(),'Ignore shields');
  await at('#ehpBypass').uncheck();
  assert.equal(await at('#ehpTotal').textContent(),'76,240');
  assert.equal(await at('#ehpShieldMultiplier').textContent(),'80×');
  await at('#ehpBypass').check();
  await at('#ehpRestore').click();
  assert.equal(await at('#ehpTotal').textContent(),'666');
  assert.equal(await redirects.count(),1);
  assert.equal(await redirects.inputValue(),'0');
  await at('#ehpApp [data-calc-back]').click();
  await at('#codexClockFormat').selectOption('h23');
  await at('[data-open-calculator="arbitrations"]').click();
  await at('#arbitrationsApp:not([aria-busy])').waitFor();
  await at('#arbColors').click();await at('#arbColorMode').selectOption('row');
  await at('#arbColorSave').click();await at('#arbColorDialog').waitFor({state:'hidden'});
  if(!await at('#arbFilters').evaluate(el=>el.open))await at('#arbFiltersLabel').click();
  await at('#arbConfig').selectOption('create');
  await at('#arbConfigName').fill('Recommended Basics');await at('#arbConfirmName').click();
  await at('#arbConfigError').filter({hasText:/already/i}).waitFor();
  await at('#arbConfigName').fill('Launch');await at('#arbConfigName').press('Enter');
  await at('#arbMatrix input').first().check();
  await at('#arbSaveConfig').click();
  assert.equal(await at('#arbConfig').inputValue(),'c:Launch');
  await at('#arbSearch').fill('level > 80');
  await at('#arbitrationsApp [data-calc-back]').click();
  await at('[data-open-calculator="weekly"]').click();
  await at('#weekly-check-natahgasa').check();
  await at('#weeklyApp [data-calc-back]').click();
  await at('[data-open-calculator="riven"]').click();
  await at('#saveSetupBtn').click();await at('#setupNameInput').fill('Crit > Damage');
  await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
    r.request().postDataJSON().prefs['riven-calculator-saved-setups-v1']?.includes('Crit > Damage')),
    at('#setupNameInput').press('Enter')]);
  await synced();
  await page.waitForURL(u=>u.searchParams.get('tool')==='riven');
  await page.reload();
  await at('#rivenApp:not([aria-busy])').waitFor();
  const stored=await at('body').evaluate(()=>Object.fromEntries(['codex-arbitrations-v1-palette','codex-arbitrations-v1',
    'codex-arbitrations-v1-configs','codex-calcs-weekly-tracker-v1','riven-calculator-saved-setups-v1'].map(k=>[k,JSON.parse(window.codexMemory.getItem(k))])));
  assert.equal(await at('#codexClockFormat').inputValue(),'h23','The saved account restores the clock format');
  assert.equal(stored['codex-arbitrations-v1-palette'].mode,'row');
  assert.equal(stored['codex-arbitrations-v1'].q,'level > 80');
  assert.equal(stored['codex-arbitrations-v1-configs'].active,'c:Launch');
  assert.equal(stored['codex-calcs-weekly-tracker-v1'].counts.natahgasa,1);
  assert.equal(stored['riven-calculator-saved-setups-v1'][0].name,'Crit > Damage');
  const key='codex-timezone-preference-v1';
  const writeZone=zone=>at('body').evaluate((_,[key,value])=>window.codexMemory.setItem(key,value),[key,zone]);
  const storedZone=()=>at('body').evaluate((_,key)=>window.codexMemory.getItem(key),key);
  // Force a startup exception without throwing an unrelated uncaught browser error.
  await page.route('**/tools/duplicate.js*',route=>route.fulfill({contentType:'text/javascript',
    body:"window.dispatchEvent(new ErrorEvent('error',{filename:document.currentScript.src}))"}),{times:1});
  await at('#rivenApp [data-calc-back]').click();
  await at('[data-open-calculator="duplicate"]').click();
  await at('[data-tool-retry="duplicate"]').click();
  await at('#duplicateApp:not([aria-busy]) #duplicateOptimalCC').filter({hasText:'%'}).waitFor();
  assert.equal(await page.locator('iframe[title="Unified Tools"]').count(),1);
  // Reject one edit during a delayed request, without blocking the next one.
  let release;
  const barrier=new Promise(resolve=>{release=resolve});
  await page.route(origin+'/api/save',async route=>{await barrier;await route.continue()},{times:1});
  await Promise.all([page.waitForRequest(origin+'/api/save'),writeZone('UTC')]);
  const rejected=await at('body').evaluate((_,key)=>{
    try{window.codexMemory.setItem(key,'?');return false}catch{return true}
  },key);
  assert(rejected);assert.equal(await storedZone(),'UTC');
  await Promise.all([page.waitForResponse(origin+'/api/save'),Promise.resolve().then(release)]);
  await page.locator('#status').filter({hasText:'Cannot sync this setting'}).waitFor();
  await writeZone('UTC');
  await synced();
  assert.equal(await storedZone(),'UTC','Undoing an invalid edit clears the sync warning');
  await Promise.all([page.waitForResponse(origin+'/api/save'),writeZone('Europe/Paris')]);
  await synced();
  // The server writes successfully but the reply is lost. Undoing the edit
  // before that reply must not show Synced or silently adopt the remote edit.
  let loseReply;
  const held=new Promise(resolve=>{loseReply=resolve});
  await page.route(origin+'/api/save',async route=>{await held;await route.continue()},{times:1});
  await Promise.all([page.waitForRequest(origin+'/api/save'),writeZone('UTC')]);
  await writeZone('Europe/Paris');
  await writeZone('?').then(()=>assert.fail('Expected validation to reject the edit'),()=>{});
  await page.locator('#status').filter({hasText:'Cannot sync this setting'}).waitFor();
  loseSaveReply=true;
  loseReply();
  await page.locator('#retry').waitFor();
  await writeZone('Europe/Paris');
  await page.locator('#retry').click();
  await page.locator('#status').filter({hasText:'Conflicting changes'}).waitFor();
  assert.equal(await storedZone(),'Europe/Paris');
  await page.route(origin+'/api/logout',route=>route.abort(),{times:1});
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#logout').click();
  await page.locator('#status').filter({hasText:'Still signed in. Retry sign-out.'}).waitFor();
  assert(await page.locator('#latest').isVisible());
  page.once('dialog',dialog=>dialog.accept());
  await Promise.all([page.waitForEvent('domcontentloaded'),page.locator('#latest').click()]);
  await page.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
  assert.equal(await storedZone(),'UTC');
  // Simulate another device committing a zone change just before this tab
  // saves its clock. An unrelated conflict still requires a separate review.
  const circuit='codex-circuit-mode-v1';
  const concurrentChange=changes=>page.route(origin+'/api/save',route=>{
    const {revision}=route.request().postDataJSON();
    const row=[...rows.values()].find(r=>r.revision===revision);
    Object.assign(row.preferences,changes);
    row.revision=crypto.randomUUID();
    return route.continue();
  },{times:1});
  const savedTime=value=>page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
    r.request().postDataJSON().prefs[key]===value);
  await concurrentChange({[key]:'Europe/Paris'});
  await Promise.all([savedTime('h23/Europe/Paris'),writeZone('h23/UTC')]);
  await synced();
  assert.equal(await storedZone(),'h23/Europe/Paris');
  await concurrentChange({[key]:'h23/Asia/Seoul',[circuit]:'normal'});
  await at('body').evaluate((_,{key,circuit})=>{
    codexMemory.setItem(key,'h12/Europe/Paris');
    codexMemory.setItem(circuit,'steel');
  },{key,circuit});
  await page.locator('#reviewEdits').click();
  await page.locator('#keepEdits:enabled').waitFor();
  assert.deepEqual(await page.locator('#editRows pre').allTextContents(),['steel','normal']);
  page.once('dialog',d=>d.accept());
  await page.locator('#keepEdits').click();
  await page.locator('#retry').waitFor();
  assert.equal(await storedZone(),'h12/Asia/Seoul');
  await Promise.all([savedTime('h12/Asia/Seoul'),page.locator('#retry').click()]);
  await synced();
  // Expire this disposable session. The draft stays hidden until the same
  // verified account signs back in. No storage or secrets cross the frame.
  await context.clearCookies();
  await writeZone('Asia/Tokyo');
  await page.locator('#recovery').waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  const checked=page.waitForResponse(r=>r.url()===origin+'/api/load'&&r.ok());
  const other=await open(context,random(),width===393?'google':'discord','/?tool=home');
  await checked;
  assert.notEqual(await other.frame.locator('body').evaluate((_,k)=>window.codexMemory.getItem(k),key),'Asia/Tokyo');
  assert(await page.locator('#recovery').isVisible());
  assert.equal(await page.locator('iframe').count(),0);
  await other.page.click('#logout');
  await other.page.locator('#google').waitFor();
  await other.page.close();
  assert(await page.locator('#recovery').isVisible());
  const restored=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
    r.request().postDataJSON().prefs[key]==='Asia/Tokyo');
  const again=await open(context,id,width===393?'discord':'google','/?tool=home');
  await restored;await synced();
  assert.equal(await storedZone(),'Asia/Tokyo');
  // Finish a successful startup read only after another tab signs out.
  // The logged-out tab must never mount the stale profile.
  const opening=await context.newPage();
  let sendOld;
  const waiting=new Promise(resolve=>{sendOld=resolve});
  await opening.route(origin+'/api/load',async route=>{
    await waiting;
    await route.fulfill({headers:{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true'},
      json:{owner:random(),binding:random(),revision:crypto.randomUUID(),prefs:{[key]:'Asia/Tokyo'}}});
  },{times:1});
  await Promise.all([opening.waitForRequest(origin+'/api/load'),opening.goto(pages+'?account=1',{waitUntil:'domcontentloaded'})]);
  // Make an unsaved edit after the other tab's sign-out warning check.
  let finishLogout;
  const loggingOut=new Promise(resolve=>{finishLogout=resolve});
  await again.page.route(origin+'/api/logout',async route=>{await loggingOut;await route.continue()},{times:1});
  await Promise.all([again.page.waitForRequest(origin+'/api/logout'),again.page.click('#logout')]);
  await page.route(origin+'/api/save',route=>route.abort(),{times:1});
  await writeZone('Europe/Berlin');
  await page.locator('#retry').waitFor();
  finishLogout();
  await again.page.locator('#google').waitFor();
  sendOld();
  await opening.locator('#google').waitFor();
  assert.equal(await opening.locator('iframe').count(),0);
  await opening.close();await again.page.close();
  await page.locator('#recovery').waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  const resumed=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
    r.request().postDataJSON().prefs[key]==='Europe/Berlin');
  const returned=await open(context,id,width===393?'discord':'google','/?tool=home');
  const {binding}=await (await resumed).json();await synced();
  assert.equal(await storedZone(),'Europe/Berlin');
  await returned.page.close();
  // An expired deletion request must also retire alerts, but never a guest's
  // subscription on the same browser. Use the fixture session and push sink.
  const own=width!==393,owner=own?'codex-alerts-'+createHash('sha256').update(binding).digest('hex'):'guest';
  const before=pushActions.length;
  await page.evaluate(record=>localStorage.setItem('codex-mission-push-v1',JSON.stringify(record)),{
    owner,token:random(),endpoint:'https://web.push.apple.com/synthetic-only',enabled:['bounties']});
  await context.clearCookies();
  await openAccount(page);await page.fill('#confirmDelete','DELETE');
  await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/delete'&&r.status()===401),page.click('#remove')]);
  await page.locator('#google').waitFor();
  assert.deepEqual(pushActions.slice(before).map(a=>a.op),own?['off']:[]);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-mission-push-v1'))?.owner),own?undefined:'guest');
  await page.close();
  console.log(width,'remount, deferred save validation and session recovery passed.');
  console.log(width,'provider return route, prediction, configuration, colors and saved build survived checks.');
}
// Serve another complete, hash-validated release on the same HTTPS origin.
// Count actual HTTPS origin hits, including traffic from the isolated frame.
function measure(label){
  const before=new Map(transfers),start=performance.now();
  return ()=>{
    const paths=[];
    for(const [file,count] of transfers){
      if(!/\.(?:js|css|html|woff2|svg|png)$/.test(file)||file==='sw.js'||file==='version.js')continue;
      for(let n=before.get(file)||0;n<count;n++)paths.push(file);
    }
    console.log('Upgrade measure',label,Math.round(performance.now()-start)+'ms',paths.length,'static transfers',paths.slice(0,6).join(', '));
    return paths;
  };
}
async function checkNative(context,mode,root,host){
    await checkDisplay(host,host.viewportSize());
    const box=root.locator('[data-desktop="bounties"]');
    await host.bringToFront();
    await context.grantPermissions(['notifications'],{origin:site});
    assert.equal(await host.evaluate(()=>Notification.permission),'granted');
    // Scroll the control fully into view within the signed-in mobile frame.
    await box.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await box.locator('label span').click();
    await box.locator('button:visible').waitFor();
    assert(await box.locator('input').isChecked());
    // Count the real selected synthesizer starts without replacing the player.
    // This also exercises the callback inside the opaque account frame.
    await root.locator('body').evaluate(()=>{
      window.codexTestToneStarts=0;
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){window.codexTestToneStarts++;return start.apply(this,args)};
      window.codexRestoreTestTone=()=>{OscillatorNode.prototype.start=start};
      const receive=window.codexDesktop.receive,events=[],clicks=[];
      window.codexTestPopupEvents=events;
      window.codexTestPopupClicks=clicks;
      const capture=event=>{
        const target=event.target.closest?.('.codex-alert-popup');
        const row={type:event.type,tag:event.target.tagName,id:event.target.id,
          class:event.target.getAttribute?.('class')?.slice(0,80),x:event.clientX,y:event.clientY,focused:document.hasFocus()};
        clicks.push(row);if(clicks.length>12)clicks.shift();
        if(target)queueMicrotask(()=>{row.hidden=target.hidden});
      };
      for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,capture,true);
      window.codexDesktop.receive=function(state){
        if(state.popup){events.push({tag:state.popup.tag,title:state.popup.title,body:state.popup.body});if(events.length>6)events.shift()}
        return receive(state);
      };
      window.codexRestoreTestPopup=()=>{
        window.codexDesktop.receive=receive;
        for(const type of ['pointerdown','pointerup','click'])document.removeEventListener(type,capture,true);
      };
    });
    if(root!==host)await host.evaluate(()=>{
      const events=[];window.codexTestHostClicks=events;
      const capture=e=>{events.push({type:e.type,tag:e.target.tagName,id:e.target.id,x:e.clientX,y:e.clientY});if(events.length>12)events.shift()};
      for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,capture,true);
      window.codexRestoreHostClicks=()=>{for(const type of ['pointerdown','pointerup','click'])document.removeEventListener(type,capture,true)};
    });
    const sound=root.locator('#btSound'),priorSound=await sound.inputValue();
    // Exercise both the isolated signed-in player and the guest path.
    await sound.evaluate(el=>{
      const proto=AudioBufferSourceNode.prototype,start=proto.start;
      window.clipSeconds=0;
      proto.start=function(...args){
        if(this.buffer?.length>1)window.clipSeconds=this.buffer.duration;
        return start.apply(this,args);
      };
      window.restoreClipSource=()=>{proto.start=start};
    });
    await sound.selectOption('ordis');
    await root.locator('#btPreview').click();
    assert(await sound.evaluate(()=>{window.restoreClipSource();return window.clipSeconds>2}));
    await sound.selectOption('orokin');
    const popup=root.locator('.codex-alert-popup');
    // The in-app popup appears before the native display request has
    // resolved. Observe that request without substituting a notification.
    await host.evaluate(()=>{
      const proto=ServiceWorkerRegistration.prototype,show=proto.showNotification;
      const calls=[];
      window.codexNativeTest={calls,restore(){proto.showNotification=show}};
      proto.showNotification=async function(title,options){
        if(options?.tag!=='codex-test-bounties')return show.call(this,title,options);
        const i=calls.push('pending')-1;
        try{await show.call(this,title,options);calls[i]='resolved'}
        catch(error){calls[i]='rejected';throw error}
      };
    });
    for(const [index,silent] of [false,false,true].entries()){
      const label=mode+' native test notification #'+(index+1);
      if(silent)await sound.selectOption('');
      const before=await root.locator('body').evaluate(()=>window.codexTestToneStarts);
      await box.locator('button').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await box.locator('button').click();
      await popup.waitFor();
      assert.equal(await popup.getAttribute('data-alert-scope'),'bounties');
      assert(await popup.getByText('Unified Tools · Test notification',{exact:true}).isVisible());
      assert(await popup.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1;
      }),'The alert popup must fit desktop and mobile viewports');
      const after=await root.locator('body').evaluate(()=>window.codexTestToneStarts);
      assert(silent?after===before:after>before,'Local Test respects the chosen cue or Silent');
      await waitForCheck(host,label,async({index,guest})=>{
        const {calls}=window.codexNativeTest;
        if(calls.length>index+1)throw Error('Duplicate native display request');
        if(calls[index]==='rejected')throw Error('Native display request rejected');
        if(calls[index]!=='resolved')return calls[index]||'no native display request';
        const reg=await navigator.serviceWorker.getRegistration();
        if(!reg?.active)return 'no active worker';
        const alerts=await reg.getNotifications({tag:'codex-test-bounties'});
        if(!alerts.length)return 'display resolved without a matching notification';
        if(alerts.length!==1)return 'expected a single matching notification';
        const [alert]=alerts;
        if(alert.renotify!==true||alert.silent!==true)return 'expected silent and renotify flags';
        if(alert.data?.guest!==guest||alert.data?.tool!=='bounties')return 'incorrect click destination';
        // Inspect the native surface, then clear this test's banner before
        // clicking the separate in-app popup in the same screen corner.
        alert.close();return true;
      },{arg:{index,guest:mode.startsWith('guest')}});
      // Notification.close() is asynchronous. Never reuse this tag while
      // the previous notification can still be returned or closed again.
      await waitForCheck(host,label+' dismissal',async()=>{
        const reg=await navigator.serviceWorker.getRegistration();
        if(!reg?.active)return 'no active worker';
        return (await reg.getNotifications({tag:'codex-test-bounties'})).length===0||'still visible';
      });
      // Native notification UI may move focus away from this browser page.
      // Return to the app before testing its real pointer interaction.
      await host.bringToFront();
      const close=popup.getByRole('button',{name:'Dismiss notification',exact:true});
      const bounds=await close.boundingBox();
      const hit=await host.evaluate(box=>{
        const frame=document.querySelector('iframe[title="Unified Tools"]');
        const r=frame?.getBoundingClientRect();
        return {bounds:box,frame:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,
          surfaceInert:document.querySelector('#surface')?.inert,
          modal:[...document.querySelectorAll('dialog:modal')].map(e=>e.id),
          atPoint:box?document.elementsFromPoint(box.x+box.width/2,box.y+box.height/2).slice(0,5).map(e=>({tag:e.tagName,id:e.id})):[]};
      },bounds);
      hit.inner=await close.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return {rect:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:[innerWidth,innerHeight],
          atPoint:document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).slice(0,5).map(e=>({tag:e.tagName,id:e.id,class:e.getAttribute('class')}))};
      });
      await close.click();
      try{await popup.waitFor({state:'hidden'})}
      catch(error){
        console.log('Popup dismissal',mode,silent,await popup.evaluate(el=>({hidden:el.hidden,
          title:el.querySelector('strong')?.textContent,body:el.querySelector('p')?.textContent,
          active:document.activeElement?.textContent?.slice(0,80),focused:document.hasFocus(),visibility:document.visibilityState,
          events:window.codexTestPopupEvents,clicks:window.codexTestPopupClicks})),
          await host.evaluate(()=>({focused:document.hasFocus(),visibility:document.visibilityState,clicks:window.codexTestHostClicks})),hit);
        console.log('Popup screenshot jpeg',(await host.screenshot({type:'jpeg',quality:50})).toString('base64'));
        throw error;
      }
    }
    await host.evaluate(()=>{window.codexNativeTest.restore();delete window.codexNativeTest});
    await sound.selectOption(priorSound);
    await root.locator('body').evaluate(()=>{
      window.codexRestoreTestTone();window.codexRestoreTestPopup();
      delete window.codexRestoreTestTone;delete window.codexTestToneStarts;
      delete window.codexRestoreTestPopup;delete window.codexTestPopupEvents;delete window.codexTestPopupClicks;
    });
    if(root!==host)await host.evaluate(()=>{window.codexRestoreHostClicks();delete window.codexRestoreHostClicks;delete window.codexTestHostClicks});
    await box.locator('input').click();
    await box.locator('button').waitFor({state:'hidden'});
    assert(!await box.locator('input').isChecked());
    await checkPush(mode,root,host);
    console.log('Native toggle and service worker notification passed',mode,host.viewportSize());
}
function mockPushRegistration(stub){
  if(parent!==window||!window.ServiceWorkerRegistration)return;
  // Push subscriptions belong to the service worker registration. Every tab
  // on this origin must observe the same synthetic subscription during sync.
  const key='fixture-push-active';
  const sub={endpoint:'https://web.push.apple.com/synthetic-only'+(stub?'-'+stub:''),
    toJSON:()=>({keys:{auth:'fixture',p256dh:'fixture'}}),
    unsubscribe:async()=>{localStorage.removeItem(key);return true}};
  const pushManager={
    getSubscription:async()=>localStorage.getItem(key)?sub:null,
    subscribe:async()=>{localStorage.setItem(key,'1');return sub}
  };
  Object.defineProperty(window,'PushManager',{value:class{},configurable:true});
  Object.defineProperty(ServiceWorkerRegistration.prototype,'pushManager',{configurable:true,value:pushManager});
  if(stub){
    window.Notification=class{static permission='granted'};
    navigator.serviceWorker.getRegistration=async()=>({active:{},pushManager});
  }
}
async function checkPush(mode,root,host){
  // Chrome's OS permission and service worker are real. No external push provider is contacted.
  const actions=pushActions;
  actions.length=0;
  console.log('Opening background alerts for',mode);
  const windows=host.context().pages().filter(tab=>tab.url().startsWith(pages));
  assert(windows.includes(host));
  await Promise.all(windows.map(tab=>tab.evaluate(mockPushRegistration,false)));
  const panel=root.locator('[data-push="bounties"]');
  const click=async locator=>{
    await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await locator.click();
  };
  await click(panel.locator(':scope > summary'));
  if((await host.viewportSize())?.width<=620){
    await click(panel.getByText('Mobile alert setup',{exact:true}));
    assert(await panel.getByText(/Android: use the browser menu/).isVisible());
  }
  await host.evaluate(()=>{
    const manager=ServiceWorkerRegistration.prototype.pushManager,subscribe=manager.subscribe;
    const waiting=new Promise(resolve=>{window.finishPushSetup=resolve});
    manager.subscribe=async()=>{await waiting;manager.subscribe=subscribe;return subscribe()};
  });
  await click(panel.getByRole('button',{name:'Enable on this device'}));
  const busy=panel.getByRole('button',{name:'Enabling…'});
  await busy.waitFor();
  assert(await busy.isDisabled());
  assert.equal(await busy.getAttribute('aria-busy'),'true');
  await panel.getByText('Registering this device…',{exact:true}).waitFor();
  assert(!actions.some(a=>a.op==='save'));
  await host.evaluate(()=>{window.finishPushSetup();delete window.finishPushSetup});
  try{await panel.getByText('Disable for this tracker').waitFor({timeout:10000})}
  catch(error){console.log('Push controls',await panel.innerText(),actions.map(a=>a.op));throw error}
  const save=actions.find(a=>a.op==='save');
  assert.equal(save.guest,mode.startsWith('guest'));
  assert.deepEqual(Object.keys(save.filters),['bounties']);
  assert.deepEqual(save.quiet,[0,0],'Legacy Workers receive the neutral compatibility value');
  assert.equal(save.zone,'UTC');
  assert(!('owner' in save)&&!('credentials' in save));
  assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  assert.equal(await root.locator('[data-push-quiet],.mission-push input[type="time"]').count(),0);
  assert.equal(await panel.getByRole('button',{name:/quiet hours/i}).count(),0);
  assert.equal((await panel.innerText()).includes('reopen Unified Tools on this device'),!save.guest);
  // Keep the confirmed digest to exercise the legacy-record override in both
  // modes. A routine sync must clear the old range without another opt-in.
  try{await panel.locator(':scope > summary').filter({hasText:/On$/}).waitFor()}
  catch(error){console.log('Enrollment sync',mode,await panel.locator(':scope > summary').innerText(),actions.map(a=>a.op));throw error}
  const saves=actions.filter(a=>a.op==='save').length;
  await host.evaluate(()=>{
    const key='codex-mission-push-v1',record=JSON.parse(localStorage.getItem(key));
    if('quiet' in record)throw Error('A new registration retained retired settings');
    localStorage.setItem(key,JSON.stringify({...record,quiet:[240,0]}));
  });
  await root.locator('body').evaluate(()=>window.codexPushControls.changed());
  await host.waitForFunction(()=>{
    const record=JSON.parse(localStorage.getItem('codex-mission-push-v1'));
    return record&&!('quiet' in record)&&!record.unconfirmed;
  });
  const updated=actions.filter(a=>a.op==='save');
  assert.equal(updated.length,saves+1);
  assert.deepEqual(updated.at(-1),save);
  await click(panel.getByRole('button',{name:'Test notification'}));
  await panel.getByText('Test sent.',{exact:false}).waitFor();
  await click(panel.getByRole('button',{name:'Lock-screen test (15 s)'}));
  await panel.getByText('Test queued.',{exact:false}).waitFor();
  assert.equal(actions.filter(a=>a.op==='test'&&a.delay===15).length,1);
  // Provider failures must cross the same private channel as the happy path.
  // A temporary rejection keeps enrollment; a dead subscription requires opt-in.
  try{
    pushFailure={status:502,code:'vapid',reason:'BadJwtToken'};
    await click(panel.getByRole('button',{name:'Test notification'}));
    await panel.getByText(/BadJwtToken/).waitFor();
    assert(await panel.getByText('Disable for this tracker').isVisible());
    assert.equal(actions.filter(a=>a.op==='test').length,3,'No automatic notification retry');
    pushFailure={status:429,code:'limit',reason:'delivery',retryAfter:3600};
    await click(panel.getByRole('button',{name:'Lock-screen test (15 s)'}));
    await panel.getByText(/daily delivery limit/).waitFor();
    assert(await panel.getByText(/Try again after/).isVisible(),'Show the actual retry time in both modes');
    assert(await panel.getByText('Disable for this tracker').isVisible(),'A temporary limit preserves enrollment');
    assert.equal(actions.filter(a=>a.op==='test').length,4,'A limit never triggers another test');
    pushFailure={status:410,code:'subscription'};
    await click(panel.getByRole('button',{name:'Test notification'}));
    await panel.getByText('Enable on this device').waitFor();
    assert(await host.evaluate(()=>!localStorage.getItem('codex-mission-push-v1')));
    assert.equal(actions.filter(a=>a.op==='test').length,5);
  }finally{pushFailure=undefined}
  await click(panel.getByRole('button',{name:'Enable on this device'}));
  await panel.getByText('Disable for this tracker').waitFor();
  await click(panel.getByRole('button',{name:'Stop all push alerts'}));
  try{await panel.getByText('Enable on this device').waitFor()}
  catch(error){console.log('After stop',await panel.innerText(),actions.map(a=>a.op));throw error}
  assert.equal(actions.filter(a=>a.op==='test').length,5);
  assert.equal(actions.filter(a=>a.op==='off').length,1);
  assert(await host.evaluate(()=>!localStorage.getItem('codex-mission-push-v1')));
  const desktop=root.locator('[data-desktop="bounties"]');
  await click(desktop.locator('input'));
  await desktop.locator('button:visible').waitFor();
  await click(panel.getByRole('button',{name:'Enable on this device'}));
  await panel.locator(':scope > summary').filter({hasText:/On$/}).waitFor();
  assert.equal(await panel.locator('[data-retire-alerts]').count(),0);
  assert.equal(await panel.getByText('Using both sites?',{exact:true}).count(),0);
  assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  await click(panel.getByRole('button',{name:'Disable for this tracker'}));
  await panel.getByText('Enable on this device').waitFor();
  assert(await desktop.locator('input').isChecked());
  await click(desktop.locator('input'));
  await desktop.locator('button').waitFor({state:'hidden'});
  assert(!await desktop.locator('input').isChecked());
  assert.equal(actions.filter(a=>a.op==='off').length,2);
  assert(await host.evaluate(()=>!localStorage.getItem('codex-mission-push-v1')&&!localStorage.getItem('fixture-push-active')));
  console.log('Push progress, test failures, recovery and independent opt-outs passed',mode);
}
async function checkDeviceReturn(size){
  // Independent browser contexts share only the account. No cross-tab message
  // or device storage can deliver this edit to the already open calculator.
  const source=await setup(size),target=await setup(size),id=random();
  try{
    await source.addInitScript(mockPushRegistration,'a');
    await target.addInitScript(mockPushRegistration,'b');
    const a=await open(source,id,'google','/?tool=arbitrations');
    const b=await open(target,id,'google','/?tool=arbitrations');
    await checkDisplay(b.page,size);
    const panel=b.frame.locator('[data-push="arbitrations"]');
    const pushSave=req=>req.url()===origin+'/v1'&&req.method()==='POST'&&req.postDataJSON().op==='save';
    const read=req=>req.url()===origin+'/api/load'&&req.method()==='POST';
    async function enroll({page,frame}){
      await page.bringToFront();
      const controls=frame.locator('[data-push="arbitrations"]');
      await controls.locator(':scope > summary').press('Enter');
      const [enabled]=await Promise.all([page.waitForResponse(r=>r.ok()&&pushSave(r.request())),
        controls.getByRole('button',{name:'Enable on this device'}).press('Enter')]);
      await controls.locator(':scope > summary').filter({hasText:/On$/}).waitFor();
      return enabled.request().postDataJSON();
    }
    const before=await enroll(b);
    assert.equal(before.guest,false);
    assert.deepEqual(before.filters,{arbitrations:[]});
    const warm=await b.page.evaluateHandle(()=>document);
    let reads=0,writes=0,navigations=0;
    b.page.on('request',req=>{
      if(read(req))reads++;
      if(pushSave(req))writes++;
      if(req.isNavigationRequest()&&req.frame()===b.page.mainFrame())navigations++;
    });
    // Headless Chromium can keep background windows visible. Model an actual
    // hide/return pair while keeping the original document and account alive.
    await b.page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await a.page.bringToFront();
    const favorite=a.frame.locator('#arbFavorite');
    await favorite.fill('Cerberus');
    await Promise.all([a.page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
      r.request().postDataJSON().prefs['codex-arbitrations-v1']?.includes('SolNode43')),favorite.press('Enter')]);
    const independent=await enroll(a);
    assert.notEqual(independent.endpoint,before.endpoint);
    assert.notEqual(independent.token,before.token);
    assert.deepEqual(independent.filters,{arbitrations:['SolNode43']});
    assert.equal(await b.frame.locator('#arbNext b').filter({hasText:'Cerberus'}).count(),0);
    const [updated]=await Promise.all([
      b.page.waitForResponse(r=>r.ok()&&pushSave(r.request())&&r.request().postDataJSON().filters.arbitrations?.includes('SolNode43'),{timeout:15000}),
      b.page.waitForResponse(r=>r.ok()&&read(r.request()),{timeout:15000}),
      b.page.bringToFront().then(()=>b.page.evaluate(()=>{
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
      }))
    ]);
    assert.deepEqual(updated.request().postDataJSON(),{...before,filters:{arbitrations:['SolNode43']}});
    await b.frame.locator('#arbNext b').filter({hasText:'Cerberus'}).waitFor();
    await panel.locator(':scope > summary').filter({hasText:/On$/}).waitFor();
    assert(await warm.evaluate(doc=>doc===document&&performance.now()<120000),'Expected a warm return inside two minutes');
    assert.deepEqual({reads,writes,navigations},{reads:1,writes:1,navigations:0},'One foreground refresh without a new login');
    // A confirmed expiry must retire only the returning device's subscription.
    const start=pushActions.length;
    await target.clearCookies();
    await Promise.all([b.page.waitForResponse(r=>read(r.request())&&r.status()===401),
      b.page.evaluate(()=>window.dispatchEvent(new Event('online')))]);
    await b.page.locator('#google').waitFor();
    assert.equal(await b.page.locator('iframe').count(),0);
    assert.deepEqual(pushActions.slice(start).filter(op=>op.op==='off'),[{op:'off',token:before.token,endpoint:before.endpoint}]);
    assert(await b.page.evaluate(()=>!localStorage.getItem('codex-mission-push-v1')&&!localStorage.getItem('fixture-push-active')));
    assert(await a.page.evaluate(token=>localStorage.getItem('fixture-push-active')==='1'&&
      JSON.parse(localStorage.getItem('codex-mission-push-v1'))?.token===token,independent.token));
    assert(await a.frame.locator('#arbNext b').filter({hasText:'Cerberus'}).isVisible());
    console.log('Warm return synced Cerberus alerts. Session expiry retired only the returning device.',size);
  }finally{await target.close();await source.close()}
}
let upgradePhase='setup',upgradePhaseStarted=0,upgradeDeadline;
const upgradeProgress=()=>({phase:upgradePhase,elapsed:upgradePhaseStarted?Date.now()-upgradePhaseStarted:0,
  worker:transfers.get('sw.js')||0,version:transfers.get('version.js')||0,
  validation:transfers.get('worker validation import')||0});
async function upgradeStep(name,action,state){
  upgradePhase=name;upgradePhaseStarted=Date.now();
  console.log('Upgrade phase started',upgradeProgress(),state());
  let timer;
  try{
    const result=await Promise.race([Promise.resolve().then(action),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Upgrade phase '+name+' exceeded 15s')),15000);
    })]);
    console.log('Upgrade phase passed',upgradeProgress(),state());return result;
  }catch(error){console.error('Upgrade phase failed',upgradeProgress(),state());throw error}
  finally{clearTimeout(timer)}
}
function waitForIdleWorker(page){
  return waitForCheck(page,'Idle service worker',async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    if(reg?.active?.state!=='activated')return 'active worker '+(reg?.active?.state||'missing');
    if(reg.installing||reg.waiting)return 'pending worker '+(reg.installing||reg.waiting).state;
    return true;
  });
}
async function checkUpgrade(context,page,frame,viewport){
  upgradePhase='guest setup';upgradePhaseStarted=Date.now();
  const guest=await context.newPage(),later=await context.newPage();
  // Keep the original mixed mobile/desktop update. In the UHD run all tabs stay at 4K.
  const guestSize=viewport.width===phone.width?desktopSize:viewport;
  if(guestSize!==viewport)await guest.setViewportSize(guestSize);
  for(const tab of [guest,later]){
    await tab.goto(pages+'?guest=1&tool=portau');
    await checkDisplay(tab,tab===guest?guestSize:viewport);
    await tab.locator('#ptSolo').waitFor();
    assert(await tab.locator('#pwaUpdateNotice').isHidden());
  }
  const version=tab=>tab.locator('meta[name="riven-version"]').getAttribute('content');
  assert(await page.locator('#pwaUpdateNotice').isHidden());
  assert(await frame.locator('#pwaUpdateNotice').isHidden());
  const probe=await context.newPage();
  await probe.goto(pages+'?guest=1&tool=bounties',{waitUntil:'commit'});
  await probe.locator('#bountiesApp:not([aria-busy])').waitFor();
  await checkDisplay(probe,viewport);
  for(const id of ['shareWelcomeClose','accountTipClose']){
    const close=probe.locator('#'+id);
    if(await close.isVisible())await close.click();
  }
  upgradePhase='native guest probe';upgradePhaseStarted=Date.now();
  await checkNative(context,'guest-probe',probe,probe);
  const state=()=>({probeClosed:probe.isClosed(),guestClosed:guest.isClosed(),pages:context.pages().length,
    connected:context.browser()?.isConnected()??null});
  // Keep the initiating probe alive until a full update resolves and its
  // registration is idle. The guest still verifies this again after close.
  const probeRegistration=await upgradeStep('probe service worker ready',()=>probe.evaluateHandle(()=>navigator.serviceWorker.ready),state);
  await upgradeStep('probe service worker update',()=>probeRegistration.evaluate(async reg=>{await reg.update()}),state);
  await upgradeStep('release probe worker handle',()=>probeRegistration.dispose(),state);
  await upgradeStep('probe idle registration',()=>waitForIdleWorker(probe),state);
  await upgradeStep('close guest probe',()=>probe.close(),state);
  // Finish startup update jobs before publishing new fixture bytes. Otherwise
  // an old worker manifest can import the new version and fail installation.
  await upgradeStep('focus guest',()=>guest.bringToFront(),state);
  const registration=await upgradeStep('service worker ready',()=>guest.evaluateHandle(()=>navigator.serviceWorker.ready),state);
  await upgradeStep('service worker update',()=>registration.evaluate(async reg=>{await reg.update()}),state);
  await upgradeStep('release worker handle',()=>registration.dispose(),state);
  upgradePhase='idle registration';upgradePhaseStarted=Date.now();
  await waitForIdleWorker(guest);
  const oldURL=page.url();
  const parts=original.split('.');
  parts[2]=String(Number(parts[2])+1);
  const install=measure('install');
  upgradePhase='publish update';upgradePhaseStarted=Date.now();
  upgrade=parts.join('.');
  const visible=tab=>tab.locator('#pwaUpdateNotice').filter({hasText:upgrade}).waitFor({timeout:30000});
  const check=guest.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
  await Promise.all([check,...[page,guest,later].map(visible)]);
  for(const tab of [page,guest,later]){
    assert.equal(await version(tab),original);
    assert(await tab.locator('#pwaUpdateNotice').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return rect.width>0&&rect.left>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight;
    }));
  }
  install();
  await later.locator('#pwaUpdateLater').click();
  assert(await later.locator('#pwaUpdateNotice').isHidden());
  console.log('New release prompted signed-in and guest tabs. Later affected only its tab.',viewport,guestSize);
  const saveURL=origin+'/api/save';
  pauseSave=true;
  await frame.locator('body').evaluate(()=>window.codexMemory.setItem('codex-timezone-preference-v1','Europe/Paris'));
  await page.locator('#status').filter({hasText:/Saving|Sync paused/}).waitFor();
  await page.locator('#pwaUpdateNow').click();
  await page.locator('#pwaUpdateMessage').filter({hasText:/Finish syncing/}).waitFor();
  assert.equal(await version(page),original);
  assert(await page.evaluate(async()=>!!(await navigator.serviceWorker.ready).waiting));
  // A new launch should open the published release without a second click.
  // The older tabs, including the one with unsynced work, remain in place.
  const launches=[];
  for(const mode of ['guest','account']){
    const launch=await context.newPage();
    const failedAssets=[];
    launch.on('requestfailed',request=>{
      const url=new URL(request.url());
      if(url.origin===site&&/\.(js|css)$/.test(url.pathname))failedAssets.push(url.pathname);
    });
    const timing=measure('fresh launch '+mode);
    await launch.goto(pages+'?'+mode+'=1&tool=portau',{waitUntil:'domcontentloaded'});
    await checkDisplay(launch,viewport);
    const content=mode==='guest'?launch:launch.frameLocator('iframe[title="Unified Tools"]');
    await content.locator('#ptSolo').waitFor();
    assert.deepEqual(failedAssets,[],'Update activation must not interrupt startup assets');
    assert.equal(await version(launch),upgrade);
    assert(await launch.locator('#pwaUpdateNotice').isHidden());
    assert.equal(await version(page),original);
    assert.equal(await version(later),original);
    if(mode==='guest'){
      // Wait for the new controller itself to answer. During skipWaiting
      // registration.active can still point to the previous activated worker.
      await waitForCheck(launch,'Guest controller v'+upgrade,async version=>{
        // Don't keep waking the retiring controller during the handoff.
        if((await navigator.serviceWorker.getRegistration())?.waiting)return 'waiting for activation';
        const worker=navigator.serviceWorker.controller;
        async function diagnostic(reply){
          const reg=await navigator.serviceWorker.getRegistration();
          return JSON.stringify({reply,controller:worker?.state||'missing',sameController:worker===navigator.serviceWorker.controller,
            active:reg?.active?.state||null,waiting:reg?.waiting?.state||null,installing:reg?.installing?.state||null,
            launchReady:window.codexLaunchReady??null,meta:document.querySelector('meta[name="riven-version"]')?.content});
        }
        if(worker?.state!=='activated')return diagnostic('not activated');
        const channel=new MessageChannel();
        return new Promise(resolve=>{
          const timer=setTimeout(()=>finish(diagnostic('no version reply')),500);
          function finish(ok){clearTimeout(timer);channel.port1.close();resolve(ok)}
          channel.port1.onmessage=e=>finish(e.data?.version==='v'+version&&worker===navigator.serviceWorker.controller
            ?true:diagnostic(e.data?.version??'missing version'));
          worker.postMessage({type:'GET_VERSION'},[channel.port2]);
        });
      },{arg:upgrade});
    }
    const requested=timing();
    if(mode==='guest')assert(!requested.some(path=>path.startsWith('tools/')||path.endsWith('.css')||path==='js/generated-home.js'));
    launches.push(launch);
  }
  for(const tab of launches)await tab.close();
  console.log('Fresh guest and signed-in launches used the new release without reloading existing work.');
  await page.bringToFront();
  await page.locator('#pwaUpdateNow:enabled').waitFor({timeout:12000});
  console.log('Signed-in tab ready to retry its pending save.');
  const signed=measure('signed-in refresh with sync');
  const trace=f=>console.log('Upgrade navigation',f===page.mainFrame()?'shell':'frame',f.url().split('?')[0].split('#')[0]);
  page.on('framenavigated',trace);
  page.on('crash',()=>console.error('Upgrade renderer crash'));
  page.on('dialog',async d=>{console.error('Unexpected upgrade modal',d.type());await d.dismiss()});
  const navigation=page.waitForEvent('domcontentloaded',{timeout:15000});
  pauseSave=false;
  await Promise.all([page.waitForResponse(r=>r.url()===saveURL&&r.ok(),{timeout:15000}),page.locator('#pwaUpdateNow').click({timeout:12000})]);
  console.log('Signed-in update save acknowledged.');
  await navigation;
  console.log('Navigation committed.');
  console.log('Signed-in upgrade document ready',await version(page));
  await page.locator('meta[name="riven-version"][content="'+upgrade+'"]').waitFor({state:'attached',timeout:10000});
  await frame.locator('#loadoutApp:not([aria-busy])').waitFor({timeout:12000});
  console.log('Upgraded frame ready.');
  page.off('framenavigated',trace);
  assert(!signed().some(path=>path.startsWith('tools/')||path.endsWith('.css')||path==='js/generated-home.js'));
  assert.equal(page.url(),oldURL);
  assert.equal(await frame.locator('body').evaluate(()=>window.codexMemory.getItem('codex-timezone-preference-v1')),'Europe/Paris');
  assert(await page.locator('#pwaUpdateNotice').isHidden());
  console.log('Refresh paused on a failed save and reopened the same signed-in tool with synced edits after retry.');
  assert.equal(await version(guest),original);
  assert(await guest.locator('#pwaUpdateNotice').isVisible());
  assert(await later.locator('#pwaUpdateNotice').isHidden());
  const warm=measure('guest refresh');
  await guest.locator('#pwaUpdateNow').click();
  await guest.locator('meta[name="riven-version"][content="'+upgrade+'"]').waitFor({state:'attached',timeout:10000});
  await guest.locator('#ptSolo').waitFor();
  assert(await guest.locator('#pwaUpdateNotice').isHidden());
  assert.equal(await guest.locator('#desk').count(),0);
  assert.equal(await version(later),original);
  assert(!warm().some(path=>path.startsWith('tools/')||path.endsWith('.css')||path==='js/generated-home.js'));
  for(const [mode,root,from] of [['guest',guest,'portau'],['signed-in',frame,'loadout']]){
    await root.locator('#'+from+'App [data-calc-back]').click();
    if(mode==='guest')for(const id of ['shareWelcomeClose','accountTipClose']){
      const close=guest.locator('#'+id);
      if(await close.isVisible())await close.click();
    }
    for(const pass of ['first','repeat']){
      const done=measure(mode+' '+pass+' Bounties');
      await root.locator('[data-open-calculator="bounties"]').click();
      await root.locator('#bountiesApp:not([aria-busy])').waitFor();
      const fetched=done();
      assert.deepEqual(fetched.filter(path=>path.endsWith('.js')||path.endsWith('.css')),[],
        mode+' used the network to open a cached tool');
      if(pass==='first')await root.locator('#bountiesApp [data-calc-back]').click();
    }
    await checkNative(context,mode,root,mode==='guest'?guest:page);
  }
  await later.close();await guest.close();
  console.log('Old guest tab accepted the already active release. The deferred tab was not reloaded.');
}
// Use a real temporary browser profile. Closing a tab alone doesn't exercise cookie persistence.
async function checkRestart(viewport){
  const profile=mkdtempSync(join(tmpdir(),'codex-restart-'));
  let ctx;
  async function restart(){
    await ctx?.close();
    ctx=await chromium.launchPersistentContext(profile,{args,viewport,screen:viewport});
    await setup(viewport,ctx);
  }
  try{
    await restart();
    const first=await open(ctx,random(),'google','/?tool=home');
    await checkDisplay(first.page,viewport);
    await first.frame.locator('#calculatorHome').waitFor();
    const cookie=(await ctx.cookies()).find(c=>c.name==='__Host-codex-pages');
    assert(cookie?.secure&&cookie.httpOnly);
    const remaining=cookie.expires-Date.now()/1000;
    assert(remaining>399*86400&&remaining<=400*86400+1,'Expected a 400-day remembered sign-in');
    await restart();
    const resumed=await open(ctx,null,'google','/?tool=portau');
    await checkDisplay(resumed.page,viewport);
    await resumed.frame.locator('#ptSolo').waitFor();
    console.log('Remembered sign-in restored Portau after restarting Chromium.');
    await ctx.route('**/js/generated-bridge.js*',r=>r.abort(),{times:1});
    await resumed.page.reload();
    await resumed.page.locator('iframe[title="Unified Tools"][src*="_release_check="]:not([aria-busy])').waitFor();
    await resumed.frame.locator('#ptSolo').waitFor();
    console.log('Retried a dropped account bridge download.');
    // Simulate the previous release's handshake without intercepting navigations
    // (the browser needs to retain the frame's private fragment).
    await ctx.route('**/js/generated-bridge.js*',route=>route.fulfill({
      contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},
      body:asset('js/generated-bridge.js').toString().replace(/postMessage\(\{nonce,version(?:,stage)?\}/,'postMessage({nonce}')
    }),{times:1});
    await resumed.page.reload();
    await resumed.page.locator('iframe[title="Unified Tools"][src*="_release_check="]:not([aria-busy])').waitFor();
    await resumed.frame.locator('#ptSolo').waitFor();
    console.log('Discarded a stale frame and resumed with the current calculator.');
    assert((await ctx.cookies()).some(c=>c.name===cookie.name&&c.value===cookie.value));
    await resumed.page.click('#logout');
    await resumed.page.locator('#google').waitFor();
    await restart();
    const guest=await ctx.newPage();
    await guest.goto(pages+'?tool=home');
    await checkDisplay(guest,viewport);
    await guest.locator('#calculatorHome').waitFor();
    assert.equal(await guest.locator('#desk').count(),0);
    assert.equal((await ctx.cookies()).some(c=>c.name===cookie.name),false);
    assert.equal(await guest.evaluate(()=>localStorage.getItem('codex-account-enabled-v1')),null);
    console.log('Remembered sign-in survived a full browser restart. Manual logout survived the next restart.',viewport);
  }finally{
    await ctx?.close();
    rmSync(profile,{recursive:true,force:true});
  }
}
async function checkProfiles(size){
  // Each display starts with an empty account fixture, including the registration count.
  ({env,rows,authorize}=fake());
  Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination});
  const first=random();
  const desktop=await setup(size);
  const mobile=await setup({width:375,height:780});
  // Exercise the installed iOS sizing branch with the normal browser fixture.
  await mobile.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
  const a=await open(desktop,first);
  await checkDisplay(a.page,size);
  await home(a.frame);
  await checkStartup(desktop,size.width);
  await a.frame.locator('#versionBtn').click();
  await a.frame.locator('#vcn').filter({hasText:'123,456'}).waitFor();
  await a.frame.locator('#ac').waitFor({state:'visible'});
  assert.equal(await a.frame.locator('#ac b').innerText(),'1');
  await a.frame.locator('#versionClose').click();
  await a.frame.locator('#tb').click();
  await a.frame.locator('#tl [data-k="gold"]').click();
  await Promise.all([
    a.page.waitForResponse(r=>r.url()===origin+'/api/save' && r.ok() &&
      r.request().postDataJSON().prefs['codex-tools-default-page-v1']==='weekly'),
    a.frame.locator('[data-default-tool="weekly"]').check()
  ]);
  await a.page.waitForFunction(()=>document.querySelector('#status').textContent==='Synced');
  assert.equal([...rows.values()][0].preferences['rc-pal'],'gold');
  const b=await open(mobile,first);
  await checkStartup(mobile,375);
  await b.frame.locator('#weeklyApp').waitFor({state:'visible'});
  assert.equal(await b.page.locator('html').getAttribute('data-ios-standalone'),'1');
  assert.equal(await b.page.locator('meta[name="theme-color"]').getAttribute('content'),'#14110a');
  assert.equal(await b.page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').count(),0);
  assert.equal(await a.page.locator('html').getAttribute('data-ios-standalone'),null);
  await b.frame.locator('#weeklyApp [data-calc-back]').click();
  // Exercise notched phones without scrolling the outer wrapper into view.
  // Chromium has no physical cutout; inject the same CSS safe-area values.
  for(const [width,height,top,right,bottom,left] of [
    [320,568,20,0,0,0],[360,640,24,0,0,0],[375,780,47,0,34,0],[393,852,59,0,34,0],[430,932,62,0,34,0],[844,390,0,47,21,47],[768,1024,24,0,20,0]
  ]){
    await b.page.setViewportSize({width,height});
    await b.page.evaluate(({top,right,bottom,left})=>{
      for(const [edge,n] of Object.entries({top,right,bottom,left}))
        document.documentElement.style.setProperty('--safe-'+edge,n+'px');
      window.scrollTo(0,100);
      window.dispatchEvent(new Event('resize'));
    },{top,right,bottom,left});
    await b.frame.locator('html[data-account-frame][style*="--codex-parent-bottom: '+bottom+'px"]').waitFor({state:'attached'});
    const layout=await b.page.evaluate(({top,right,bottom,left})=>{
      const surface=document.querySelector('#surface').getBoundingClientRect();
      const hit=id=>{
        const el=document.getElementById(id),r=el.getBoundingClientRect();
        return r.top>=top&&r.left>=left&&r.right<=innerWidth-right&&r.bottom<=innerHeight-bottom&&
          r.height>=38&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      };
      return hit('openInbox')&&hit('logout')&&scrollY===0&&surface.height>0&&Math.abs(surface.bottom-innerHeight)<=1&&
        Math.abs(document.querySelector('#desk').getBoundingClientRect().height-innerHeight)<=1;
    },{top,right,bottom,left});
    assert(layout,'Account controls must stay in the safe viewport: '+width+'x'+height);
    assert(await b.frame.locator('html').evaluate((root,{top,bottom,width,height})=>{
      root.style.setProperty('--codex-device-top',top+'px');
      root.style.setProperty('--codex-device-bottom',bottom+'px');
      scrollTo(0,0);
      const style=getComputedStyle(root),bar=document.querySelector('#calculatorHome .calc-topline');
      const good=parseFloat(style.paddingTop)===0&&parseFloat(style.paddingBottom)===bottom&&
        style.backgroundColor===getComputedStyle(document.body).backgroundColor&&root.scrollWidth<=innerWidth+2&&
        ((width>620&&height>500)||bar.getBoundingClientRect().top<=26);
      root.style.removeProperty('--codex-device-top');root.style.removeProperty('--codex-device-bottom');
      return good;
    },{top,bottom,width,height}),'Safe area is applied only once and hub stays compact');
    const rect=await b.page.locator('#openInbox').boundingBox();
    await b.page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
    await b.page.locator('#shareDialog').waitFor({state:'visible'});
    assert(await b.page.locator('#shareDialog').evaluate((el,{top,right,bottom,left})=>{
      const r=el.getBoundingClientRect();
      return r.top>=top&&r.left>=left&&r.right<=innerWidth-right&&r.bottom<=innerHeight-bottom;
    },{top,right,bottom,left}));
    if(await b.page.locator('#accountTab').isVisible())await b.page.click('#accountTab');
    await b.page.locator('#cancelDelete').click();
  }
  await b.page.evaluate(()=>{for(const edge of ['top','right','bottom','left'])document.documentElement.style.removeProperty('--safe-'+edge);window.dispatchEvent(new Event('resize'))});
  await b.page.setViewportSize({width:375,height:780});
  console.log('Account controls and dialog remain tappable inside portrait and landscape safe areas.');
  assert.equal(await b.frame.locator('html').getAttribute('data-pal'),'gold');
  console.log('Desktop to mobile theme and default page restored, opaque frame denied API access.');
  await b.frame.locator('#versionBtn').click();
  await b.frame.locator('#vcn').filter({hasText:'123,456'}).waitFor();
  await b.frame.locator('#versionClose').click();
  console.log('Public visit count loaded in signed-in desktop and mobile without frame CORS access.');
  await b.frame.locator('#tb').click();
  await Promise.all([
    b.page.waitForResponse(r=>r.url()===origin+'/api/save' && r.ok() &&
      r.request().postDataJSON().prefs['rc-pal']==='red'),
    b.frame.locator('#tl [data-k="red"]').click()
  ]);
  await b.page.waitForFunction(()=>document.querySelector('#status').textContent==='Synced');
  assert.equal([...rows.values()][0].preferences['rc-pal'],'red');
  assert.equal(await b.page.locator('meta[name="theme-color"]').getAttribute('content'),'#120708');
  assert.equal(await b.page.locator('#surface').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(18, 7, 8)');
  await a.frame.locator('#tb').click();
  await a.frame.locator('#tl [data-k="corpus"]').click();
  await a.page.waitForFunction(()=>document.querySelector('#status').textContent==='Conflicting changes');
  assert.equal([...rows.values()][0].preferences['rc-pal'],'red');
  console.log('Conflicting edits left the newer remote setting intact.');
  a.page.once('dialog',dialog=>dialog.accept());
  await a.page.locator('#latest').click();
  await a.frame.locator('#weeklyApp').waitFor({state:'visible'});
  assert.equal(await a.frame.locator('html').getAttribute('data-pal'),'red');
  const other=await open(desktop);
  await a.page.click('#logout');
  await a.page.waitForSelector('#google');
  await other.page.waitForSelector('#google');
  assert.equal(await a.page.locator('iframe').count(),0);
  assert.equal((await desktop.cookies()).length,0);
  const fresh=await open(desktop,random(),'discord');
  assert.notEqual(await fresh.frame.locator('html').getAttribute('data-pal'),'red');
  await fresh.frame.locator('#dashGotIt').waitFor({state:'visible'});
  console.log('Sign-out cleared both tabs. Second user received a fresh dashboard.');
  await home(fresh.frame);
  const cors={'Access-Control-Allow-Origin':'*'};
  const expired={id:'old',node:'Old (Mars)',missionType:'Capture',tier:'Lith',isHard:false,isStorm:false,
    activation:new Date(Date.now()-90000).toISOString(),expiry:new Date(Date.now()-60000).toISOString()};
  await fresh.page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({json:[expired],headers:cors}));
  let backupOnline=false;
  await fresh.page.route(origin+'/api/rotations',r=>!backupOnline?r.abort():r.fulfill({headers:cors,json:{time:Date.now(),
    fissures:[{...expired,id:'active',node:'Hepit (Void)',expiry:new Date(Date.now()+900000).toISOString()}],
    syndicateMissions:[{id:'CetusSyndicate',expiry:new Date(Date.now()+900000).toISOString(),
      jobs:[{id:'CaptureBountyCapTwo',type:'Spy Catcher',enemyLevels:[5,15]}]}]}}));
  // Exercise every tool under the actual sandbox.
  const ids=await fresh.frame.locator('[data-open-calculator]').evaluateAll(els=>els.map(el=>el.dataset.openCalculator));
  assert(ids.includes('bounties')&&ids.includes('fissures'));
  for(const id of ids){
    await fresh.frame.locator('[data-open-calculator="'+id+'"]').click();
    const app=fresh.frame.locator('#'+id+'App:not([aria-busy])');
    await app.waitFor({state:'visible'});
    assert.equal(await app.locator('[data-tool-retry]').count(),0,id);
    if(id==='portau'){
      await app.locator('#ptRules').click();
      await app.locator('#ptCloseRules').click();
      await app.locator('#ptRulesDialog').waitFor({state:'hidden'});
      await app.locator('#ptCode').fill('abcd2345');
      await app.locator('#ptCode').press('Enter');
      await app.locator('#ptStatus').filter({hasText:/not found|does not exist/i}).waitFor();
      await app.locator('#ptCreate').click();
      await app.locator('#ptStatus').filter({hasText:/waiting/i}).waitFor();
      assert.match(await app.locator('#ptRoomName').innerText(),/[A-HJ-NP-Z2-9]{8}/);
      await app.locator('#ptLeave').click();
      await app.locator('#ptMenu').waitFor();
      assert.equal(await fresh.page.locator('iframe[hidden]').count(),1);
      assert.equal(await fresh.page.evaluate(()=>document.querySelector('iframe').contentDocument),null);
      assert([...rows.values()].every(row=>!JSON.stringify(row.preferences).includes('portau')));
      console.log('Portau created and left a lobby through Pages without an account save.');
    }
    if(id==='bounties'){
      await app.locator('#btBoards .bt-card, #btBoards h2').first().waitFor();
      assert((await app.locator('#btBoard option').count())>1);
      assert((await app.locator('#btTitle').innerText()).includes('Bounty'));
    }
    if(id==='fissures'){
      await app.locator('#fxStatus').filter({hasText:'outdated'}).waitFor();
      assert.equal(await app.locator('#fxModes b').first().innerText(),'—');
      assert.equal(await app.locator('#fxRows article').count(),0);
      backupOnline=true;
      await app.locator('#fxRefresh').click();
      await app.locator('#fxRows article').first().waitFor();
      assert.match(await app.locator('#fxRows').innerText(),/Hepit/);
      assert.match(await app.locator('#fxStatus').innerText(),/Backup feed/);
    }
    await app.locator('[data-calc-back]').click();
    await fresh.frame.locator('#tb').waitFor({state:'visible'});
  }
  console.log('Signed-in tools initialized, including backup rotations.');
  await openAccount(fresh.page);
  await fresh.page.fill('#confirmDelete','delete');
  assert(await fresh.page.isDisabled('#remove'));
  await fresh.page.click('#cancelDelete');
  await openAccount(fresh.page);
  assert.equal(await fresh.page.inputValue('#confirmDelete'),'');
  await fresh.page.fill('#confirmDelete','DELETE');
  await fresh.page.click('#remove');
  await fresh.page.waitForSelector('#google');
  assert.equal((await desktop.cookies()).length,0);
  assert.equal([...rows.values()][0].preferences['rc-pal'],'red');
  console.log('Confirmed removal of the disposable profile left the other user intact.');
  await desktop.close();await mobile.close();
}
// The production root can reuse a single exact-build public frame for
// multiple verified routes. Keep the real URL, history and tools distinct.
async function checkInstalledLinks(){
  const context=await setup(phone);
  try{
    await context.route(url=>![origin,site,newOrigin].includes(url.origin),r=>r.abort());
    const {page,frame}=await open(context,random(),'google','?tool=home',destination);
    await waitForCatalogs(page);
    const key='codex-tools-default-page-v1';
    const saved=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&r.request().postDataJSON().prefs[key]==='weekly');
    await frame.locator('body').evaluate((_,key)=>window.codexMemory.setItem(key,'weekly'),key);
    await saved;
    const view=page.locator('iframe[title="Unified Tools"]:not([aria-busy])');
    const urls=new Set();
    // A remembered account on an empty cache must use this same document.
    // A blocked response may start public requests but cannot run the tool.
    const cold=await setup(phone,await browser.newContext({viewport:phone,screen:phone,
      serviceWorkers:'block',storageState:await context.storageState()}));
    const release=Promise.withResolvers();
    try{
      await cold.route(url=>![origin,site,newOrigin].includes(url.origin),r=>r.abort());
      const tab=await cold.newPage();
      await tab.route(origin+'/api/load',async route=>{await release.promise;await route.continue()});
      // The public hint must not wait for the bridge download, which can
      // cost another round trip on an empty mobile cache.
      await tab.route(url=>url.pathname.endsWith('/js/generated-bridge.js'),async route=>{
        await release.promise;await route.continue();
      });
      const hint=tab.waitForRequest(req=>new URL(req.url()).pathname.endsWith('/js/generated-home.js'));
      await tab.goto(destination+'?tool=home',{waitUntil:'commit'});
      const sub=(await hint).frame();
      assert.notEqual(sub,tab.mainFrame());
      await sub.waitForFunction(()=>!!document.body);
      assert(await sub.evaluate(()=>document.body.hidden&&!window.codexMemory&&!window.codexTools&&!window.codexStart));
      const wrapper=tab.locator('iframe[title="Unified Tools"]');
      urls.add(new URL(await wrapper.getAttribute('src'),destination).search);
      release.resolve();
      await tab.frameLocator('iframe[title="Unified Tools"]').locator('#calculatorHome').waitFor();
    }finally{release.resolve();await cold.close()}
    for(const [link,id] of [['','weekly'],['?tool=home','home'],['?tool=dashboard','dashboard'],
      ['?tool=riven#setup=RV2-eCyCnlNvbWEgUHJpbWUegg','riven']]){
      await page.goto(destination+link);
      await view.waitFor();
      await frame.locator(id==='home'?'#calculatorHome':'#'+id+'App:not([aria-busy])').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('tool'),id);
      const src=new URL(await view.getAttribute('src'),destination);
      assert.equal(src.searchParams.get('tool'),null);
      assert.match(src.searchParams.get('_codex_build'),/^[a-f0-9]{24}$/);
      assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument),null);
      urls.add(src.search);
    }
    assert.equal(urls.size,1);
    // A localized bookmark is not a request to save a language. All variants
    // must reuse one opaque frame and keep its verified setting untouched.
    const pref='riven-language-preference';
    const choose=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&r.request().postDataJSON().prefs[pref]==='fr');
    await frame.locator('body').evaluate((_,key)=>window.codexMemory.setItem(key,'fr'),pref);
    await choose;
    for(const lang of locales){
      await page.goto(destination+'?tool=weekly&lang='+lang);
      await view.waitFor();
      await frame.locator('#weeklyApp:not([aria-busy])').waitFor();
      await frame.locator('html[lang="'+lang+'"] [data-search-guide="weekly"]').waitFor();
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      assert.equal(new URL(page.url()).searchParams.get('lang'),lang);
      assert.equal(await frame.locator('body').evaluate((_,key)=>window.codexMemory.getItem(key),pref),'fr');
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),pref),null);
      assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument),null);
      assert(urls.has(new URL(await view.getAttribute('src'),destination).search));
    }
    await frame.locator('#weeklyApp [data-calc-back]').first().click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('tool')==='home');
    await page.reload();
    await view.waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'),locales.at(-1));
    await frame.locator('html[lang="'+locales.at(-1)+'"] #calculatorHome').waitFor();
    assert.equal(await frame.locator('body').evaluate((_,key)=>window.codexMemory.getItem(key),pref),'fr');
    await frame.locator('#rivenLanguage').selectOption('fr');
    await page.waitForFunction(()=>document.documentElement.lang==='fr'&&!new URL(location.href).searchParams.has('lang'));
    await page.goto(destination+'?tool=weekly&lang=unknown');
    await view.waitFor();
    await frame.locator('html[lang="fr"] #weeklyApp:not([aria-busy])').waitFor();
    console.log('All',locales.length,'entry languages reused one opaque frame and preserved the saved account language.');
    // An older bridge cannot accept the route via its startup message.
    // Exercise the compatibility retry before transferring any settings.
    await page.addInitScript(()=>{
      if(parent===window)window.addEventListener('message',event=>{
        if(event.origin==='null'&&event.data?.nonce&&event.ports.length===1)delete event.data.stage;
      });
    });
    await page.goto(destination+'?tool=home');
    await view.waitFor();
    await frame.locator('#calculatorHome').waitFor();
    assert.match(await view.getAttribute('src'),/\?tool=home&.*_release_check=/);
    console.log('One public frame URL preserved the saved route, direct links, a shared setup and the legacy retry.');
  }finally{await context.close()}
}
// Hold the launcher so that the signed-in response arrives before the
// profile controller starts. A change of account must invalidate that reply.
async function checkEarlyReturn(){
  const marker='codex-account-enabled-v1';
  for(const change of ['none','login','logout','guest']){
    const context=await setup(phone,await browser.newContext({viewport:phone,screen:phone,serviceWorkers:'block',
      storageState:{cookies:[],origins:[{origin:site,localStorage:[{name:marker,value:'1'}]}]}}));
    const gate=Promise.withResolvers();
    try{
      await context.route(url=>![origin,site].includes(url.origin),r=>r.abort());
      const page=await context.newPage();
      await page.route('**/js/generated-launch.js*',async r=>{await gate.promise;await r.continue()});
      let reads=0;
      await page.route(origin+'/api/load',r=>{
        if(++reads>1)return r.continue();
        return r.fulfill({headers:{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true',
          'Cache-Control':'private, no-store'},json:{owner:random(),binding:random(),revision:crypto.randomUUID(),
          prefs:{'rc-pal':'gold'}}});
      });
      const first=page.waitForResponse(r=>r.url()===origin+'/api/load'&&r.request().method()==='POST');
      await page.goto(pages+'?tool=home',{waitUntil:'commit'});
      // Wait for headers only. Chromium can defer consuming the body until
      // the paused profile controller asks for it.
      assert.equal((await first).status(),200);
      assert.equal(await page.evaluate(()=>!!window.codexOpening&&!window.codexTools),true);
      if(change==='guest')await page.evaluate(key=>localStorage.removeItem(key),marker);
      else if(change!=='none')await page.evaluate(event=>new Promise(resolve=>{
        const sender=new BroadcastChannel('codex-accounts'),observer=new BroadcastChannel('codex-accounts');
        observer.onmessage=()=>{sender.close();observer.close();resolve()};
        sender.postMessage(event);
      }),change);
      gate.resolve();
      if(change==='none'){
        const frame=page.frameLocator('iframe[title="Unified Tools"]');
        await frame.locator('#calculatorHome').waitFor();
        await page.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
        assert.equal(await frame.locator('html').getAttribute('data-pal'),'gold');
      }else{
        await page.locator(change==='guest'?'#calculatorHome':'#google').waitFor();
        assert.equal(await page.locator('iframe[title="Unified Tools"]').count(),0);
        assert.notEqual(await page.locator('html').getAttribute('data-pal'),'gold');
      }
      assert.equal(reads,['login','logout'].includes(change)?2:1);
      assert.equal(await page.evaluate(()=>performance.getEntriesByName('codex-launch-ready','mark').length),
        change==='none'?1:0,'Only a verified frame can mark a signed-in launch');
      assert(await page.evaluate(()=>!window.codexOpening&&!localStorage.getItem('rc-pal')));
    }finally{gate.resolve();await context.close()}
  }
  console.log('Early account load reused once and discarded on login, logout or guest transition.');
}
async function checkActiveReturn(){
  const marker='codex-account-enabled-v1',binding=random();
  const context=await setup(phone,await browser.newContext({viewport:phone,screen:phone,serviceWorkers:'block',
    storageState:{cookies:[],origins:[{origin:newOrigin,localStorage:[{name:marker,value:'1'}]}]}}));
  try{
    await context.route(url=>![origin,newOrigin].includes(url.origin),r=>r.abort());
    const page=await context.newPage();
    await page.clock.install();
    const headers={'Access-Control-Allow-Origin':newOrigin,'Access-Control-Allow-Credentials':'true',
      'Cache-Control':'private, no-store'};
    let reads=0,profiles=0,renewals=0;
    const release=Promise.withResolvers();
    await page.route(origin+'/api/load',r=>{
      reads++;
      return r.fulfill({headers,json:{owner:random(),binding,revision:crypto.randomUUID(),
        prefs:{'rc-pal':'gold'},renewAfter:45000}});
    });
    await page.route(origin+'/api/portau',async r=>{
      profiles++;
      assert.deepEqual(r.request().postDataJSON(),{binding,action:'list'});
      await release.promise;
      return r.fulfill({headers,json:{profile:null}});
    });
    await page.route(origin+'/api/renew',r=>{
      renewals++;
      assert.deepEqual(r.request().postDataJSON(),{binding});
      return r.fulfill({headers,json:{renewAfter:3540000}});
    });
    // Hold the public calculator after verification for longer than the
    // previous profile timer. A reload here must not queue behind Portau.
    const render=Promise.withResolvers();
    await page.route(url=>url.pathname.endsWith('/js/generated-home.js'),async route=>{
      await render.promise;
      await route.continue();
    });
    await page.goto(destination+'?tool=home',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.getElementById('publicProfile')?.hidden===false);
    try{
      await page.clock.fastForward(1300);
      assert.equal(await page.evaluate(()=>window.codexLaunchReady),false);
      assert.equal(profiles,0,'A slow first render must leave the account queue free');
    }finally{render.resolve()}
    const frame=page.frameLocator('iframe[title="Unified Tools"]');
    await frame.locator('#tb').waitFor();
    assert.equal(profiles,0,'An ordinary launch must not queue a directory lookup immediately');
    const started=page.waitForRequest(r=>r.url()===origin+'/api/portau'&&r.method()==='POST');
    await page.click('#openInbox');
    await started;
    await page.clock.fastForward(2000);
    release.resolve();
    await page.locator('#nameNeeded').waitFor();
    assert.equal(profiles,1,'A slow demand read must not queue a second directory lookup');
    await page.click('#closeInbox');
    await page.clock.fastForward(46000);
    await frame.locator('body').evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'A'})));
    assert.equal(profiles,1,'A fresh profile cancels the delayed lookup');
    assert.equal(renewals,0,'Idle time and synthetic input must not renew a session');
    const renewed=page.waitForResponse(r=>r.url()===origin+'/api/renew'&&r.request().method()==='POST');
    await frame.locator('#tb').click();
    assert((await renewed).ok());
    await frame.locator('#tb').click();
    await page.clock.fastForward(60000);
    assert.equal(renewals,1);
    assert.equal(reads,1,'Activity must not start a second settings read');
    assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument),null);
    // A returning user can start writing before the deferred name is known.
    // Never sign that draft implicitly, even when the directory responds.
    const late=Promise.withResolvers();
    await page.route(origin+'/api/portau',async r=>{
      if(r.request().postDataJSON().action==='watch')return r.fulfill({headers,json:{problem:'unavailable'}});
      assert.deepEqual(r.request().postDataJSON(),{binding,action:'list'});
      await late.promise;
      return r.fulfill({headers,json:{profile:{name:'Late_Name'}}});
    });
    await page.reload();
    await frame.locator('#feedbackOpen').click();
    const anonymous=page.locator('#feedbackAnonymous');
    await page.locator('#feedbackMessage').fill('Anonymous draft');
    assert(await anonymous.isChecked()&&await anonymous.isDisabled());
    late.resolve();
    await page.locator('#feedbackAnonymous:enabled:checked').waitFor();
    assert(await page.locator('#feedbackAuthor').isHidden());
    assert.equal(await page.locator('#feedbackMessage').inputValue(),'Anonymous draft');
    await anonymous.uncheck();
    assert.match(await page.locator('#feedbackAuthor').textContent(),/Late_Name/);
    await page.click('#feedbackClose');
    console.log('Slow launch kept the directory queue clear. Deferred profile yielded to a demand read. Only trusted activity triggered a single bound renewal.');
  }finally{await context.close()}
}
async function checkCached(viewport){
  upgrade='';pauseSave=false;
  upgradePhase='setup';upgradePhaseStarted=0;
  console.log('Production upgrade and native alerts',viewport);
  // Use full Chromium for the web notification API. The headless shell
  // reports denied even after its Permissions API returns granted.
  const headless=process.env.CODEX_NATIVE_HEADED!=='1';
  // Match CI's Xvfb surface for local 4K input. A smaller native screen
  // can drop clicks inside the isolated frame even with a 4K CSS viewport.
  const screenArgs=headless&&viewport.width===3840?['--window-size=4096,2400','--screen-info={4096x2400}']:[];
  const cached=await setup(viewport,await chromium.launchPersistentContext('',{
    // Keep production traffic on loopback without CDP interception across
    // worker replacement. The HTTPS fixture counts real network transfers.
    args:[...args,...screenArgs,'--host-resolver-rules=MAP localhost 127.0.0.1, EXCLUDE 127.0.0.1, MAP * ~NOTFOUND','--no-proxy-server'],
    // CI uses a normal Chrome window under Xvfb. New-headless Chromium can
    // swallow OOPIF clicks (microsoft/playwright#33674); preserve real input
    // and the isolated frame rather than synthesizing DOM click events.
    viewport,screen:viewport,channel:'chromium',headless,
    ignoreDefaultArgs:['--disable-notifications']
  }));

  transfers.clear();
  alterInstallPage=viewport.width===phone.width;
  // Make first activation happen after the verified frame's handshake.
  // The desktop case still exercises ordinary registration timing.
  if(viewport.width===phone.width)firstInstall=Promise.withResolvers();
  const {page,frame}=await open(cached,random(),'discord','/?tool=home')
    .finally(()=>{firstInstall?.resolve();firstInstall=null});
  assert.equal(await page.locator('link[rel=preload][href*="js/generated-profile.js"]').count(),1);
  assert.equal(await frame.locator('link[rel=preload][href*="js/generated-bridge.js"]').count(),1);
  for(const body of [page.locator('body'),frame.locator('body')]){
    assert.equal(await body.evaluate(()=>performance.getEntriesByType('resource')
      .filter(r=>/\/js\/generated-(profile|bridge)\.js$/.test(new URL(r.name).pathname)).length),1,
      'The public controller preload must be reused');
  }
  await checkDisplay(page,viewport);
  const files=['data/drops.json','data/loadouts.json'];
  const counts=()=>files.map(f=>transfers.get(f)||0);
  try{await waitForCatalogs(page)}
  finally{console.log('Catalog requests after warm-up',counts(),'Worker requests',transfers.get('sw.js')||0)}
  assert.equal(transfers.get('offline-shell.txt')||0,alterInstallPage?1:0);
  alterInstallPage=false;
  assert.deepEqual(counts(),[1,1]);
  assert(await page.evaluate(()=>!location.hash&&[...document.scripts].every(s=>!s.src||new URL(s.src).origin===location.origin)));
  assert(await frame.locator('body').evaluate(()=>[...document.scripts].every(s=>!s.src||new URL(s.src).origin===location.origin)));
  const loads=transfers.get('/api/load');
  await frame.locator('[data-open-calculator="drops"]').click();
  await frame.locator('#ddSearch').fill('Calda Toroid');
  await frame.locator('#ddResults').filter({hasText:'Calda Toroid'}).waitFor();
  await frame.locator('#dropsApp [data-calc-back]').click();
  await frame.locator('[data-open-calculator="loadout"]').click();
  await frame.locator('#lrRefresh:enabled').waitFor();
  assert.equal(transfers.get('/api/load'),loads);
  assert.deepEqual(counts(),[1,1]);
  const privateName=random();
  const saved=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&r.request().postData()?.includes(privateName));
  await frame.locator('body').evaluate((_,name)=>window.codexMemory.setItem(
    'riven-calculator-saved-setups-v1',JSON.stringify([{name}])),privateName);
  await saved;
  // A warm application must also work entirely offline as a guest.
  await page.locator('#status').filter({hasText:'Synced'}).waitFor();
  await cached.setOffline(true);
  if(viewport.width===phone.width){
    assert(await frame.locator('body').evaluate(async()=>{
      if(navigator.onLine||!window.codexMemory||!window.codexCachedAsset)return false;
      await window.loadCodexTool('arbitrations');
      return !document.querySelector('#arbitrationsApp [data-tool-retry]')&&
        window.warframeCues?.samples('wally')?.length>0;
    }),'The first signed-in frame can open a new tracker offline without a reload');
  }
  const offline=await cached.newPage();
  await offline.goto(pages+'?tool=drops');
  assert.equal(await offline.locator('meta[name="test-added-by-network"]').count(),0);
  await checkDisplay(offline,viewport);
  assert.equal(await offline.evaluate(()=>navigator.onLine),false);
  await offline.locator('#ddSearch').fill('Calda Toroid');
  await offline.locator('#ddResults').filter({hasText:'Calda Toroid'}).waitFor();
  assert.equal(await offline.locator('#desk').count(),0);
  assert.equal(await offline.locator('link[rel=preload][href*="generated-profile"]').count(),0);
  assert.equal(transfers.get('/api/load'),loads);
  assert.deepEqual(counts(),[1,1]);
  assert(await page.evaluate(async()=>{
    for(const name of await caches.keys()){
      for(const req of await (await caches.open(name)).keys())
        if(new URL(req.url).origin===window.codexApiOrigin||req.url.includes('finish='))return false;
    }
    return true;
  }));
  await offline.close();
  await cached.setOffline(false);
  // No interception here. Exercise Chromium's own CORS cache over HTTPS.
  // A second visit still needs a fresh private response and identity check.
  // The original tab also refreshes when connectivity returns. Count
  // launches on this page independently of its sibling's sync traffic.
  const permissions=transfers.get('return preflight')||0;
  const returning=await cached.newPage();
  let reads=0;
  returning.on('request',r=>{if(r.url()===origin+'/api/load'&&r.method()==='POST')reads++});
  try{
    for(let i=1;i<=2;i++){
      const response=returning.waitForResponse(r=>r.url()===origin+'/api/load'&&r.request().method()==='POST');
      await returning.goto(pages+'?tool=home');
      const reply=await response;
      assert.equal(reply.status(),200);
      assert.equal(await reply.request().headerValue('Cache-Control'),'no-store, no-cache');
      assert.equal(await reply.headerValue('Cache-Control'),'private, no-store');
      assert.match(await reply.headerValue('server-timing'),/identity;dur=\d+/);
      await returning.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
      assert.equal(reads,i);
      assert.equal(transfers.get('return preflight')-permissions,1,'Only the CORS permission should be reused');
    }
    if(viewport.width===phone.width){
      await cached.setOffline(true);
      try{await checkOfflineLanguages(returning.frameLocator('iframe[title="Unified Tools"]'))}
      finally{await cached.setOffline(false)}
      // Hold the fresh account response after the worker has authorized it.
      // The opaque frame may verify static bytes, but must not run the
      // calculator, choose the locale or receive any account data yet.
      await returning.addInitScript(()=>{
        Object.defineProperty(navigator,'languages',{configurable:true,value:['ar']});
        if(parent===window){
          const gate=Promise.withResolvers(),fetchNow=window.fetch.bind(window);
          window.releaseAccount=gate.resolve;
          window.fetch=async(...args)=>{
            const response=await fetchNow(...args);
            if(response.url.endsWith('/api/load'))await gate.promise;
            return response;
          };
          return;
        }
        const digest=crypto.subtle.digest.bind(crypto.subtle);
        window.earlyPins=0;
        crypto.subtle.digest=async(...args)=>{
          const hash=await digest(...args);
          if(!window.codexMemory)window.earlyPins++;
          return hash;
        };
        addEventListener('codex-launch-ready',()=>{
          window.firstLanguage=[document.documentElement.lang,document.documentElement.dir,window.codexResolvedLanguage()];
        },{once:true});
      });
      await returning.goto(pages+'?tool=dashboard');
      await returning.locator('iframe[title="Unified Tools"]').waitFor({state:'attached'});
      const preview=returning.frames().find(f=>f!==returning.mainFrame());
      await preview.waitForFunction(()=>window.earlyPins>4);
      assert(await preview.evaluate(()=>document.body.hidden&&!window.codexMemory&&!window.codexTools&&!window.codexStart));
      assert(await returning.locator('#desk').isHidden());
      assert.equal(await returning.evaluate(()=>document.querySelector('iframe').contentDocument),null);
      await returning.evaluate(()=>window.releaseAccount());
      await returning.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
      const dashboard=returning.frameLocator('iframe[title="Unified Tools"]');
      assert.deepEqual(await dashboard.locator('body').evaluate(()=>window.firstLanguage),['ar','rtl','ar']);
      assert.equal(await dashboard.locator('#dashGrid .dash-card').count(),20);
    }
  }finally{await returning.close()}
  // Corrupt one script in the disposable browser only. A verified repair must
  // not transfer healthy resources again or discard signed-in work.
  const file='js/generated-notes.js',prior=transfers.get(file)||0;
  const repaired=await page.evaluate(async ({file,v})=>{
    const url=new URL('./'+file+'?v='+v,location.href).href;
    const name=(await caches.keys()).find(k=>k.startsWith('riven-calculator-shell-v'+v+'-'));
    const cache=await caches.open(name),original=await (await cache.match(url)).text();
    await cache.put(url,new Response('corrupt'));
    const first=await (await fetch(url)).text(),second=await (await fetch(url)).text();
    return first===original&&second===original&&original!=='corrupt';
  },{file,v:original});
  assert(repaired);
  assert.equal(transfers.get(file),prior+1);
  assert.equal(await frame.locator('body').evaluate(()=>JSON.parse(codexMemory.getItem('riven-calculator-saved-setups-v1'))[0].name),privateName);
  console.log('Damaged script repaired in one download, saved setup preserved.');
  const progress=setInterval(()=>console.log('Upgrade progress',transfers.get('/api/load'),transfers.get('/api/save'),transfers.get('index.html'),upgradeProgress(),issues.slice(-2)),12000);
  upgradeDeadline=setTimeout(()=>{console.error('Upgrade test exceeded 100s',upgradeProgress(),issues.slice(-3));process.exit(1)},100000);
  let upgraded=false;
  try{await checkUpgrade(cached,page,frame,viewport);upgraded=true}
  catch(error){console.log('Upgrade stopped',String(error).slice(0,580),upgradeProgress(),issues.slice(-3));throw error}
  finally{
    clearInterval(progress);
    // A stuck tab close can also stall browser cleanup. Keep the hard failure
    // deadline armed until the process exits instead of hiding the phase error.
    if(upgraded)clearTimeout(upgradeDeadline);
  }
  assert.deepEqual(counts(),[1,1]);
  await page.click('#logout');
  await page.waitForSelector('#google');
  assert(!(await cached.cookies()).some(c=>c.name==='__Host-codex-pages'));
  assert(await page.evaluate(async name=>{
    if(localStorage.getItem('codex-account-enabled-v1')||sessionStorage.getItem('codex-sign-in-proof'))return false;
    if(JSON.stringify([localStorage,sessionStorage,history.state,location.href]).includes(name))return false;
    for(const key of await caches.keys()){
      const cache=await caches.open(key);
      for(const req of await cache.keys()){
        if(req.url.includes(name)||req.url.includes('/api/'))return false;
        const res=await cache.match(req);
        if((await res.text()).includes(name))return false;
      }
    }
    return true;
  },privateName),'Signed-in data persisted after sign-out');
  console.log('Sign-out cleared the private session. No account save remained in storage or the public caches.');
  console.log('Production signed-in and offline guest searches shared a single download of each catalog.');
  await cached.close();
}
// A fresh context keeps the local feedback cooldown out of other login tests.
// Only the account shell can host the challenge. No real feedback is sent.
async function checkSignedFeedback(size,eraseName=false){
  ({env,rows,authorize}=fake());
  const rooms=bindings();
  Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination,PORTAU:rooms});
  const ctx=await setup(size,null,rooms);
  const named=size.width!==3840,anon=size.width<600;
  const endpoint='https://codex-tools-feedback.unified-codex.workers.dev/';
  const posts=[],challenges=[];
  try{
    await ctx.route('https://challenges.cloudflare.com/**',route=>{
      challenges.push(route.request().frame());
      return route.fulfill({contentType:'application/javascript',body:`
        window.turnstile={
          render(slot,options){
            slot.dataset.fixture='ready';
            window.verifyFeedback=()=>options.callback('fixture-token');
            return 1;
          },remove(){},reset(){}
        };
      `});
    });
    await ctx.route(endpoint,async route=>{
      const req=route.request();
      if(req.method()==='POST')posts.push({frame:req.frame(),data:req.postDataJSON(),headers:await req.allHeaders()});
      return route.fulfill({json:{success:true},headers:{'Access-Control-Allow-Origin':newOrigin,
        'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type'}});
    });
    const {page,frame}=await open(ctx,random(),'google','/?tool=home',destination);
    if(named){
      await page.fill('#handleField','Nebula_42');
      await page.click('#handleSave');
      await page.locator('#handleDialog').waitFor({state:'hidden'});
    }else await page.click('#handleLater');
    await checkDisplay(page,size);
    const openButton=frame.locator('#feedbackOpen'),dialog=page.locator('#feedbackDialog');
    await openButton.waitFor();
    await page.waitForURL(u=>u.searchParams.get('tool')==='home');
    const before=page.url(),calculator=await openButton.evaluateHandle(el=>el.ownerDocument);
    const session=(await ctx.cookies()).find(c=>c.name==='__Host-codex-root');
    assert(session);
    const popups=[];
    ctx.on('page',tab=>popups.push(tab));
    assert.equal(challenges.length,0,'No verification scripts before the first click');
    await page.evaluate(endpoint=>{
      const request=window.fetch.bind(window);
      window.fetch=(input,init)=>{
        const url=typeof input==='string'?input:input.url;
        if(url===endpoint)window.feedbackCredentials=new Request(input,init).credentials;
        return request(input,init);
      };
    },endpoint);
    const assertOpen=async()=>{
      await dialog.waitFor();
      await page.locator('#feedbackMessage:focus').waitFor();
      await page.locator('#feedbackTurnstile[data-fixture="ready"]').waitFor({state:'attached'});
      assert(await frame.locator('#feedbackDialog').isHidden());
      assert.equal(page.url(),before);assert.equal(popups.length,0);
    };
    await openButton.click();
    await assertOpen();
    const checkbox=page.locator('#feedbackAnonymous');
    assert(await checkbox.isVisible());
    assert.equal(await checkbox.isChecked(),!named);
    assert.equal(await checkbox.isDisabled(),!named);
    if(named){
      assert.match(await page.locator('#feedbackAuthor').textContent(),/Nebula_42/);
      assert.equal(await page.locator('#feedbackCount').textContent(),'0 / 1485');
      await page.locator('#feedbackMessage').fill('ab'.repeat(750));
      await page.locator('#feedbackSend').click();
      assert.match(await page.locator('#feedbackStatus').textContent(),/1485/);
      assert.equal(posts.length,0);
      await page.locator('#feedbackMessage').fill('');
    }
    if(anon){
      await checkbox.check();
      assert(await page.locator('#feedbackAuthor').isHidden());
      await page.locator('#feedbackMessage').fill('Private draft');
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await frame.locator('#feedbackOpen:focus').waitFor();
    await openButton.press('Enter');
    await assertOpen();
    assert.equal(await checkbox.isChecked(),anon||!named);
    assert(challenges.length>0&&challenges.every(frame=>frame===page.mainFrame()));
    await page.locator('#feedbackCategory').selectOption('bug');
    await page.locator('#feedbackMessage').fill('Disposable feedback fixture');
    if(eraseName){
      // The second tab belongs to the same disposable account. Erasure must
      // also remove the signature from an already-open draft in this tab.
      const other=await open(ctx,null,'google','?tool=portau',destination);
      assert.equal(popups.shift(),other.page,'Only the explicit test tab should have opened');
      await other.frame.locator('#ptSocialToggle').click();
      await other.frame.locator('#ptSocial [data-action="erase"]').click();
      await other.frame.locator('#ptSocialEraseConfirm').click();
      await page.locator('#feedbackAnonymous:checked:disabled').waitFor();
      assert(await page.locator('#feedbackAuthor').isHidden());
      assert.equal(await page.locator('#feedbackCount').textContent(),'27 / 1500');
      await other.page.close();
    }
    await page.locator('#feedbackSend').click();
    await page.locator('#feedbackStatus.feedback-error').waitFor();
    assert.equal(posts.length,0,'No message before completing the challenge');
    await page.evaluate(()=>window.verifyFeedback());
    await page.locator('#feedbackSend').click();
    await page.locator('#feedbackStatus.feedback-success').waitFor();
    assert.equal(posts.length,1);
    const [{frame:sender,data,headers}]=posts;
    assert(sender===page.mainFrame());
    assert.equal(await page.evaluate(()=>window.feedbackCredentials),'omit');
    assert.equal(headers.origin,newOrigin);
    for(const key of ['authorization','cookie','x-codex','referer'])assert(!headers[key],key);
    assert.deepEqual(data,{category:'bug',message:'Disposable feedback fixture'+
      (named&&!anon&&!eraseName?'\n\n— `Nebula_42`':''),website:'',turnstileToken:'fixture-token'});
    await page.locator('#feedbackClose').click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(page.url(),before);assert.equal(popups.length,0);
    assert(await calculator.evaluate(doc=>doc===document&&self.origin==='null'&&!!window.codexMemory));
    assert((await ctx.cookies()).some(c=>c.name===session.name&&c.value===session.value));
    assert(await page.locator('#logout').isVisible());
    assert.equal(await frame.locator('#disclaimersOpen,.codex-policies,.ai-disclaimer-footer').count(),0);
    await openAccount(page);
    await checkDisclaimers(page,'#accountPane');
    await page.click('#closeInbox');
    await frame.locator('#rivenLanguage').selectOption('es');
    await page.locator('html[lang="es"]').waitFor({state:'attached'});
    await openAccount(page);
    assert.equal(await page.locator('#disclaimersOpen').textContent(),'Avisos legales');
    await page.click('#disclaimersOpen');
    assert.deepEqual(await page.locator('.legal-options button').allTextContents().then(labels=>labels.slice(0,2)),
      ['Política de privacidad','Términos de servicio']);
    await page.keyboard.press('Escape');await page.click('#closeInbox');
    assert.equal(await frame.locator('#rivenLanguage option[value="zh"]').textContent(),'Chino simplificado');
    assert.equal(await frame.locator('#rivenLanguage option[value="zh-Hant"]').textContent(),'Chino tradicional');
    // Verify the script survives frame validation, saving and account restoration.
    const stored=page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
      r.request().postDataJSON()?.prefs?.['riven-language-preference']==='zh-Hant');
    await Promise.all([stored,frame.locator('#rivenLanguage').selectOption('zh-Hant')]);
    await page.locator('html[lang="zh-Hant"]').waitFor({state:'attached'});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('html[lang="zh-Hant"]').waitFor({state:'attached'});
    const restoredPicker=frame.locator('html[lang="zh-Hant"] #rivenLanguage');
    await restoredPicker.waitFor({state:'attached'});
    assert.equal(await restoredPicker.inputValue(),'zh-Hant');
    assert(await page.locator('#handleDialog').isHidden(),'An existing player should not be prompted for a username again');
    console.log('Signed-in feedback, policies and language preference restoration passed',size,eraseName?'after username removal':'');
  }finally{await ctx.close()}
}
async function checkSignedRewards(size){
  ({env,rows,authorize}=fake());
  Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination});
  rewardFixture='initial';
  const ctx=await setup(size);
  try{
    await installFeeds(ctx);
    const requests=[];
    ctx.on('request',r=>{
      const u=new URL(r.url());
      if(u.pathname.endsWith('/data/bounty-rewards.js')&&u.searchParams.has('catalog'))requests.push(u);
    });
    const {page,frame}=await open(ctx,random(),'google','/?tool=bounties');
    await checkDisplay(page,size);
    await frame.locator('#btBoards section').nth(7).waitFor({state:'attached'});
    await frame.locator('#btRefresh:enabled').waitFor();
    const details=frame.locator('#btBoards section article details:visible').first();
    await details.locator('summary').click();
    const item=frame.locator('#btBoards section article details[open] p span').first();
    const originalItem=await item.innerText();
    const send=probes=>page.evaluate(async probes=>{
      const worker=(await navigator.serviceWorker.ready).active;
      await new Promise(resolve=>{
        function receive(e){
          if(e.data?.type!=='PROBES_SENT')return;
          navigator.serviceWorker.removeEventListener('message',receive);resolve();
        }
        navigator.serviceWorker.addEventListener('message',receive);
        worker.postMessage({type:'REWARD_PROBES',probes});
      });
    },probes);
    const sample={type:'REWARDS_READY',version:original,build:'a'.repeat(24)};
    await send([{...sample,version:'0.0.0'},{...sample,build:'../invalid'},{...sample,type:'OTHER'}]);
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    assert.equal(await item.innerText(),originalItem);
    assert.equal(requests.length,0);
    rewardFixture='changed';
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    await item.filter({hasText:'Catalog update '}).waitFor();
    assert.equal(await item.innerText(),'Catalog update '+originalItem);
    assert.equal(requests.length,1);
    const [updated]=requests;
    assert.equal(updated.origin+updated.pathname,pages+'data/bounty-rewards.js');
    assert.match(updated.search,/^\?v=[\d.]+&catalog=[a-f0-9]{24}$/);
    assert.equal(updated.searchParams.get('v'),original);
    await send([{...sample,build:updated.searchParams.get('catalog')}]);
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    assert.equal(requests.length,1);
    console.log('Signed-in open Bounty updated once for a same-version reward-only install',size);
  }finally{await ctx.close();rewardFixture=''}
}
async function checkMove(size){
  ({env,rows,authorize}=fake());
  Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination});
  const id=random(),provider=size.width===393?'discord':'google',ctx=await setup(size);
  const key='riven-calculator-saved-setups-v1',arbs='codex-arbitrations-v1';
  const name='Crit>Damage '+random().slice(0,8);
  const writes=()=>transfers.get('/api/save')||0;
  const selector='iframe[title="Unified Tools"]';
  try{
    await ctx.addInitScript(({newOrigin,key})=>{
      if(window===parent&&location.origin===newOrigin){
        localStorage.setItem(key,'[{"name":"Separate guest"}]');
        localStorage.setItem('codex-guest-move-v1','{"phase":"writing"}');
      }
    },{newOrigin,key});
    const {page,frame}=await open(ctx,id,provider,'/?tool=arbitrations');
    const favorite=frame.locator('#arbFavorite');
    await favorite.fill('Cerberus');await favorite.press('Enter');
    if(!await frame.locator('#arbFilters').evaluate(el=>el.open))await frame.locator('#arbFiltersLabel').click();
    await frame.locator('#arbConfig').selectOption('create');
    await frame.locator('#arbConfigName').fill('S>A');await frame.locator('#arbConfigName').press('Enter');
    await frame.locator('#arbMatrix input').first().check();
    await frame.locator('#arbSaveConfig').click();
    await frame.locator('#arbSearch').fill('S>A');
    await frame.locator('#arbitrationsApp [data-calc-back]').click();
    await frame.locator('[data-open-calculator="riven"]').click();
    await frame.locator('#saveSetupBtn').click();
    await frame.locator('#setupNameInput').fill(name);
    pauseSave=true;
    await frame.locator('#setupNameInput').press('Enter');
    await page.locator('#moveAccount').click();
    await page.locator('#moveTry').waitFor();
    assert(await page.locator('#moveReady').isHidden());
    pauseSave=false;
    await page.locator('#moveTry').click();
    await page.locator('#moveReady').waitFor();
    assert.equal(rows.size,1);
    const row=()=>[...rows.values()][0];
    assert(row().preferences[key].includes(name)&&row().preferences[arbs].includes('SolNode43'));
    await page.locator('#moveStop').click();
    assert.equal(ctx.pages().length,1);
    // Cancel in the peer-response window and immediately retry. Each check
    // must retain its own timeout even when both run inside the same 350 ms.
    await page.evaluate(async()=>{
      document.getElementById('moveAccount').click();
      await new Promise(resolve=>setTimeout(resolve,40));
      document.getElementById('moveStop').click();
    });
    const openMove=async()=>{
      await page.bringToFront();
      await page.locator('#moveAccount').click();
      const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#moveReady').click()]);
      await checkDisplay(popup,size);
      return popup;
    };
    const next=await openMove();
    const button=next.locator('#'+provider);
    await button.waitFor();
    assert(await next.locator(provider==='google'?'#discord':'#google').isHidden());
    assert.equal(next.url(),destination+'?account=1&move=1');
    assert(await next.evaluate(()=>!opener&&document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await next.locator(selector).count(),0);
    const prior=writes();
    for(const identity of [{provider,cancel:true},{provider,id:random()}]){
      nextUser=identity;
      await Promise.all([next.waitForEvent('domcontentloaded'),button.click()]);
      await next.locator('#notice:not(:empty)').waitFor();
      assert.equal(await next.locator(selector).count(),0);
      assert(!(await ctx.cookies()).some(c=>c.name==='__Host-codex-root'));
      assert.equal(writes(),prior);
    }
    const old=transfers.get('/api/load');
    nextUser={id,provider};
    await button.click();
    await next.locator('#moveDialog[open]').waitFor();
    assert.equal(transfers.get('/api/load')-old,2,'first load and independent read after reload');
    assert.equal(writes(),prior);
    assert(await next.evaluate(({key,name})=>performance.getEntriesByType('navigation')[0].type==='reload'&&
      !sessionStorage.getItem('codex-account-move-v1')&&!location.hash&&!location.search.includes('move')&&
      localStorage.getItem('codex-guest-move-v1')==='{"phase":"writing"}'&&
      localStorage.getItem(key).includes('Separate guest')&&!JSON.stringify([history.state,localStorage,sessionStorage]).includes(name),
      {key,name}));
    await next.locator('#moveStop').click();
    const restored=next.frameLocator(selector);
    const proof=async f=>f.locator('body').evaluate((_,{key,name,arbs})=>
      codexMemory.getItem(key).includes(name)&&codexMemory.getItem(arbs).includes('SolNode43')&&
      JSON.parse(codexMemory.getItem(arbs)).q==='S>A'&&JSON.parse(codexMemory.getItem(arbs+'-configs')).active==='c:S>A',
      {key,name,arbs});
    assert(await proof(restored));
    await next.reload();
    await next.locator(selector+':not([aria-busy])').waitFor();
    assert(await proof(restored));
    assert(await next.locator('#moveDialog').isHidden());
    // A subsequent remote change between the confirmed source read and
    // destination read must stop the move without opening an editable frame.
    await page.bringToFront();
    await page.locator('#moveAccount').click();
    await page.locator('#moveReady').waitFor();
    await next.bringToFront();
    const change=next.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
      r.request().postDataJSON().prefs['codex-timezone-preference-v1']==='Asia/Tokyo');
    await restored.locator('body').evaluate(()=>codexMemory.setItem('codex-timezone-preference-v1','Asia/Tokyo'));
    await change;
    const snapshot=writes();
    const [stale]=await Promise.all([page.waitForEvent('popup'),page.locator('#moveReady').click()]);
    await stale.locator('#notice').filter({hasText:'save changed'}).waitFor();
    assert.equal(await stale.locator(selector).count(),0);
    assert.equal(writes(),snapshot);
    await stale.close();
    await page.bringToFront();
    const zone='codex-timezone-preference-v1',circuit='codex-circuit-mode-v1';
    await frame.locator('body').evaluate((_,{zone,circuit})=>{
      codexMemory.setItem(zone,'Europe/Paris');codexMemory.setItem(circuit,'steel');
    },{zone,circuit});
    await page.locator('#reviewEdits').click();
    await page.locator('#keepEdits:enabled').waitFor();
    assert.deepEqual(await page.locator('#editRows pre').allTextContents(),['Europe/Paris','Asia/Tokyo']);
    page.once('dialog',d=>d.dismiss());
    await page.locator('#keepEdits').click();
    assert.equal(row().preferences[zone],'Asia/Tokyo');
    const elsewhere=next.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
      r.request().postDataJSON().prefs[zone]==='America/New_York');
    await restored.locator('body').evaluate((_,zone)=>{
      codexMemory.setItem(zone,'America/New_York');codexMemory.setItem('rc-pal','gold');
    },zone);
    await elsewhere;
    page.once('dialog',d=>d.accept());
    await page.locator('#keepEdits').click();
    await page.locator('#editStatus').filter({hasText:'review again'}).waitFor();
    assert.equal(row().preferences[zone],'America/New_York');
    assert.equal(await frame.locator('body').evaluate((_,zone)=>codexMemory.getItem(zone),zone),'Europe/Paris');
    await page.locator('#cancelEdit').click();
    await page.locator('#reviewEdits').click();
    await page.locator('#keepEdits:enabled').waitFor();
    assert.deepEqual(await page.locator('#editRows pre').allTextContents(),['Europe/Paris','America/New_York']);
    page.once('dialog',d=>d.accept());
    await page.locator('#keepEdits').click();
    await page.locator('#retry').waitFor();
    assert.equal(row().preferences[zone],'Europe/Paris');
    assert.equal(row().preferences['rc-pal'],'gold');
    assert.notEqual(row().preferences[circuit],'steel');
    const confirmed=writes();
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(1450);
    assert.equal(writes(),confirmed,'Unrelated changes must wait for explicit retry');
    await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/save'&&r.ok()&&
      r.request().postDataJSON().prefs[circuit]==='steel'),page.locator('#retry').click()]);
    await next.locator('#logout').click();
    await next.locator('#google').waitFor();
    await page.reload();
    await page.locator(selector+':not([aria-busy])').waitFor();
    assert(await proof(frame));
    assert.equal(await frame.locator('body').evaluate(()=>codexMemory.getItem('codex-timezone-preference-v1')),'Europe/Paris');
    assert((await ctx.cookies()).some(c=>c.name==='__Host-codex-pages'));
    assert(!(await ctx.cookies()).some(c=>c.name==='__Host-codex-root'));
    assert.equal(rows.size,1);
    console.log('Signed-in move retained Riven and Cerberus, isolated guest and cookies, rejected stale revision',size);
  }finally{pauseSave=false;await ctx.close()}
}
async function checkFriendSearch(page){
  const search=page.getByRole('searchbox',{name:'Search friends'}),list=page.locator('#friendResults');
  const visible=page.locator('#friendRows .inbox-item:visible bdi');
  const profile={name:'Moon_Two',friends:Array.from({length:50},(_,i)=>'Tenno_'+(i+10)),
    incoming:['New_Request'],outgoing:['Pending_One'],blocked:['Blocked_One']};
  const api=origin+'/api/portau',calls=[];
  const fixture=route=>{
    const req=route.request();
    if(req.method()!=='POST')return route.fallback();
    const {action}=req.postDataJSON();
    calls.push(action);
    if(action!=='list')return route.fallback();
    return route.fulfill({json:{profile},headers:{'Access-Control-Allow-Origin':newOrigin,'Access-Control-Allow-Credentials':'true'}});
  };
  await page.route(api,fixture);
  try{
    await page.click('#openInbox');await search.waitFor();
    assert.equal(await visible.count(),50);
    assert(await list.evaluate(el=>el.scrollHeight>el.clientHeight&&el.scrollWidth<=el.clientWidth));
    await list.evaluate(el=>el.scrollTop=el.scrollHeight);
    assert(await visible.last().evaluate(el=>el.getBoundingClientRect().bottom<=el.closest('[role=region]').getBoundingClientRect().bottom));
    const before=calls.length;
    await page.fill('#friendField','Draft_Name');
    await search.fill('  NNo_59 ');await search.press('Enter');
    assert.deepEqual(await visible.allTextContents(),['Tenno_59']);
    assert.equal(await list.getByRole('button',{name:'Remove',description:'Tenno_59'}).count(),1);
    assert.equal(await list.evaluate(el=>el.scrollTop),0);
    assert.equal(await page.innerText('#friendCount'),'1 / 50');
    assert.equal(await page.inputValue('#friendField'),'Draft_Name');
    assert.deepEqual(await page.locator('#friendIncoming bdi:visible,#friendOther bdi:visible').allTextContents(),
      ['New_Request','Pending_One','Blocked_One']);
    await search.fill('Pending_One');
    assert(await page.locator('#friendNoMatch').isVisible());
    assert.equal(await visible.count(),0);
    await search.press('Escape');
    assert.equal(await visible.count(),50);
    assert.equal(calls.length,before,'Filtering saved friends must stay local');
    await search.fill('Tenno_5');
    profile.friends.pop();
    await page.click('#inboxRefresh');
    await page.locator('#friendCount').filter({hasText:'9 / 49'}).waitFor();
    assert.equal(await search.inputValue(),'Tenno_5');
    await page.click('#closeInbox');
    assert.equal(await page.inputValue('#friendSearch'),'');
    assert.equal(await page.locator('#friendRows .inbox-item').count(),0);
  }finally{await page.unroute(api,fixture)}
}
async function checkFriends(){
  ({env,rows,authorize}=fake());
  const rooms=bindings();
  Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination,PORTAU:rooms});
  const desktop=await setup(desktopSize,null,rooms),mobile=await setup(phone,null,rooms);
  const action=(frame,name)=>frame.locator('#ptSocial [data-action="'+name+'"]').first();
  const waitName=async(frame,name)=>{
    const getter=()=>frame.locator('body').evaluate(()=>window.codexShareUsername());
    for(let i=0;i<80&&await getter()!==name;i++)await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(await getter(),name);
  };
  const player=async (context,name)=>{
    const {frame,page}=await open(context,random(),'google','/?tool=portau',destination);
    const prompt=page.locator('#handleDialog[open]');
    await prompt.waitFor();
    assert(await prompt.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const field=page.locator('#handleField');
    if(context===desktop){
      await field.fill('bad name');await field.press('Enter');
      await page.locator('#handleError').filter({hasText:'3–20'}).waitFor();
      await field.fill(name);await page.click('#handleSave');
      await prompt.waitFor({state:'hidden'});
      await waitName(frame,name);
      await frame.locator('#ptSocialToggle').click();
    }else{
      await page.click('#handleLater');
      await openAccount(page);await page.click('#chooseHandle');
      await field.fill('nova_ONE');await field.press('Enter');
      await page.locator('#handleError').filter({hasText:'taken'}).waitFor();
      await page.click('#handleLater');await page.click('#cancelDelete');
      // A name claimed through the existing Portau entry is also sitewide.
      await frame.locator('#ptSocialToggle').click();
      await frame.locator('#ptSocialName').fill(name);
      await action(frame,'claim').click();
    }
    await action(frame,'request').waitFor();
    await waitName(frame,name);
    assert(await page.evaluate(n=>!JSON.stringify([localStorage,sessionStorage]).includes(n),name));
    return frame;
  };
  try{
    const a=await player(desktop,'Nova_One'),b=await player(mobile,'Moon_Two');
    const listeners=()=>rooms.get('social:v1').ctx.getWebSockets();
    const waitListeners=async n=>{
      for(let i=0;i<100&&listeners().length!==n;i++)await new Promise(resolve=>setTimeout(resolve,30));
      assert.equal(listeners().length,n,'one subscription per signed-in Portau menu');
    };
    await waitListeners(2);
    const phonePage=mobile.pages()[0],trigger=phonePage.locator('#openInbox');
    assert.equal(await trigger.getAttribute('title'),'Account & Friends');
    assert.equal(await trigger.locator('span').textContent(),'Account & Friends');
    assert.equal(await trigger.getAttribute('data-waiting'),null);
    await checkFriendSearch(phonePage);
    await trigger.click();await phonePage.locator('#friendPane').waitFor();
    assert(await phonePage.locator('#friendSearch').isHidden());
    assert.equal(await phonePage.locator('#inboxTitle').textContent(),'Friends');
    assert.deepEqual(await phonePage.locator('#shareTabs button').evaluateAll(items=>items.map(b=>b.id)),
      ['friendsTab','inboxTab','accountTab','inboxRefresh']);
    await phonePage.click('#inboxTab');await phonePage.locator('#inboxPane').waitFor();
    assert.equal(await phonePage.locator('#inboxTitle').textContent(),'Inbox');
    await phonePage.click('#accountTab');
    assert.equal(await phonePage.locator('#inboxTitle').textContent(),'Account');
    assert.equal(await phonePage.locator('#profileValue').textContent(),'Moon_Two');
    await phonePage.fill('#confirmDelete','DELETE');
    assert(await phonePage.isEnabled('#remove'));
    await phonePage.click('#friendsTab');await phonePage.click('#accountTab');
    assert.equal(await phonePage.inputValue('#confirmDelete'),'');
    assert(await phonePage.isDisabled('#remove'));
    await phonePage.click('#closeInbox');
    // A hub visit during a solo game pauses the relay. Leaving solo must
    // restore the live menu without requiring a second navigation.
    await b.locator('#ptSolo').click();
    await waitListeners(1);
    await b.locator('#portauApp [data-calc-back]').click();
    await b.locator('[data-open-calculator=portau]').click();
    await b.locator('#ptLeave').click();
    await waitListeners(2);
    await action(b,'request').waitFor();
    const field=b.locator('#ptSocialName');
    await field.fill('Typing_123');
    await field.evaluate(el=>el.setSelectionRange(2,4));
    // Lose the first read after a change, while the socket stays connected.
    let lost=false;
    await mobile.route(origin+'/api/portau',route=>{
      const req=route.request();
      if(!lost&&req.method()==='POST'&&req.postDataJSON().action==='list'){
        lost=true;return route.abort();
      }
      return route.continue();
    });
    await a.locator('#ptSocialName').fill('moon_two');await action(a,'request').click();
    await action(a,'cancel').waitFor();
    await action(b,'accept').waitFor({timeout:5000});
    assert(lost,'The incoming request recovered from a failed background read');
    assert.deepEqual(await field.evaluate(el=>[el.value,el.selectionStart,el.selectionEnd,document.activeElement===el]),
      ['Typing_123',2,4,true],'background updates must leave the name field intact');
    // An incoming request pulses the button but must still open Friends.
    await phonePage.locator('#openInbox[data-waiting]').waitFor();
    await phonePage.emulateMedia({reducedMotion:'no-preference'});
    assert.notEqual(await trigger.evaluate(el=>getComputedStyle(el).animationName),'none');
    await phonePage.emulateMedia({reducedMotion:'reduce'});
    assert.deepEqual(await trigger.evaluate(el=>{
      const css=getComputedStyle(el);return [css.animationName,css.outlineStyle,css.outlineWidth];
    }),['none','solid','2px']);
    await trigger.click();await phonePage.locator('#friendPane').waitFor();
    assert.equal(await phonePage.locator('#friendsTab').textContent(),'Friends (1)');
    assert.equal(await phonePage.locator('#inboxTab').textContent(),'Inbox');
    assert.equal(await phonePage.locator('#friendsTab').getAttribute('aria-pressed'),'true');
    await phonePage.click('#closeInbox');
    await phonePage.emulateMedia({reducedMotion:'no-preference'});
    await action(b,'accept').click();
    await action(b,'invite').waitFor();
    await phonePage.locator('#openInbox[data-waiting]').waitFor({state:'hidden'});
    await action(a,'invite').waitFor({timeout:3000});
    // Drop both feeds. Changes committed during a disconnect must be caught
    // on re-subscription without a click, a reload or a periodic list read.
    for(const socket of [...listeners()])await socket.close(4010);
    await b.locator('#ptSocialToggle').click();
    await action(a,'invite').click();
    await a.locator('#ptStatus').filter({hasText:/waiting/i}).waitFor();
    await b.locator('#ptSocialBadge').filter({hasText:/Match invites.*Nova_One/}).waitFor({timeout:5000});
    await b.locator('#ptSocialToggle').click();
    await action(b,'join').waitFor();
    await a.locator('#ptLeave:enabled').click();
    await action(b,'join').waitFor({state:'hidden',timeout:3000});
    // Declining a private invite closes a waiting room without a scorecard.
    await action(a,'invite').click();
    await a.locator('#ptStatus').filter({hasText:/waiting/i}).waitFor();
    await action(b,'dismiss').click();
    await a.locator('#ptClosed').waitFor();
    assert.equal(await a.locator('#ptClosed').textContent(),'This lobby is closed.');
    assert(await a.locator('#ptResultDialog').isHidden());
    await a.locator('#ptLeave.pt-closed-exit[aria-describedby="ptClosed"]').click();
    await action(b,'join').waitFor({state:'hidden'});
    await action(a,'invite').click();
    await action(b,'join').waitFor({timeout:3000});await action(b,'join').click();
    await waitListeners(0);
    for(const frame of [a,b]){
      await frame.locator('#ptTable').waitFor();
      assert(await frame.locator('#ptCopy').isHidden());
      assert(await frame.locator('#ptTable').evaluate(el=>el.ownerDocument.documentElement.scrollWidth<=innerWidth+1));
    }
    assert.equal(await a.locator('#ptOpponent').textContent(),'Moon_Two');
    await a.locator('#ptLeave:enabled').click();
    await b.locator('#ptResultDialog[open] #ptResultLeave').click();
    const streak=b.locator('[data-stat="streak"]');
    await streak.waitFor();
    // The result may be posted after the menu reopens.
    await streak.filter({hasText:'1'}).waitFor();
    // Reopen an existing Portau account through a direct shared Riven link.
    // No second claim and no profile migration write should be required.
    const shared=await open(mobile,null,'google','/?tool=riven#setup=RV2-eCyCnlNvbWEgUHJpbWUegg',destination);
    await waitName(shared.frame,'Moon_Two');
    assert(await shared.page.locator('#handleDialog').isHidden());
    await openAccount(shared.page);
    await shared.page.locator('#profileValue').filter({hasText:'Moon_Two'}).waitFor();
    assert(await shared.page.locator('#chooseHandle').isHidden());
    await shared.page.click('#cancelDelete');
    const rank=shared.frame.getByRole('combobox',{name:'Riven rank',exact:true});
    await rank.waitFor();
    for(let i=0;i<60&&await rank.inputValue()!=='0';i++)await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(await rank.inputValue(),'0');
    await shared.page.evaluate(()=>{location.hash='setup=RV1-OCyCnlNvbWEgUHJpbWU1PQ'});
    for(let i=0;i<60&&await rank.inputValue()!=='8';i++)await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(await rank.inputValue(),'8');
    const receiver=await open(desktop,null,'google','/?tool=weekly',destination);
    await waitName(receiver.frame,'Nova_One');
    await shared.frame.locator('#shareSetupBtn').click();
    await shared.page.locator('#shareRecipient').selectOption('Nova_One');
    assert.equal(await shared.page.locator('#inboxTitle').textContent(),'Riven setup');
    assert(await shared.page.locator('#shareKind').isHidden());
    assert((await shared.page.locator('#shareAuthor').textContent()).includes('Moon_Two'));
    await shared.page.click('#shareSend');
    await shared.page.locator('#shareToast').filter({hasText:'Nova_One'}).waitFor();
    const {frame,page}=receiver;
    await page.locator('#inboxBadge').filter({hasText:'1'}).waitFor();
    // A second friend request and a message are both pending. The message
    // takes priority on open, while a manual switch stays on Friends.
    const third=await setup(desktopSize,null,rooms);
    try{
      const guest=await open(third,random(),'google','/?tool=home',destination);
      await guest.page.fill('#handleField','Sun_Three');await guest.page.click('#handleSave');
      await waitName(guest.frame,'Sun_Three');
      await guest.frame.locator('#rivenLanguage').selectOption('es');
      await guest.page.locator('#openInbox[title="Cuenta y amigos"]').waitFor();
      await guest.page.click('#openInbox');await guest.page.locator('#friendPane').waitFor();
      assert.equal(await guest.page.locator('#inboxTitle').textContent(),'Amigos');
      assert.equal(await guest.page.locator('#inboxTab').textContent(),'Bandeja de entrada');
      await guest.page.fill('#friendField','Nova_One');await guest.page.click('#friendAdd');
      await page.locator('#inboxBadge').filter({hasText:'2'}).waitFor();
      await page.click('#openInbox');await page.locator('#inboxPane').waitFor();
      assert.equal(await page.locator('#inboxTitle').textContent(),'Inbox');
      assert.equal(await page.locator('#inboxTab').textContent(),'Inbox (1)');
      assert.equal(await page.locator('#friendsTab').textContent(),'Friends (1)');
      await page.click('#friendsTab');
      await page.click('#friendList [data-action="decline"]');
      await page.locator('#inboxBadge').filter({hasText:'1'}).waitFor();
      assert.equal(await page.locator('#friendsTab').getAttribute('aria-pressed'),'true');
      await page.click('#closeInbox');
      await guest.page.locator('#status').filter({hasText:'Sincronizado'}).waitFor();
    }finally{await third.close()}
    await page.click('#openInbox');
    const review=page.locator('#inboxList [data-review]').first();
    await review.waitFor();
    assert.equal(await page.locator('#inboxTab').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#friendsTab').textContent(),'Friends');
    const message=await review.getAttribute('data-review');
    await review.click();
    await frame.locator('#rivenSharePreview').filter({hasText:'Soma Prime'}).waitFor();
    assert((await frame.locator('#setupDialogTitle').textContent()).includes('Moon_Two'));
    const key='riven-calculator-saved-setups-v1';
    const saved=()=>[...rows.values()].flatMap(row=>JSON.parse(row.preferences[key]||'[]')).filter(item=>item.shareId===message);
    assert.equal(saved().length,0,'Opening a share must not change cloud saves');
    assert.equal(await frame.locator('body').evaluate(()=>window.codexShareAccepted(crypto.randomUUID())),false);

    // Failing the first save leaves the item in the inbox. A second review
    // after sync recovery must finish this same share without duplicating it.
    let failed=false;
    await page.route(origin+'/api/save',route=>{
      const req=route.request();
      if(!failed&&req.method()==='POST'&&req.postDataJSON().prefs[key]){
        failed=true;return route.abort();
      }
      return route.continue();
    });
    await frame.locator('#acceptRiven').click();
    await page.locator('#shareToast').filter({hasText:'Could not confirm'}).waitFor();
    assert(failed);assert.equal(saved().length,0);
    await page.click('#retry');
    await page.locator('#status').filter({hasText:'Synced'}).waitFor();
    assert.equal(saved().length,1);
    assert.equal(saved()[0].sharedBy,'Moon_Two');
    assert.equal(saved()[0].weaponName,'Soma Prime');
    await page.click('#openInbox');await review.waitFor();
    assert.equal(await review.getAttribute('data-review'),message);
    await review.click();await frame.locator('#acceptRiven').click();
    await page.locator('#shareToast').filter({hasText:'Saved separately'}).waitFor();
    await page.locator('#inboxBadge').waitFor({state:'hidden'});
    assert.equal(saved().length,1);
    assert.equal(await page.locator('#openInbox').getAttribute('data-waiting'),null);
    // Different setups can have the same name. Keep the recipient's existing
    // entry, show the sender's exact title, then save a separate copy.
    const title='Crit > Damage & Reload';
    await rank.selectOption('4');
    for(const target of [frame,shared.frame]){
      await target.locator('#saveSetupBtn').click();
      const field=target.locator('#setupNameInput');
      await field.fill(title);await field.press('Enter');
      await target.locator('#setupOverlay').waitFor({state:'hidden'});
    }
    const recipientSaves=()=>frame.locator('body').evaluate((_,k)=>JSON.parse(window.codexMemory.getItem(k)),key);
    const original=(await recipientSaves()).find(entry=>entry.name===title);
    assert(original&&!original.sharedBy);
    await shared.frame.locator('#loadSetupBtn').click();
    await shared.frame.locator('#setupDialogContent .saved-item .saved-send').first().click();
    await shared.page.locator('#shareRecipient').selectOption('Nova_One');
    assert.equal(await shared.page.locator('#inboxTitle').textContent(),title);
    assert.equal(await shared.page.locator('#shareKind').innerText(),'Riven setup');
    await shared.page.click('#shareSend');
    await page.locator('#inboxBadge').filter({hasText:'1'}).waitFor();
    await page.click('#openInbox');
    const item=page.locator('#inboxList .inbox-item').filter({hasText:title});
    const heading=item.locator('strong');
    await heading.hover();
    assert.equal(await heading.textContent(),title);
    assert.equal(await heading.getAttribute('title'),'Moon_Two');
    assert.equal(await item.locator('.inbox-kind').textContent(),'Riven setup');
    const sender=item.locator('.inbox-sender');
    assert.equal(await sender.textContent(),'Moon_Two');
    assert.equal(await sender.evaluate(el=>getComputedStyle(el).opacity),'1');
    await review.focus();await page.locator('#closeInbox').hover();
    assert.equal(await sender.evaluate(el=>getComputedStyle(el).opacity),'1');
    const namedId=await review.getAttribute('data-review');
    await review.press('Enter');
    await frame.locator('#rivenSharePreview').waitFor();
    assert.equal(await frame.locator('#setupDialogTitle').textContent(),title);
    assert.match(await frame.locator('#setupDialogTitle').getAttribute('title'),/Moon_Two/);
    await frame.locator('#acceptRiven').click();
    await page.locator('#inboxBadge').waitFor({state:'hidden'});
    const received=await recipientSaves();
    assert.deepEqual(received.find(entry=>entry.name===title),original);
    const copy=received.find(entry=>entry.shareId===namedId);
    assert(copy&&copy.name!==title&&copy.name.startsWith(title));
    assert.equal(copy.sharedBy,'Moon_Two');assert.equal(copy.rank,4);
    assert.equal(saved().length,1);
    await frame.locator('#setupOverlay').waitFor({state:'hidden'});
    // Use the real signed-in frames to send, accept and delete a filter.
    // A new copy must stay inactive and deleting it must leave the sender's intact.
    const senderAt=selector=>shared.frame.locator(selector);
    const filterName='Defense S>A';
    await senderAt('#rivenApp [data-calc-back]').click();
    await senderAt('[data-open-calculator="arbitrations"]').click();
    await senderAt('#arbitrationsApp:not([aria-busy])').waitFor();
    if(!await senderAt('#arbFilters').evaluate(el=>el.open))await senderAt('#arbFiltersLabel').click();
    await senderAt('#arbConfig').selectOption('create');
    await senderAt('#arbConfigName').fill(filterName);await senderAt('#arbConfigName').press('Enter');
    await senderAt('#arbMatrix input').first().check();
    await senderAt('#arbSaveConfig').click();
    await senderAt('#arbSend').click();
    await shared.page.locator('#shareRecipient').selectOption('Nova_One');
    assert.equal(await shared.page.locator('#inboxTitle').textContent(),filterName);
    await shared.page.click('#shareSend');
    await page.locator('#inboxBadge').filter({hasText:'1'}).waitFor();
    await page.click('#openInbox');
    const filterHeading=page.locator('#inboxList strong').filter({hasText:filterName});
    await filterHeading.hover();
    assert.equal(await filterHeading.getAttribute('title'),'Moon_Two');
    await review.click();
    const config=frame.locator('#arbConfig');
    await frame.locator('#arbShareDialog').waitFor();
    assert.equal(await frame.locator('#arbImportName').inputValue(),filterName);
    const previousFilter=await config.inputValue();
    await frame.locator('#arbApply').click();
    await frame.locator('#arbShareDialog').waitFor({state:'hidden'});
    await page.locator('#inboxBadge').waitFor({state:'hidden'});
    assert.equal(await config.inputValue(),previousFilter);
    if(!await frame.locator('#arbFilters').evaluate(el=>el.open))await frame.locator('#arbFiltersLabel').click();
    await config.selectOption('c:'+filterName);
    assert.match(await config.getAttribute('title'),/Moon_Two/);
    await frame.locator('#arbDeleteConfig').click();
    await frame.locator('#arbConfirmDelete').click();
    await frame.locator('#arbDeleteDialog').waitFor({state:'hidden'});
    assert.equal(await config.inputValue(),'basic');
    assert.equal(await config.locator('option').filter({hasText:filterName}).count(),0);
    assert.equal(await senderAt('#arbConfig').inputValue(),'c:'+filterName);
    console.log('Named Arbitration share, sender attribution and independent deletion passed.');
    // Both trackers share their selected favorites, never live rows or
    // credentials. Verify persistence and opt-in using two signed-in accounts.
    const groupKey='codex-favorite-groups-v1';
    const memory=k=>frame.locator('body').evaluate((_,key)=>window.codexMemory.getItem(key),k);
    let currentTool='arbitrations';
    for(const [kind,host,setting,seed] of [
      ['fissures','#fxGroups','codex-fissure-favorites-v1',{sound:'',volume:32,nodes:[{mode:0,node:'Hepit (Void)',missionType:'Capture'}]}],
      ['bounties','#btGroups','codex-bounties-v1',[{board:'z'}]]
    ]){
      await senderAt('#'+currentTool+'App [data-calc-back]').click();
      await senderAt('body').evaluate((_,[k,v])=>window.codexMemory.setItem(k,JSON.stringify(v)),[setting,seed]);
      await senderAt('[data-open-calculator="'+kind+'"]').click();
      const topic='Favorites '+kind;
      await senderAt(host+' .fg-open').click();
      await senderAt(host+' .fg-name').fill(topic);
      await senderAt(host+' .fg-send').click();
      await shared.page.locator('#shareRecipient').selectOption('Nova_One');
      assert.equal(await shared.page.locator('#inboxTitle').textContent(),topic);
      await shared.page.click('#shareSend');
      await page.locator('#openInbox[data-waiting]').waitFor();
      await page.click('#openInbox');
      await page.locator('#inboxList strong').filter({hasText:topic}).waitFor();
      const groupID=await review.getAttribute('data-review');
      await review.click();
      const recipient=frame.locator(host);
      await recipient.locator('.fg-accept').waitFor();
      const initial=await memory(setting);
      await recipient.locator('.fg-accept').click();
      await recipient.locator('.fg-dialog').waitFor({state:'hidden'});
      assert.equal(await memory(setting),initial);
      const row=JSON.parse(await memory(groupKey)).find(g=>g.id===groupID);
      assert.equal(row.by,'Moon_Two');assert.equal(row.name,topic);assert.equal(row.kind,kind);
      await recipient.locator('.fg-open').click();
      await recipient.locator('.fg-select').selectOption(groupID);
      await recipient.locator('.fg-add').click();
      await recipient.locator('.fg-dialog').waitFor({state:'hidden'});
      const own=JSON.parse(await memory(setting));
      if(kind==='fissures'){
        assert(own.nodes.some(n=>n.node==='Hepit (Void)'&&n.mode===0));
        assert.notEqual(own.volume,32);
      }else assert(own.some(f=>f.board==='z'));
      await page.locator('#openInbox[data-waiting]').waitFor({state:'hidden'});
      currentTool=kind;
    }
    assert.equal(JSON.parse(await memory(groupKey)).length,2);
    console.log('Friends inbox delivered both favorite groups separately. Opt-in additions passed.');
    await shared.page.close();await page.close();
    console.log('Signed-in Riven send, private review, failed-save recovery and duplicate prevention passed.');
    await action(b,'remove').click();await action(b,'invite').waitFor({state:'hidden'});
    await action(a,'invite').waitFor({state:'hidden',timeout:3000});
    await action(b,'erase').click();await b.locator('#ptSocialEraseConfirm').click();
    await action(b,'claim').waitFor();
    await waitName(b,'');
    assert([...rows.values()].every(row=>!JSON.stringify(row.preferences).includes('Nova_One')));
    console.log('Live Portau friend requests, acceptance, collapsed invites, reconnects, cancellation, results and removal passed without refresh.');
  }finally{await desktop.close();await mobile.close()}
}
async function checkSyncCapacity(size){
  const first=await setup(size),second=await setup(phone),id=random();
  try{
    const left=await open(first,id,'google','/?tool=home',destination);
    const key='riven-calculator-saved-setups-v1',mode='codex-circuit-mode-v1',tool='codex-tools-default-page-v1';
    const edit=({frame},k,v)=>frame.locator('body').evaluate((_,[k,v])=>codexMemory.setItem(k,v),[k,v]);
    const save=r=>r.url()===origin+'/api/save'&&r.request().method()==='POST';
    const saved=({page},k,v)=>page.waitForResponse(r=>save(r)&&r.ok()&&r.request().postDataJSON().prefs[k]===v);
    const [initial]=await Promise.all([saved(left,key,'[]'),edit(left,key,'[]')]);
    const setups=sizedSetups(initial.request().postDataJSON().prefs,199950);
    await Promise.all([saved(left,key,setups),edit(left,key,setups)]);
    const right=await open(second,id,'google','/?tool=home',destination);
    await Promise.all([saved(left,mode,'normal'),edit(left,mode,'normal')]);
    const {page,frame}=right,attempts=[];
    page.on('response',r=>{if(save(r))attempts.push(r.status())});
    await edit(right,tool,'nightwave');
    const full=page.locator('#status').filter({hasText:'Sync storage full'});
    await full.waitFor();
    assert.deepEqual(attempts,[409],'Do not post a known oversized merge');
    assert(await page.locator('#latest').isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    page.once('dialog',dialog=>dialog.dismiss());
    await page.locator('#latest').click();
    assert.equal(await frame.locator('body').evaluate((_,key)=>codexMemory.getItem(key),tool),'nightwave');
    const load=page.waitForResponse(r=>r.url()===origin+'/api/load'&&r.request().method()==='POST');
    await Promise.all([load,page.locator('#retry').click()]);
    await full.waitFor();
    assert.deepEqual(attempts,[409],'Retry rechecks the latest cloud snapshot without repeating a rejected write');
    const smaller=JSON.stringify(JSON.parse(setups).slice(1));
    await edit(right,key,smaller);
    const [ok]=await Promise.all([saved(right,key,smaller),page.locator('#retry').click()]);
    const record=(await ok.json()).prefs;
    assert.equal(record[tool],'nightwave');assert.equal(record[mode],'normal');
    assert.deepEqual(attempts,[409,200]);
    // Circuit mode is intentionally applied only after loading the new copy.
    await page.locator('#status').filter({hasText:'New settings available'}).waitFor();
    await Promise.all([page.waitForEvent('domcontentloaded'),page.locator('#latest').click()]);
    await page.locator('#status').filter({hasText:'Synced'}).waitFor();
    assert(await page.locator('#latest').isHidden());
    await frame.locator('#nightwaveApp').waitFor();
    assert.deepEqual(await frame.locator('body').evaluate((_,[mode,tool,key])=>
      [codexMemory.getItem(mode),codexMemory.getItem(tool),JSON.parse(codexMemory.getItem(key)).length],[mode,tool,key]),
      ['normal','nightwave',JSON.parse(smaller).length]);
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('saved-setups'))),false);
    console.log('Oversized cross-device merge paused before submission and synced both edits after freeing space.');
  }finally{await first.close();await second.close()}
}
const checks={
  friends:checkFriends,
  async feedback(size){
    await checkSignedFeedback(size);
    if(size.width===desktopSize.width)await checkSignedFeedback(size,true);
  },
  rewards:checkSignedRewards,
  move:checkMove,profiles:checkProfiles,restart:checkRestart,cached:checkCached,
  async sync(size){
    if(size.width===desktopSize.width)await checkSyncCapacity(size);
    await checkDeviceReturn(size);
    console.log('Signed-in actions and tab sync',size);
    const actions=await setup(size);
    await checkActions(actions,size.width);
    await actions.close();
    const syncTabs=await setup(size);
    const seeded=await open(syncTabs,random());
    await checkDisplay(seeded.page,size);
    await seeded.page.close();
    await sitewide(syncTabs,pages,true);
    await syncTabs.close();
  },
  async production(){
    production=true;
    execFileSync(process.execPath,['scripts/production.mjs','--root'],{stdio:'inherit'});
    await checkInstalledLinks();
    execFileSync(process.execPath,['scripts/production.mjs'],{stdio:'inherit'});
    await checkEarlyReturn();
    await checkActiveReturn();
  }
};
try {
  // Standalone sync and upgrade jobs have no preceding profile fixture.
  if(audit||layout||values.shard==='sync'||values.shard==='upgrades'){
    ({env,rows,authorize,stores:sessions}=fake(delays));
    Object.assign(env,{ORIGIN:origin,PAGES:pages,ROOT_SITE:destination});
  }
  if(layout||audit)execFileSync(process.execPath,['scripts/production.mjs','--root'],{stdio:'inherit'});
  if(layout){
    production=true;
    const {auditLayout}=await import('../scripts/browser/locale-layout.mjs');
    await auditLayout({browser,setup,open,destination});
  }
  if(audit){
    const {auditStartup}=await import('../scripts/audit-account-startup.mjs');
    await auditStartup({values,browser,open,setup,destination,origin,transfers,delays,
      simulate:(dir,assets,load)=>{production=true;baseline=dir;assetDelay=assets;loadDelay=load}});
  }
  for(const [name,size] of plan){
    console.log('Account check',name,size||'');
    await checks[name](size);
  }
  assert.deepEqual(issues,[]);
} finally {
  console.log('Browser errors',issues.slice(0,5));
  await browser.close();
  server.close();
  clearTimeout(upgradeDeadline);
}
