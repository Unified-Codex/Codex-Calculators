// Exercise the fragment-preserving redirect as delivered, including its CSP.
import {strict as assert} from 'node:assert';
import {chromium} from 'playwright';
import relay from './www.mjs';
import {checkDisplay,functionalViewports} from '../scripts/browser/widescreen.mjs';

const source='https://www.unified-tools.com',target='https://unified-tools.com';
const setup='eyJ3IjowLCJjIjowLCJuYW1lIjoieHg+Iiwic2VsIjpbLTEsLTFdfQ==';
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
try{
  for(const viewport of functionalViewports){
    const context=await browser.newContext({viewport,screen:viewport,hasTouch:viewport.width===393});
    const unexpected=[];
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin===source){
        const reply=await relay.fetch(new Request(url));
        await route.fulfill({status:reply.status,headers:Object.fromEntries(reply.headers),body:await reply.text()});
      }else if(url.origin===target){
        if(route.request().headers().referer)unexpected.push('referrer');
        await route.fulfill({contentType:'text/html',body:'<!doctype html><title>Arrived</title>'});
      }else{unexpected.push(url.origin);await route.abort()}
    });
    const page=await context.newPage();
    await checkDisplay(page,viewport);
    for(const [from,to] of [
      ['/?tool=bounties&guest=1','/?tool=bounties&guest=1'],
      ['/Codex-Calculators/?tool=riven#setup='+setup,'/?tool=riven#setup='+encodeURIComponent(setup)],
      ['/account.html?tool=weekly&state=discard&code=discard#finish=discard','/?account=1&tool=weekly'],
      ['/?next=discard&access_token=discard#access_token=discard','/'],
      ['/privacy.html','/privacy.html'],['/move.html','/move.html']
    ]){
      await page.goto(source+from,{waitUntil:'commit'});
      await page.waitForURL(target+to,{timeout:7000});
      assert.equal(page.url(),target+to);
      assert.equal(await page.title(),'Arrived');
    }
    assert.deepEqual(unexpected,[]);
    await context.close();
    console.log(viewport.width,'www navigation kept public setup and removed login parameters');
  }
}finally{await browser.close()}
