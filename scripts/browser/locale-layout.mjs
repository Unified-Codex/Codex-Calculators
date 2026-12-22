// Optional local matrix for the actual optimized shell in both storage modes.
// The normal tool suite covers interaction, keyboard, offline and math behavior.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {languages} from '../locales.mjs';
import {installFeeds} from './feeds.mjs';

const widths=[320,360,393,768,1024,1440,1920,2560,3840];
const views=['home',...Object.keys(JSON.parse(readFileSync(new URL('../../tools.json',import.meta.url),'utf8')))];

// Change Auto in a disconnected tab so a real guest or opaque account
// frame must use the installed public packs. Never write an account setting.
export async function checkOfflineLanguages(app){
  const body=app.locator('body');
  assert.equal(await app.locator('#rivenLanguage').inputValue(),'auto');
  assert(await body.evaluate(()=>!navigator.onLine&&(parent===window||
    (window.origin==='null'&&!!window.codexMemory&&!!window.codexCachedAsset))));
  const saved=()=>body.evaluate(()=>localStorage.getItem('riven-language-preference'));
  const before=await saved();
  try{
    for(const lang of [...languages,'en']){
      await body.evaluate((_,code)=>{
        Object.defineProperty(navigator,'languages',{configurable:true,value:[code]});
        window.dispatchEvent(new Event('languagechange'));
      },lang);
      await app.locator('html[lang="'+lang+'"][dir="'+(lang==='ar'?'rtl':'ltr')+'"]').waitFor({state:'attached'});
      assert(await body.evaluate((_,code)=>{
        const {EN,changes}=window.codex_nightwave_strings;
        return window.codexResolvedLanguage()===code&&window.dashboardWords[code]?.title&&window.bountyCatalog.labels[code]&&
          (code==='en'||window.codex_weekly_strings.MESSAGES[code])&&
          document.getElementById('nightwaveTitle').textContent===(changes[code]?.title??EN.title);
      },lang),'Offline translations '+lang);
    }
  }finally{
    await body.evaluate(()=>{delete navigator.languages;window.dispatchEvent(new Event('languagechange'))});
  }
  assert.equal(await saved(),before,'Browser language changes must preserve Auto');
}

async function inspect(body,view){
  const main=document.getElementById(view==='home'?'calculatorHome':view+'App');
  if(view!=='home')document.querySelector('[data-open-calculator="'+view+'"]').click();
  const frame=()=>new Promise(done=>requestAnimationFrame(done));
  const start=performance.now();
  do{await frame()}while(main.hasAttribute('aria-busy')&&performance.now()-start<8000);
  if(document.querySelector('#dashIntro[open]'))document.getElementById('dashGotIt').click();
  await frame();
  const problems=[];
  if(document.documentElement.dataset.calculatorView!==view||!main.offsetWidth||
     main.querySelector('[data-tool-retry]')||main.hasAttribute('aria-busy'))problems.push('view did not load');
  if(document.documentElement.scrollWidth>document.documentElement.clientWidth+2)problems.push('page overflow');
  for(const el of main.querySelectorAll('button,input,select,a,summary,legend,label,h1,h2,h3,strong,[aria-label],[role=button]')){
    if(!el.offsetWidth||!el.checkVisibility()||el.closest('details:not([open])')&&!el.closest('summary'))continue;
    const tag=el.id||el.tagName+'.'+el.className;
    const name=el.innerText||el.getAttribute('aria-label')||el.title||el.placeholder||el.value||'';
    const tolerance=el.matches('.ar-star')?0:4;
    if(el.scrollWidth>el.clientWidth+tolerance&&el.clientWidth>15&&!el.matches('input,select')&&
       !el.querySelector('svg')&&getComputedStyle(el).overflowX!=='auto')problems.push('text overflow '+tag);
    if(el.matches('button,[role=button],a')&&!name.trim()&&!el.getAttribute('aria-labelledby'))problems.push('empty control '+tag);
    if(/\{[a-z_]+\}|undefined|NaN|�/.test(name))problems.push('unresolved text '+tag);
  }
  if(view!=='home'){
    // Returning from a hub link goes through asynchronous history.back().
    main.querySelector('[data-calc-back]').click();
    const home=document.getElementById('calculatorHome'),back=performance.now();
    while(!home.offsetWidth&&performance.now()-back<3000)await frame();
    if(!home.offsetWidth)problems.push('back control');
  }
  return problems;
}

