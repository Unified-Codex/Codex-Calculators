import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';

// An independent origin profile keeps this exercise out of the normal feed counters.
export default async function preferences(browser,url){
  const ctx=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    await ctx.route('https://**',route=>route.abort());
    await installFeeds(ctx);
    const errors=[];
    const tabs=await Promise.all([ctx.newPage(),ctx.newPage()]);
    for(const tab of tabs){
      tab.setDefaultTimeout(8000);
      tab.on('pageerror',err=>errors.push(err.message));
    }
    const [a,b]=tabs;
    const open=async(tab,id)=>{
      await tab.goto(url+'?tool='+id);
      await tab.waitForFunction(id=>!document.getElementById(id+'App').hasAttribute('aria-busy'),id);
      await tab.evaluate(()=>document.querySelector('#shareWelcomeClose').click());
    };
    for(const [id,selector,key,field] of [
      ['circuit','#circuitWeekCards .circuit-star','codex-circuit-wishlist-v1','steel'],
      ['bounties','#btBoards [data-board="n"] article > button','codex-bounties-v1',''],
      ['arbitrations','#arbRows .ar-star','codex-arbitrations-v1','favorites'],
      ['fissures','#fxRows .fx-star','codex-fissure-favorites-v1','nodes']
    ]){
      await open(a,id);await open(b,id);
      for(const tab of tabs)await tab.locator(selector).first().waitFor({state:'attached'});
      await a.locator(selector).first().evaluate(el=>el.click());
      await b.waitForFunction(selector=>document.querySelector(selector+'[aria-pressed="true"]'),selector);
      if(id==='fissures')await b.locator('#fxModes [data-mode="1"]').evaluate(el=>el.click());
      await b.locator(selector+'[aria-pressed="false"]').first().evaluate(el=>el.click());
      const stored=await a.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.equal((field?stored[field]:stored).length,2,id+' lost a favorite');
    }
    const settings='codex-loadout-settings-v1',catalog='codex-loadout-catalog-v2';
    await open(a,'loadout');await a.waitForFunction(k=>!!localStorage.getItem(k),catalog);
    await open(b,'loadout');
    await a.locator('#lrExcludeList input').first().evaluate(el=>el.click());
    await b.waitForFunction(()=>document.querySelector('#lrExcludeList input:checked'));
    await b.locator('#lrRollAll').evaluate(el=>el.click());
    assert.equal((await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),settings)).excluded.length,1);
    await b.close();
    const name=await a.evaluate(([sk,ck])=>{
      const s=JSON.parse(localStorage.getItem(sk)),c=JSON.parse(localStorage.getItem(ck));
      s.rolls.warframe=c.categories.warframe[5];s.locks=['warframe'];
      for(const key in c.categories)c.categories[key]=c.categories[key].slice(0,1);
      localStorage.setItem(sk,JSON.stringify(s));localStorage.setItem(ck,JSON.stringify(c));
      localStorage.setItem('codex-tools-default-page-v1','relic');
      return s.rolls.warframe.name;
    },[settings,catalog]);
    await open(a,'loadout');
    await a.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).categories.primary.length>=75,catalog);
    const restored=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),settings);
    assert.equal(restored.rolls.warframe.name,name);
    assert.deepEqual(restored.locks,['warframe']);
    const share=Buffer.from(JSON.stringify({rank:0,w:0,c:3,sel:[11,8,10,30]})).toString('base64url');
    await a.goto(url+'#setup='+share);
    await a.waitForFunction(()=>document.documentElement.dataset.calculatorView==='riven'&&document.querySelector('#toolStatus').textContent.includes('loaded'));
    assert.equal(await a.evaluate(()=>setupSnapshot().rank),0);
    await a.evaluate(()=>{
      const original=Storage.prototype.setItem;
      try{
        Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
        window.codexPreferences.write('codex-test','value');
      }finally{Storage.prototype.setItem=original}
    });
    assert(await a.locator('#storageWarning').isVisible());
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
