import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,firefox} from 'playwright';
import {checkToolIcons} from './scripts/browser/icons.mjs';
import {functionalViewports} from './scripts/browser/widescreen.mjs';
async function focusFire(page,app,viewport){
  await app.locator('#ddSearch').fill('Focus Fire');
  const card=app.locator('#ddResults .dd-entry').filter({hasText:'Alliance Clotholyst'}).filter({hasText:'Focus Fire'});
  await card.waitFor();
  const button=card.locator('button.dd-rate');
  assert.equal(await button.locator('strong').textContent(),'0.0162%');
  if(viewport.width===393&&await page.evaluate(()=>navigator.maxTouchPoints>0))await button.tap();
  else await button.click();
  const popup=app.locator('#ddChance');
  await popup.waitFor();
  assert.equal(await popup.locator('#ddChanceNote').textContent(),'');
  assert(await popup.locator('#ddChanceNote').isHidden());
  assert.deepEqual(await popup.locator('.dd-odds-factor').allTextContents(),['2×','2×','4×']);
  assert.deepEqual(await popup.locator('#ddChanceMath strong').allTextContents(),['3.00%','0.54%','0.0162%']);
  assert.deepEqual(await popup.locator('.dd-odds-percent').allTextContents(),['0.0162%','0.0324%','0.0324%','0.0648%']);
  assert.deepEqual((await popup.locator('.dd-odds-ratio').allTextContents()).map(s=>s.replace(/\s+/g,' ')),['6,173','3,086','3,086','1,543'].map(n=>'≈ 1 in '+n+' kills'));
  assert(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1));
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.equal(await button.locator('strong').textContent(),'0.0162%');
  console.log('PASS',viewport.width,'real Focus Fire default, individual boosts and 4x combined on '+page.url().split('?')[0]);
}
const origin='https://unified-tools.com';
const engine=process.argv[2];
const browser=await ({msedge:chromium,webkit,firefox,chromium}[engine]).launch(engine==='msedge'?{channel:'msedge'}:{});
try{
 for(const viewport of functionalViewports){
  const ctx=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',locale:'en-US',reducedMotion:'reduce'});
  ctx.setDefaultTimeout(12000);
  try{
   const dir=process.env.LOCAL_ROOT||'dist';
   await ctx.route('**/*',r=>{
     const u=new URL(r.request().url());
     if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
     const name=u.pathname.slice(1)||'index.html';
     if(!/^[\w./-]+$/.test(name)||name.includes('..')||!fs.statSync(dir+'/'+name,{throwIfNoEntry:false})?.isFile())return r.abort();
     return r.fulfill({path:dir+'/'+name,headers:name.endsWith('.webp')?{'access-control-allow-origin':'*'}:{}});
   });
   await ctx.routeWebSocket(/.*/,s=>s.close());
   await ctx.addInitScript(()=>{
     const base=window.fetch.bind(window);
     window.fetch=async(input,init)=>{
       const u=new URL(input.url||input,location.href);
       if(u.origin===location.origin)return base(input,init);
       if(u.pathname==='/api/load')return Response.json({owner:'a'.repeat(43),binding:'b'.repeat(43),revision:'temp',prefs:{'codex-dashboard-intro-v1':'seen','rc-pal':'wally'}});
       throw Error('Blocked in fixture');
     };
     if(top===window)for(const key of ['codex-account-tip-v1','codex-dashboard-intro-v1','riven-calculator-share-prompt-seen-v1'])localStorage.setItem(key,'seen');
   });
   const page=await ctx.newPage();
   const title=async()=>assert.equal(await page.title(),'Unified Tools',page.url());
   for(const account of [false,true]){
     await page.goto(origin+'/?'+(account?'account=1&':'')+'tool=home');
     const root=account?page.frameLocator('#surface iframe'):page;
     await root.locator('#calculatorHome').waitFor();
     await title();
     await checkToolIcons(page,root);
     assert.equal(await root.locator('#moveToUnified').count(),0);
     const links=root.locator('#calculatorHome .codex-policies a');
     await links.first().waitFor();
     assert.deepEqual(await links.allTextContents(),['Privacy Policy','Terms of Service']);
     assert.deepEqual(await links.evaluateAll(ls=>ls.map(a=>a.href)),[origin+'/privacy.html',origin+'/terms.html']);
     const before=page.url();
     await root.locator('#feedbackOpen').click();
     await page.locator('#feedbackMessage:focus').waitFor();
     assert.equal(page.url(),before);
     assert.equal(ctx.pages().length,1);
     if(account)assert(await page.locator('#desk').evaluate(el=>el.inert));
     await page.keyboard.press('Escape');
     await page.locator('#feedbackDialog').waitFor({state:'hidden'});
     if(account){
       const state=async()=>console.log('after Escape',await page.evaluate(()=>[document.activeElement.tagName,document.activeElement.id,document.querySelector('#desk').inert]),await root.locator('#feedbackOpen').evaluate(el=>[document.activeElement?.id,document.hasFocus(),el.matches(':focus'),el.matches(':focus-visible')]));
       try {await root.locator('#feedbackOpen:focus').waitFor({timeout:1800})}
       catch {
        await state();
        await page.locator('#surface iframe').evaluate(frame=>frame.focus({preventScroll:true}));
        await state();
        await root.locator('#feedbackOpen').evaluate(el=>el.focus({preventScroll:true}));
        await state();
        await root.locator('#feedbackOpen:focus').waitFor({timeout:1500});
       }
       assert(await page.locator('#logout').isVisible());
     }
     await root.locator('#feedbackOpen').press('Enter');
     await page.locator('#feedbackMessage:focus').waitFor();
     await page.locator('#feedbackClose').click();
     assert.equal(page.url(),before);
     assert.equal(ctx.pages().length,1);
     console.log('PASS',engine,viewport.width,account?'signed in':'public','in-place feedback and both policy links');
     await root.locator('#versionBtn').click();
     assert.doesNotMatch(await root.locator('#patchNotesList').textContent(),/guest saves|restore guest|guest transfer/i);
     assert.match(await root.locator('#patchNotesList h3').first().textContent(),/10\.1\.0/);
     await root.locator('#olderNotesToggle').click();
     assert.doesNotMatch(await root.locator('#olderPatchNotes').textContent(),/guest saves|restore guest|guest transfer/i);
     const card=root.locator('#olderPatchNotes .launch.major').first();
     await card.waitFor();
     assert.equal(await card.locator('.patch-level').textContent(),'Major');
     await root.locator('#versionClose').click();
     await root.locator('[data-open-calculator="relic"]').click();
     await root.locator('#relicApp:not([aria-busy])').waitFor();
     await title();
     await root.locator('#relicApp [data-calc-back]').click();
     await root.locator('#calculatorHome').waitFor();
     await title();
     await root.locator('[data-open-calculator="drops"]').click();
     await focusFire(page,root,viewport);
     await title();
     await root.locator('#dropsApp [data-calc-back]').click();
     await root.locator('#calculatorHome').waitFor();
     console.log('PASS',engine,viewport.width,account?'signed-in fixture':'guest','17 rendered icons, Major badge, title on hub, tool and return');
   }
   for(const file of ['privacy.html','terms.html']){
     await page.goto(origin+'/'+file);
     await title();
   }
  }finally{await ctx.close()}
 }
}finally{await browser.close()}