export async function auditLayout({browser,setup,open,destination}){
  let count=0;
  const problems=[];
  for(const signed of [false,true])for(const width of widths){
    const viewport={width,height:width===3840?2160:width===320?650:900};
    const context=await setup(viewport,await browser.newContext({viewport,screen:viewport,
      isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',locale:'en-US',serviceWorkers:'block'}));
    const mode=signed?'account':'guest';
    try{
      await installFeeds(context);
      let panel;
      await context.route('https://ko-fi.com/**',async route=>{
        await panel.promise;
        await route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      });
      let page,app;
      if(signed)({page,frame:app}=await open(context,randomUUID(),'google','?tool=home',destination));
      else{
        page=app=await context.newPage();
        await page.goto(destination+'?guest=1&tool=home');
      }
      await app.locator('#calculatorHome').waitFor();
      const body=app.locator('body');
      const tour=app.locator('#supportTip p,#supportTipClose');
      const original=await tour.allTextContents();
      assert.equal(original.length,4);
      if(!signed){
        for(const id of ['shareWelcomeClose','accountTipClose','supportTipClose'])await app.locator('#'+id).click();
      }
      for(const lang of ['en',...languages]){
        const label=[mode,width,lang].join(' ');
        await app.locator('#rivenLanguage').selectOption(lang,{force:true});
        await app.locator('html[lang="'+lang+'"][dir="'+(lang==='ar'?'rtl':'ltr')+'"]').waitFor({state:'attached'});
        await page.locator('html[lang="'+lang+'"]').waitFor({state:'attached'});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' shell');
        await app.locator('#versionBtn').evaluate(button=>button.click());
        await app.locator('#versionPopup').waitFor();
        const texts=await body.evaluate((_,keys)=>keys.map(key=>window.rivenLongTranslate(key)),
          ['Account & Friends','Disclaimers',...original]);
        assert.equal(await page.locator(signed?'#accountFriendsLabel':'#accountLink').textContent(),texts[0],label+' account');
        assert.equal(await page.locator('#disclaimersOpen').textContent(),texts[1],label+' disclaimers');
        assert.deepEqual(await tour.allTextContents(),texts.slice(2),label+' support tip');
        assert(await body.evaluate((_,lang)=>{
          const note=JSON.parse(document.getElementById('patchNotesData').textContent)[0];
          const text=lang==='en'?note.content:note.translations?.[lang];
          document.getElementById('versionClose').click();
          return text&&document.getElementById('patchNotesList').textContent.includes(text);
        },lang),label+' latest patch translation');
        // The signed-in shell hosts support outside the opaque calculator.
        const trigger=app.locator('#supportOpen'),dialog=page.locator('#supportDialog');
        const [close,donation,loading,...links]=await body.evaluate((_,keys)=>keys.map(key=>window.rivenLongTranslate(key)),
          ['Close','One Time Donation','Loading Ko-fi…','Support the Channel','Visit Ko-fi','Become a YouTube Member',
            'Become a Patreon Supporter','Follow on Twitch!']);
        assert.equal((await trigger.textContent()).trim(),links[0],label+' support trigger');
        panel=Promise.withResolvers();
        await trigger.click();
        await dialog.waitFor();
        const status=dialog.locator('#supportEmbed [role=status]');
        try{
          assert.equal(await status.innerText(),loading,label+' loading status');
          assert(await status.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),label+' loading size');
        }finally{panel.resolve()}
        await status.waitFor({state:'detached'});
        assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+' support width');
        assert.deepEqual((await dialog.locator('h2,a').allTextContents()).map(s=>s.trim()),links,label+' support links');
        assert.equal(await dialog.locator('#supportClose').getAttribute('aria-label'),close,label+' close');
        assert.equal(await dialog.locator('#kofiframe').getAttribute('title'),'Ko-fi · '+donation,label+' tip panel');
        const consent=await body.evaluate((_,key)=>window.rivenLongTranslate(key),'Until I reload this page, preload Ko-fi when I hover over or press the support button');
        assert.equal(await dialog.locator('label.support-early span').textContent(),consent,label+' early loading');
        assert(!await dialog.locator('#supportEarly').isChecked(),label+' default opt-in');
        await dialog.locator('#supportClose').click();
        await app.locator('#supportOpen:focus').waitFor();
        for(const view of views){
          const found=await body.evaluate(inspect,view);
          if(found.length){
            const message=[label,view,...new Set(found)].join(' ');
            if(problems.length<10)console.error(message);
            problems.push(message);
          }
          count++;
        }
      }
      console.log(mode,width,count,'views checked,',problems.length,'with issues');
    }finally{await context.close()}
  }
  assert.equal(problems.length,0,problems.slice(0,20).join('\n'));
  console.log(count,'localized views passed');
}
