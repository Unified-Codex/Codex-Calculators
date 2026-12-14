import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {functionalViewports,checkDisplay} from '../scripts/browser/widescreen.mjs';
import {checkToolIcons} from '../scripts/browser/icons.mjs';

// Use the real response headers from the production bundle in local workerd.
// Never reach a real account, analytics endpoint, feed or delivery service.
const site='http://127.0.0.1:8783/';
const browser=await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
try{
  for(const viewport of functionalViewports){
    const context=await browser.newContext({viewport,screen:viewport,locale:'en-US',reducedMotion:'reduce'});
    context.setDefaultTimeout(10000);
    await context.addInitScript(()=>{
      const local=window.fetch.bind(window);
      window.fetch=async(input,options)=>{
        const url=new URL(input.url||input,location.href);
        if(url.origin===location.origin)return local(input,options);
        if(url.pathname==='/api/load')return Response.json({owner:'a'.repeat(43),binding:'b'.repeat(43),
          revision:'test',prefs:{'codex-dashboard-intro-v1':'seen'}});
        throw Error('Offline fixture');
      };
      if(top===window)for(const key of ['codex-account-tip-v1','codex-dashboard-intro-v1','riven-calculator-share-prompt-seen-v1'])
        localStorage.setItem(key,'seen');
    });
    const page=await context.newPage();
    await page.goto(site+'?tool=home');
    await checkDisplay(page,viewport);
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:30000});
    await checkToolIcons(page);
    assert.equal(await page.title(),'Unified Tools');
    await page.goto(site+'?account=1&tool=home');
    const frame=page.frameLocator('#surface iframe');
    await frame.locator('.choice-icon-mask').first().waitFor();
    assert.equal(await frame.locator('html').evaluate(()=>self.origin),'null');
    await checkToolIcons(page,frame);
    assert.equal(await page.title(),'Unified Tools');
    await page.emulateMedia({forcedColors:'active'});
    await checkToolIcons(page,frame);
    await context.close();
    console.log('17 tool icons painted in guest, signed-in and high contrast views',viewport.width);
  }
}finally{await browser.close()}
