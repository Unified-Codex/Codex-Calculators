import {chromium} from 'playwright';
import {fake} from './fixture.mjs';
import {handle} from './routes.mjs';
import assert from 'node:assert/strict';
import {random} from './identity.mjs';
const {env,origin,email,password,rows}=fake();
const browser=await chromium.launch();
const issues=[];
async function setup(size) {
  const context=await browser.newContext({viewport:size});
  await context.route('**/*',async route=>{
    const r=route.request(),url=new URL(r.url());
    if(url.origin!==origin)return route.abort();
    const headers=await r.allHeaders();
    if(url.pathname==='/tools.html')headers['sec-fetch-dest']='iframe';
    const req=new Request(url,{method:r.method(),body:r.postDataBuffer(),headers});
    const res=await handle(req,env);
    await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
  });
  context.on('page',page=>{
    page.setDefaultTimeout(9000);
    page.on('pageerror',err=>issues.push(err.name+' '+(err.stack||'').split('\n')[1]?.split('?')[0].slice(0,120)));
    page.on('console',log=>{
      if(log.type()==='error'&&/content security policy/i.test(log.text()))issues.push('CSP violation '+log.text().slice(0,105));
    });
  });
  return context;
}
async function open(context,id){
  const page=await context.newPage();
  await page.goto(origin);
  if(id) {
    await page.fill('#loginId',id);await page.fill('#password',password);
    await page.click('#submit');
  }
  await page.waitForSelector('iframe[aria-busy=false], iframe:not([aria-busy])');
  assert.equal(await page.evaluate(()=>document.cookie==='' && !localStorage.length && !sessionStorage.length),true);
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument===null),true);
  const frame=page.frameLocator('iframe');
  assert.equal(await frame.locator('body').evaluate(async()=>{
    try{await fetch('/api/load',{method:'POST',headers:{'Content-Type':'application/json','X-Codex':'1'},body:'{}'});return true}catch{return false}
  }),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  return {page,frame};
}
async function home(frame) {
  await frame.locator('#dashGotIt').click();
  await frame.locator('#dashboardApp [data-calc-back]').click();
  await frame.locator('#tb').waitFor({state:'visible'});
}
try {
  const desktop=await setup({width:1440,height:900});
  const mobile=await setup({width:375,height:780});
  const a=await open(desktop,email);
  await home(a.frame);
  await a.frame.locator('#tb').click();
  await a.frame.locator('#tl [data-k="gold"]').click();
  await a.frame.locator('[data-default-tool="weekly"]').check();
  await a.page.waitForFunction(()=>document.querySelector('#status').textContent==='Synced');
  assert.equal([...rows.values()][0].preferences['rc-pal'],'gold');
  const b=await open(mobile,email);
  await b.frame.locator('#weeklyApp').waitFor({state:'visible'});
  assert.equal(await b.frame.locator('html').getAttribute('data-pal'),'gold');
  console.log('Desktop to mobile theme and default page restored, opaque frame denied API access.');
  const other=await open(desktop);
  await a.page.click('#logout');
  await a.page.waitForSelector('#loginId');
  await other.page.waitForSelector('#loginId');
  assert.equal(await a.page.locator('iframe').count(),0);
  assert.equal((await desktop.cookies()).length,0);
  const fresh=await open(desktop,random()+'@example.invalid');
  assert.notEqual(await fresh.frame.locator('html').getAttribute('data-pal'),'gold');
  await fresh.frame.locator('#dashGotIt').waitFor({state:'visible'});
  console.log('Sign-out cleared both tabs. Second user received a fresh dashboard.');
  assert.deepEqual(issues,[]);
} finally {
  console.log('Browser errors',issues.slice(0,5));
  await browser.close();
}
