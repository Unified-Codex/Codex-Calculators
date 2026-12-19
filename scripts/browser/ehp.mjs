import assert from 'node:assert/strict';

export default async function ehp({$,page,overflow,width}) {
  const preset = $('#ehpPreset'), total = $('#ehpTotal'), pin = $('#ehpPin');
  const inputs = $('#ehpSources input'), targets = $('#ehpSources select');
  const redirects = $('#ehpRedirections input');
  const redirect = redirects.first(), add = $('#ehpAddRedirection');
  const guardMultiplier = $('#ehpGuardMultiplier'), shieldMultiplier = $('#ehpShieldMultiplier');
  const healthMultiplier = $('#ehpHealthMultiplier');
  const remove = $('#ehpRedirections button');
  const count = async expected => assert.equal(await total.textContent(), expected);
  const apply = async values => {
    for (const [id, value] of Object.entries(values)) await $('#ehp' + id).fill(String(value));
  };
  const stats = $('.ehp-stats input'), dialog = $('#ehpRedirectionDialog');
  const references = $('#ehpNotice button');
  assert.equal(await $('#ehpPreset option:checked').innerText(), 'Misc.');
  assert(await $('#ehpPreset option').count() >= 123);
  assert.deepEqual(await stats.evaluateAll(fields => fields.map(field => field.value)), ['', '', '', '']);
  await count('0');
  assert.deepEqual(await $('.ehp-extra h2').allTextContents().then(labels => labels.map(v => v.trim())),
    ['Damage Reduction', 'Damage Redirection']);
  assert.equal(await $('.ehp-extra p').count(), 0);
  assert.equal(await references.count(), 2);
  assert.match(await $('#ehpNotice').innerText(), /90% paired with another 90% is 99%/);
  await apply({Overguard:1000});
  await redirect.fill('90');
  await add.click();
  await redirects.last().fill('90');
  await count('100,000');
  assert.equal(await guardMultiplier.innerText(), '100×');
  assert.equal(await $('#ehpGuardDR').innerText(), '99%');
  await pin.click();
  await references.last().press('Enter');
  assert(await dialog.isVisible());
  assert.equal(await $('#ehpSourceList li').count(), 9);
  const listText = await $('#ehpSourceList').innerText();
  for (const name of ['Parasitic Link','Trinity · Link','Warding Halo','Merulina','Shield of Shadows',
    'Deceptive Bond','Electromagnetic Shielding','Ancient Protector Specter','Marrow']) assert(listText.includes(name), name);
  await $('#ehpSourceList li').last().scrollIntoViewIfNeeded();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert(await references.last().evaluate(el => el === document.activeElement));
  await references.first().click();
  assert.equal(await $('.ehp-list-body').evaluate(el => el.scrollTop), 0);
  await $('#ehpListClose').click();
  await $('#ehpRedirectionTitle button').click();
  assert(await dialog.isVisible());
  await page.mouse.click(2, 2);
  await dialog.waitFor({state:'hidden'});
  await count('100,000');
  await preset.selectOption('Excalibur');
  assert.equal(await $('#ehpBaseline').innerText(), 'Misc. · 100,000 EHP');
  await $('#ehpRestore').click();
  assert.deepEqual(await stats.evaluateAll(fields => fields.map(field => field.value)), ['', '', '', '1000']);
  await count('100,000');
  await $('#ehpClear').click();
  await $('#ehpReset').click();
  await count('0');
  assert.deepEqual(await stats.evaluateAll(fields => fields.map(field => field.value)), ['', '', '', '']);
  await preset.selectOption('Excalibur');
  await count('1,406');
  assert.equal(await healthMultiplier.innerText(), '1.8×');
  assert.equal(await shieldMultiplier.innerText(), '2×');
  assert.equal(await guardMultiplier.innerText(), '—');
  assert.equal(await $('#ehpHealthPart').innerText(), '666');
  assert.equal(await $('#ehpShieldPart').innerText(), '740');
  await preset.selectOption('Nidus Prime');
  await count('2,543.75');
  assert.equal(await $('#ehpShieldDR').textContent(), '—');
  await preset.selectOption('Hildryn Prime');
  assert.equal(await $('#ehpShields').inputValue(), '1880');
  await apply({Health:1000, Armor:300, Shields:500, Overguard:400});
  await count('3,400');
  await pin.click();
  await inputs.first().fill('50');
  await count('6,400');
  assert.equal(await $('#ehpDelta').innerText(), '+3,000 EHP (+88.24%)');
  await $('#ehpAdd').press('Enter');
  assert(await inputs.last().evaluate(el => el === document.activeElement));
  await inputs.last().fill('75');
  await targets.last().selectOption('shields');
  await count('12,400');
  assert.equal(await $('#ehpShieldDR').innerText(), '93.75%');
  assert.equal(await $('#ehpGuardDR').innerText(), '0%');
  assert.equal(await $('#ehpGuardPart').innerText(), '400');
  const coverage = await $('.ehp-chart [data-layer]').evaluateAll(rings =>
    rings.reduce((sum, ring) => sum + parseFloat(ring.getAttribute('stroke-dasharray')), 0));
  assert(Math.abs(coverage - 100) < 0.001);
  await $('#ehpBypass').check();
  await count('4,400');
  assert.equal(await $('#ehpBaseline').textContent(), 'Hildryn Prime · 2,400 EHP');
  assert.equal(await $('#ehpShieldPart').textContent(), '0');
  await $('#ehpBypass').uncheck();
  await targets.last().selectOption('health');
  await count('18,400');
  await $('#ehpSources button').last().click();
  await count('6,400');
  assert.equal(await inputs.count(), 1);
  assert(await $('#ehpSources button').isHidden());
  await preset.selectOption('Rhino');
  assert.equal(await $('#ehpOverguard').inputValue(), '0');
  assert.match(await $('#ehpDelta').textContent(), /^−/);
  await $('#ehpRestore').click();
  await count('3,400');
  assert.equal(await preset.inputValue(), 'Hildryn Prime');
  assert.equal(await $('#ehpDelta').textContent(), '0 EHP (0%)');
  await $('#ehpClear').click();
  for (const [field, value] of [[$('#ehpHealth'), ''], [$('#ehpArmor'), '-1'], [inputs, '100'], [redirect,'100'], [redirect,'-1']]) {
    const previous = await field.inputValue();
    await field.fill(value);
    await count('—');
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert(await pin.isDisabled() && await $('#ehpError').isVisible());
    await field.fill(previous);
    await count('3,400');
  }
  assert(await $('#ehpRedirectSummary').isHidden());
  assert.equal(await $('.ehp-bypass').innerText(), 'Ignore shields');
  assert.equal(await $('.ehp-breakdown thead th').nth(2).textContent(), 'EHP Multiplier');
  await apply({Overguard:1000});
  await inputs.fill('50');
  await count('7,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '1,000');
  assert.equal(await $('#ehpHalo').count(), 0);
  await redirect.fill('90');
  await count('70,000');
  assert.equal(await redirect.inputValue(), '90');
  assert.equal(await $('#ehpRedirected').innerText(), '63,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '10,000');
  assert.equal(await $('#ehpGuardDR').innerText(), '90%');
  assert.equal(await $('#ehpHealthDR').innerText(), '97.5%');
  assert.equal(await $('#ehpShieldDR').innerText(), '97.5%');
  assert.equal(await guardMultiplier.innerText(), '10×');
  assert.equal(await healthMultiplier.innerText(), '40×');
  assert.equal(await shieldMultiplier.innerText(), '40×');
  assert.equal(await redirects.count(), 1);
  await pin.click();
  await $('#ehpBypass').check();
  await count('50,000');
  assert.equal(await shieldMultiplier.innerText(), '—');
  assert.equal(await $('#ehpBaseline').innerText(), 'Hildryn Prime · 50,000 EHP');
  assert.equal(await $('#ehpDelta').innerText(), '0 EHP (0%)');
  await redirect.fill('0');
  await count('5,000');
  assert.equal(await guardMultiplier.innerText(), '1×');
  await redirect.fill('50');
  await count('10,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '2,000');
  await $('#ehpReset').click();
  assert.equal(await redirect.inputValue(), '0');
  await $('#ehpRestore').click();
  await count('50,000');
  assert.equal(await redirect.inputValue(), '90');
  await $('#ehpBypass').uncheck();
  await count('70,000');
  await $('#ehpClear').click();
  await add.press('Enter');
  assert(await redirects.last().evaluate(el => el === document.activeElement));
  assert.equal(await redirects.count(), 2);
  await redirects.last().fill('50');
  await count('140,000');
  assert.equal(await $('#ehpGuardDR').innerText(), '95%');
  assert.equal(await $('#ehpRedirected').innerText(), '133,000');
  await redirect.fill('50');
  await count('28,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '4,000');
  assert.equal(await guardMultiplier.innerText(), '4×');
  assert.equal(await $('#ehpRedirected').innerText(), '21,000');
  await pin.click();
  await redirects.last().fill('-1');
  await count('—');
  assert.equal(await redirects.last().getAttribute('aria-invalid'), 'true');
  assert.equal(await guardMultiplier.innerText(), '—');
  await redirects.last().fill('0');
  await count('14,000');
  await redirects.last().fill('100');
  await count('—');
  await remove.last().click();
  assert(await redirect.evaluate(el => el === document.activeElement));
  await count('14,000');
  assert(await remove.isHidden());
  await $('#ehpRestore').click();
  await count('28,000');
  assert.equal(await redirects.last().inputValue(), '50');
  await remove.first().click();
  assert.equal(await redirect.getAttribute('aria-label'), 'Damage Redirection 1 (%)');
  await count('14,000');
  for (let i = 1; i < 8; i++) await add.click();
  assert(await add.isDisabled() && await $('#ehpAdd').isEnabled());
  assert.equal(await redirects.count(), 8);
  await remove.last().click();
  assert(await add.isEnabled());
  await $('#ehpClear').click();
  await $('#ehpReset').click();
  assert.equal(await redirects.count(), 1);
  assert.equal(await redirect.inputValue(), '0');
  assert.equal(await guardMultiplier.innerText(), '—');
  await apply({Health:0, Armor:0, Shields:0, Overguard:0});
  await count('0');
  await apply({Health:1000});
  await inputs.fill('99.995');
  assert.equal(await $('#ehpHealthDR').textContent(), '>99.99%');
  assert.equal(await healthMultiplier.innerText(), '20,000×');
  assert(!/Infinity|NaN/.test(await total.textContent()));
  await apply({Health:0});
  await inputs.fill('0');
  await pin.click();
  await apply({Health:90});
  await inputs.fill('62.5');
  await count('240');
  assert.equal(await $('#ehpDelta').innerText(), '+240 EHP');
  await $('#ehpClear').click();
  await $('#ehpReset').click();
  assert.equal(await $('#ehpShields').inputValue(), '1880');
  await $('.ehp-info summary').click();
  assert.match(await $('.ehp-info').innerText(), /300/);
  if (width === 393) {
    // Keep the live total visible above the active input in the tall phone layout.
    await inputs.evaluate(el => el.scrollIntoView({block:'center'}));
    const summary = await $('.ehp-summary').boundingBox(), input = await inputs.boundingBox();
    assert(summary.y >= 0 && summary.y + summary.height < input.y);
  }
  assert(await overflow() <= 2);
  if (width === 1440 || width === 393) {
    await apply({Overguard:1000});
    await redirect.fill('90');
    await add.click();
    await redirects.last().fill('50');
    const failures = await page.evaluate(async () => {
      const language = document.getElementById('rivenLanguage'), saved = language.value;
      const missing = [];
      for (const code of [...window.codexSupportedLanguages, saved]) {
        language.value = code;
        language.dispatchEvent(new Event('change', {bubbles:true}));
        for (let n = 0; n < 150 && language.hasAttribute('aria-busy'); n++)
          await new Promise(done => setTimeout(done, 20));
        const lang = window.codexResolvedLanguage(), words = window.ehpWords[lang];
        if (code !== 'auto' && lang !== code) missing.push(code);
        const app = document.getElementById('ehpApp');
        if (app.querySelector('#ehpPreset option').textContent !== words.misc ||
            app.querySelector('#ehpNotice').textContent !== words.notice.replace(/[\[\]*]/g, '') ||
            app.querySelectorAll('#ehpNotice button').length !== 2 ||
            app.querySelector('#ehpListClose').getAttribute('aria-label') !== words.close ||
            app.querySelector('#ehpSourceList li span').textContent !== words.nidus)
          missing.push(lang + ' source reference');
        for (const label of app.querySelectorAll('[data-ehp]')) {
          if (label.textContent !== words[label.dataset.ehp]) missing.push(lang + ' ' + label.dataset.ehp);
        }
        const dr = app.querySelector('#ehpSources input');
        if (dr.getAttribute('aria-label') !== words.source.replace('{n}', new Intl.NumberFormat(lang).format(1)))
          missing.push(lang + ' DR label');
        if (app.querySelector('#ehpPreset').value !== 'Hildryn Prime') missing.push(lang + ' preset');
        for (const [i,row] of [...app.querySelectorAll('#ehpRedirections .ehp-source')].entries()) {
          const n = new Intl.NumberFormat(lang).format(i + 1);
          if (row.querySelector('input').getAttribute('aria-label') !== words.redirection + ' ' + n + ' (%)' ||
              row.querySelector('button').getAttribute('aria-label') !== words.removeRedirect.replace('{n}', n) ||
              row.querySelectorAll('input').length !== 1) missing.push(lang + ' redirection ' + n);
        }
        const fmt = new Intl.NumberFormat(lang);
        if (app.querySelector('#ehpGuardMultiplier').textContent !== fmt.format(20) + '×' ||
            app.querySelector('#ehpGuardPart').textContent !== fmt.format(20000))
          missing.push(lang + ' redirection');
        const table = app.querySelector('.ehp-table-wrap');
        if (getComputedStyle(table).direction !== (lang === 'ar' ? 'rtl' : 'ltr'))
          missing.push(lang + ' table direction');
        if (table.scrollWidth > table.clientWidth + 2 ||
            document.documentElement.scrollWidth > document.documentElement.clientWidth + 2)
          missing.push(lang + ' overflow');
      }
      return missing;
    });
    assert.deepEqual(failures, []);
  }
  await $('.ehp-info summary').click();
  await preset.selectOption('');
  await count('0');
}
