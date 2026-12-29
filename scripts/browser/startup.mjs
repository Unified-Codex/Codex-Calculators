import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';
import {checkDisplay} from './widescreen.mjs';

export default async function startup(browser,url,width){
  const viewport={width,height:width===3840?2160:850};
  const ctx=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',reducedMotion:'reduce',locale:'en-US'});
  const order=['dashboard','riven','weekly','fissures','arbitrations','bounties','drops','teshin','circuit','gunco','nightwave','loadout','relic','coin','duplicate','ehp','invigorations','portau'];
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
    assert(await page.evaluate(()=>![...document.querySelectorAll('link[rel=preconnect],link[rel=preload]')]
      .some(link=>new URL(link.href).origin===window.codexApiOrigin||/generated-(profile|bridge)\./.test(link.href))),
      'Guest launches must not connect to account services or preload signed-in assets');
    await checkDisplay(page,viewport);
    assert(await $('#dashDefault').isChecked());
    assert(await $('#dashIntro [data-calc-back]').isVisible());
    assert((await $('#dashIntroMessage').innerText()).includes('Back to Tools'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    if(width===1440)await $('#dashGotIt').click();
    else await back.click();
    await $('#shareWelcomeOverlay').waitFor();
    assert(await $('#accountTip').isHidden()&&await $('#supportTip').isHidden());
    await $('#shareWelcomeClose').click();
    await $('#calculatorHome').waitFor();
    await $('#accountTip').waitFor();
    const tip=await $('#accountTip').innerText();
    for(const phrase of ['Accounts are optional','sync settings, favorites and saved builds across devices'])assert(tip.includes(phrase));
    assert.doesNotMatch(tip,/guest|separate on this device|bookmark|different URL|add to home screen/i);
    const link=await $('#accountLink').boundingBox(),box=await $('#accountTip').boundingBox();
    assert(box.y>=link.y+link.height && box.x>=0 && box.x+box.width<=width+1);
    assert(Math.abs((await $('#accountTip').evaluate(el=>parseFloat(getComputedStyle(el,'::before').left)))+box.x-link.x-link.width/2)<4);
    assert(await $('#supportTip').isHidden());
    await $('#accountTipClose').click();
    await $('#supportTip').waitFor();
    assert(await $('#accountTip').isHidden()&&await $('#shareWelcomeOverlay').isHidden());
    const support=await $('#supportOpen').boundingBox(),finalTip=await $('#supportTip').boundingBox();
    assert(finalTip.y>=support.y+support.height&&finalTip.x>=0&&finalTip.x+finalTip.width<=width+1);
    const pointer=await $('#supportTip').evaluate(el=>parseFloat(getComputedStyle(el,'::before').left));
    assert(Math.abs(pointer+finalTip.x-support.x-support.width/2)<4);
    assert.match(await $('#supportTip').innerText(),/ALL features.*ALWAYS be free.*ZERO ads/);
    await $('#supportTipClose').click();
    assert(await $('#supportOpen').evaluate(el=>el===document.activeElement));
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
      const columns=w>=2176?6:w>=1100?5:1;
      assert.deepEqual(rows,Array.from({length:Math.ceil(order.length/columns)},(_,i)=>Math.min(columns,order.length-i*columns)));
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
    assert(await $('#shareWelcomeOverlay').isHidden()&&await $('#supportTip').isHidden());
    assert.equal(await $('#accountTip').count(),0);

    // Reloading a new visit midway must not turn the unfinished tour into a second visit.
    if(width===393){
      await page.evaluate(()=>localStorage.clear());
      await page.goto(url+'?tool=home');await $('#shareWelcomeClose').waitFor();
      await page.reload();await $('#accountLink').waitFor();
      assert(await $('#shareWelcomeOverlay').isHidden()&&await $('#accountTip').isHidden()&&await $('#supportTip').isHidden());
      for(const old of ['pending','allow-repeat']){
        await page.evaluate(state=>localStorage.setItem('riven-calculator-share-prompt-seen-v1',state),old);
        await page.reload();await $('#accountLink').waitFor();
        assert(await $('#shareWelcomeOverlay').isHidden()&&await $('#accountTip').isHidden()&&await $('#supportTip').isHidden());
      }
    }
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
    await page.goto(url);await $('#weeklyApp').waitFor();
    assert.equal(await tour.count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'weekly');
    await $('#weeklyApp [data-calc-back]').click();await $('#calculatorHome').waitFor();
    assert(await $('[data-default-tool=weekly]').isChecked());
    assert(!await $('[data-default-tool=dashboard]').isChecked());
    await $('[data-default-tool=dashboard]').check();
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
    // Record even brief 400 ms effects. Avoid a timing-dependent assertion
    // after navigation and cover both cold and cached tool entries.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      const classes=document.body.classList,add=classes.add.bind(classes);
      window.omenVisits=[];
      classes.add=(...tokens)=>{
        if(tokens.includes('wally-omen'))window.omenVisits.push(document.documentElement.dataset.calculatorView);
        return add(...tokens);
      };
      Math.random=()=>.009999;
    });
    const omens=()=>page.evaluate(()=>window.omenVisits);
    const enter=async id=>{
      await $('[data-open-calculator="'+id+'"]').click();
      await $('#'+id+'App:not([aria-busy])').waitFor();
    };
    const hub=async id=>{
      await $('#'+id+'App [data-calc-back]').first().click();
      await $('#calculatorHome').waitFor();
    };
    await $('#tb').click();await $('#tl [data-k=wally]').click();
    assert.deepEqual(await omens(),[],'Selecting Wally does not trigger the effect');
    await enter('relic');
    assert.deepEqual(await omens(),['relic'],'Only one roll on a cold tool load');
    await hub('relic');
    assert.equal(await $('body.wally-omen').count(),0);
    await page.evaluate(()=>{Math.random=()=>.01});
    await enter('relic');await hub('relic');
    assert.deepEqual(await omens(),['relic'],'Exactly 1% is outside the threshold');
    await page.evaluate(()=>{Math.random=()=>0});
    await enter('relic');await hub('relic');
    await page.emulateMedia({reducedMotion:'reduce'});
    await enter('weekly');await hub('weekly');
    assert.deepEqual(await omens(),['relic','relic'],'A return visit rolls again. The hub and reduced motion do not.');
    console.log('Wally tool entry, cold-load deduplication, chance boundary and reduced motion passed.',width);
    // A personalized pre-EHP order should be preserved with the new tool appended.
    const previous=order.filter(id=>id!=='ehp').reverse();
    await page.evaluate(ids=>localStorage.setItem('codex-tool-order-v2',JSON.stringify(ids)),previous);
    await page.goto(url+'?tool=home');
    await $('#calculatorHome').waitFor();
    assert.deepEqual(await cards(),[...previous,'ehp']);
    assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tool-order-v2')),JSON.stringify(previous));
    if(width===1440){
      // Intercept both analytics URLs locally. Even the old configuration
      // URL being blocked must not interfere with a fresh guest launch.
      let requested=false;
      await page.route('**/js/goatcounterConfig.js*',r=>{requested=true;return r.abort()});
      await page.route('https://gc.zgo.at/**',r=>r.fulfill({contentType:'application/javascript',
        body:'window.counterAtExecution=window.goatcounter?.path'}));
      await page.goto(url+'?tool=relic');
      await page.waitForFunction(()=>window.codexLaunchReady&&window.counterAtExecution);
      assert.equal(await page.evaluate(()=>window.counterAtExecution),'/riven-calculator');
      assert.equal(requested,false);
      await page.route('https://gc.zgo.at/**',r=>r.abort('blockedbyclient'));
      for(const file of ['generated-launch','generated-home']){
        const route='**/js/'+file+'.js*',destination=url+'?tool=nightwave&lang=es#retry';
        await page.goto('about:blank');
        await page.route(route,r=>r.abort());
        await page.goto(destination);
        await $('#launchReload').waitFor();
        assert.match(await $('#launchReload').textContent(),/Volver a cargar/);
        assert.equal(await $('#nwCalculate:visible').count(),0);
        await page.unroute(route);
        await $('#launchReload').click();
        await page.waitForFunction(()=>window.codexLaunchReady);
        assert.equal(page.url(),destination);
        await $('#nwCalculate').click();
        await $('#nwResult').waitFor();
        assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tool-order-v2')),JSON.stringify(previous));
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
