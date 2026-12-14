import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';
import {checkDisplay} from './widescreen.mjs';

export default async function startup(browser,url,width){
  const viewport={width,height:width===3840?2160:850};
  const ctx=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',reducedMotion:'reduce',locale:'en-US'});
  const order=['dashboard','riven','weekly','fissures','arbitrations','bounties','drops','teshin','circuit','gunco','nightwave','loadout','relic','coin','duplicate','invigorations','portau'];
  try{
    await ctx.route('https://**',r=>r.abort());
    await installFeeds(ctx);
    const page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    const $=s=>page.locator(s);
    const tour=$('#dashIntro[open]'),back=$('#dashboardApp [data-calc-back]');
    const cards=()=>$('.calc-choice-item [data-open-calculator]').evaluateAll(nodes=>nodes.map(n=>n.dataset.openCalculator));
    const ready=async()=>{
      await $('#dashboardApp:not([aria-busy]) #dashGrid .dash-card').first().waitFor();
      assert.equal(await tour.count(),0);
    };
    await page.goto(url);
    await tour.waitFor();
    await checkDisplay(page,viewport);
    assert(await $('#dashDefault').isChecked());
    assert(await $('#dashIntro [data-calc-back]').isVisible());
    assert((await $('#dashIntroMessage').innerText()).includes('Back to Tools'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    await back.click();
    await $('#calculatorHome').waitFor();
    assert(!await $('#shareWelcomeOverlay').isVisible());
    await $('#accountTip').waitFor();
    const tip=await $('#accountTip').innerText();
    for(const phrase of ['Accounts are optional','sync settings, favorites and saved builds across devices'])assert(tip.includes(phrase));
    assert.doesNotMatch(tip,/guest|separate on this device|bookmark|different URL|add to home screen/i);
    const link=await $('#accountLink').boundingBox(),box=await $('#accountTip').boundingBox();
    assert(box.y>=link.y+link.height && box.x>=0 && box.x+box.width<=width+1);
    assert(Math.abs((await $('#accountTip').evaluate(el=>parseFloat(getComputedStyle(el,'::before').left)))+box.x-link.x-link.width/2)<4);
    await $('#accountTipClose').click();
    assert.deepEqual(await cards(),order);
    const sizes=width===3840?[3840]:width===1440?[1100,1280,1440,1920]:[360,393];
    for(const w of sizes){
      const size={width:w,height:viewport.height};
      await page.setViewportSize(size);
      await checkDisplay(page,size);
      const rows=await $('.calc-choice-item').evaluateAll(nodes=>{
        const counts=new Map();
        for(const node of nodes){
          if(node.scrollWidth>node.clientWidth+2)throw Error('Card clipped '+node.innerText);
          counts.set(node.offsetTop,(counts.get(node.offsetTop)||0)+1);
        }
        return [...counts.values()];
      });
      assert.deepEqual(rows,w>=2176?[6,6,5]:w>=1100?[5,5,5,2]:Array(order.length).fill(1));
    }
    await page.setViewportSize(viewport);
    await page.reload();await ready();
    await $('.dash-shard-art').waitFor();
    await page.waitForFunction(()=>!document.getElementById('dashRefresh').disabled);
    await page.evaluate(async()=>{
      for(const color of ['azure','amber','crimson']){
        const badge=document.querySelector('.dash-shard'),art=badge.querySelector('.dash-shard-art');
        badge.dataset.shard=color;
        const url=getComputedStyle(art).backgroundImage;
        if(!url.includes('archon-'+color+'.png'))throw Error('Wrong shard '+color);
        const img=new Image();img.src=url.slice(5,-2);await img.decode();
        if(!img.naturalWidth||!document.querySelector('.dash-shard-art').offsetWidth)throw Error('Blank shard '+color);
      }
    });
    await $('#dashDefault').uncheck();
    await page.reload();await $('#calculatorHome').waitFor();
    if(await $('#shareWelcomeClose').isVisible())await $('#shareWelcomeClose').click();
    assert.equal(await $('#accountTip').count(),0);

    // Simulate a v7 player with a custom default, hidden card and reversed order.
    await page.evaluate(ids=>{
      localStorage.removeItem('codex-dashboard-intro-v1');
      localStorage.setItem('codex-tools-default-page-v1','weekly');
      localStorage.setItem('codex-tool-order-v1',JSON.stringify(ids.reverse()));
      localStorage.setItem('codex-hidden-tools-v1','["coin"]');
      localStorage.setItem('riven-calculator-share-prompt-seen-v1','seen');
    },order);
    await page.goto(url+'?tool=relic');
    await $('#relicApp').waitFor();
    assert.equal(await tour.count(),0);
    await page.goto(url);await tour.waitFor();
    assert(await $('#dashDefault').isChecked());
    assert(await $('[data-default-tool=dashboard]').isChecked());
    assert(!await $('[data-default-tool=weekly]').isChecked());
    assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'dashboard');
    await page.keyboard.press('Escape');
    await ready();
    assert(await back.evaluate(b=>document.activeElement===b));
    await back.click();await $('#calculatorHome').waitFor();
    assert.deepEqual(await cards(),order);
    assert(await $('[data-open-calculator=coin]').isHidden());
    await $('[data-drag-tool=dashboard]').press('ArrowRight');
    const changed=await cards();
    assert.equal(changed[0],'riven');
    await page.reload();await ready();
    assert(await $('#dashDefault').isChecked());
    await back.click();
    await $('[data-default-tool=weekly]').check();
    assert(!await $('#dashDefault').isChecked());
    await page.reload();await $('#weeklyApp').waitFor();
    await $('#weeklyApp [data-calc-back]').click();
    await $('#calculatorHome').waitFor();
    assert.deepEqual(await cards(),changed);
    // A keyboard user should reach the palette without tabbing through every color.
    await $('#tb').press('ArrowDown');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.k),'');
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.k),'wally');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await $('html').getAttribute('data-pal'),'gold');
    assert(await $('#tb').evaluate(button=>button===document.activeElement));
    assert(await $('#tl').isHidden());

    // Arabic mirrors both the card affordances and the direction of reordering.
    const language=async code=>{
      await $('#rivenLanguage').selectOption(code);
      await page.waitForFunction(lang=>document.documentElement.lang===lang,code);
    };
    await language('ar');
    assert.equal(await $('html').getAttribute('dir'),'rtl');
    assert(await $('[data-drag-tool]').evaluateAll(handles=>handles.every(handle=>{
      if(!handle.offsetWidth)return true;
      const icon=handle.parentElement.querySelector('.choice-icon');
      return handle.getBoundingClientRect().right<=icon.getBoundingClientRect().left;
    })));
    const first=$('[data-drag-tool=riven]');
    await first.press('ArrowLeft');
    assert.deepEqual(await cards(),order);
    await first.press('ArrowRight');
    assert.deepEqual(await cards(),changed);
    await $('[data-hide-tool=weekly]').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.openCalculator),'fissures');
    await $('#hiddenToolsToggle').press('Enter');
    const row=$('#hiddenToolsItems [data-tool=weekly]');
    for(const code of ['ar','fr','en']){
      if(code!=='ar')await language(code);
      const title=await $('#calcChoiceTitle-weekly').textContent();
      assert.equal(await row.locator('span').textContent(),title);
      assert((await row.locator('button').getAttribute('aria-label')).includes(title));
      assert.equal(await row.locator('button').innerText()==='Show Tool',code==='en');
    }
    await row.locator('button').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.openCalculator),'weekly');
    assert.equal(await $('#hiddenToolsCount').innerText(),'1');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
