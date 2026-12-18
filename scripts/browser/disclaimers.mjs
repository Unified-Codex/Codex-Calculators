import assert from 'node:assert/strict';

// The outer patch notes or account pane must keep its scroll position and focus.
export async function checkDisclaimers(page,container){
  const $=selector=>page.locator(selector);
  const opener=$(container+' #disclaimersOpen');
  await opener.click();
  const menu=$('#disclaimersDialog[open]');
  await menu.waitFor();
  assert.deepEqual(await menu.locator('.legal-options button').allTextContents(),
    ['Privacy Policy','Terms of Service','AI Disclaimer']);
  for(const id of ['privacy','terms','aiDisclaimer']){
    const link=$('#'+id+'Open'),detail=$('#'+id+'Dialog');
    await link.press('Enter');
    await detail.waitFor();
    assert(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelectorAll('p').length>=3));
    if(id==='terms'){
      const policy=detail.locator('a[href="./privacy.html"]');
      assert(await policy.evaluate(link=>{
        const style=getComputedStyle(link);
        return style.display==='inline'&&style.padding==='0px'&&style.fontSize===getComputedStyle(link.parentElement).fontSize;
      }),'The Privacy Policy link should flow with the surrounding Terms text');
      await policy.click();
      await $('#privacyDialog[open]').waitFor();
      await $('#privacyDialog .legal-close').click();
      assert(await detail.isVisible());
    }
    await page.keyboard.press('Escape');
    await detail.waitFor({state:'hidden'});
    assert(await menu.isVisible());
    assert(await link.evaluate(el=>el===document.activeElement));
  }
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert(await opener.evaluate(el=>el===document.activeElement));
}
