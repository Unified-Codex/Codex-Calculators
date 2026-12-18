// Optional local matrix for the actual optimized shell in both storage modes.
// The normal tool suite covers interaction, keyboard, offline and math behavior.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {languages} from '../locales.mjs';
import {installFeeds} from './feeds.mjs';

const widths=[320,360,393,768,1024,1440,1920,2560,3840];
const views=['home',...Object.keys(JSON.parse(readFileSync('tools.json','utf8')))];

async function inspect(body,view){
  const main=document.getElementById(view==='home'?'calculatorHome':view+'App');
  if(view!=='home')document.querySelector('[data-open-calculator="'+view+'"]').click();
  const frame=()=>new Promise(done=>requestAnimationFrame(done));
  const start=performance.now();
  do{await frame()}while(main.hasAttribute('aria-busy')&&performance.now()-start<8000);
  if(document.querySelector('#dashIntro[open]'))document.getElementById('dashGotIt').click();
  await frame();
  const problems=[];
  if(view==='home'){
    document.getElementById('supportOpen').click();
    const dialog=document.getElementById('supportDialog');
    const labels=['Support the Channel','One Time Donation','Become a YouTube Member',
      'Become a Patreon Supporter','Follow on Twitch!'];
    const controls=dialog.querySelectorAll('h2,a');
    const translate=text=>document.documentElement.lang==='en'?text:window.codexLocaleMaps[document.documentElement.lang]?.[text];
    if(!dialog.open||dialog.scrollWidth>dialog.clientWidth+1)problems.push('support dialog layout');
    if(labels.some((label,i)=>controls[i]?.textContent.trim()!==translate(label))||
       document.getElementById('supportOpen').textContent.trim()!==translate(labels[0])||
       document.getElementById('supportClose').getAttribute('aria-label')!==translate('Close'))problems.push('support translation');
    document.getElementById('supportClose').click();
  }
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
