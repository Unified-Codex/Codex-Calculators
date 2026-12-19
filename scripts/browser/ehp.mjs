import assert from 'node:assert/strict';

export default async function ehp({$,page,overflow,width}) {
  const preset = $('#ehpPreset'), total = $('#ehpTotal'), pin = $('#ehpPin');
  const inputs = $('#ehpSources input'), targets = $('#ehpSources select');
  const redirects = $('#ehpRedirections .ehp-percent input'), limits = $('#ehpRedirections label input');
  const redirect = redirects.first(), capacity = limits.first(), add = $('#ehpAddRedirection');
  const remove = $('#ehpRedirections button');
  const count = async expected => assert.equal(await total.textContent(), expected);
  const apply = async values => {
    for (const [id, value] of Object.entries(values)) await $('#ehp' + id).fill(String(value));
  };
  assert.equal(await preset.inputValue(), 'Excalibur');
  assert(await $('#ehpPreset option').count() >= 122);
  await count('1,406');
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
  assert(await capacity.isHidden() && await $('#ehpRedirectSummary').isHidden());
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
  await capacity.fill('-1');
  await count('—');
  assert(await pin.isDisabled() && await $('#ehpError').isVisible());
  await capacity.fill('0');
  await count('7,000');
  await capacity.fill('2000');
  await count('9,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '3,000');
  assert.equal(await $('#ehpGuardDR').innerText(), '66.67%');
  assert.equal(await $('#ehpHealthDR').innerText(), '75%');
  await capacity.fill('9500');
  await count('16,500');
  assert.equal(await $('#ehpShieldPart').innerText(), '2,500');
  await pin.click();
  await $('#ehpBypass').check();
  await count('14,500');
  assert.equal(await $('#ehpHealthPart').innerText(), '4,500');
  assert.equal(await $('#ehpDelta').innerText(), '0 EHP (0%)');
  await redirect.fill('0');
  await count('5,000');
  assert(await capacity.isHidden());
  await redirect.fill('50');
  await count('10,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '2,000');
  await $('#ehpReset').click();
  assert.equal(await redirect.inputValue(), '0');
  assert.equal(await capacity.inputValue(), '');
  await $('#ehpRestore').click();
  await count('14,500');
  assert.equal(await capacity.inputValue(), '9500');
  assert.equal(await redirect.inputValue(), '90');
  await $('#ehpBypass').uncheck();
  await capacity.fill('');
  await count('70,000');
  await $('#ehpClear').click();
  await add.press('Enter');
  assert(await redirects.last().evaluate(el => el === document.activeElement));
  assert.equal(await redirects.count(), 2);
  assert(await limits.last().isHidden());
  await redirects.last().fill('50');
  await count('140,000');
  assert.equal(await $('#ehpGuardDR').innerText(), '95%');
  assert.equal(await $('#ehpRedirected').innerText(), '133,000');
  await redirect.fill('50');
  await count('28,000');
  assert.equal(await $('#ehpGuardPart').innerText(), '4,000');
  await capacity.fill('5500');
  await limits.last().fill('4000');
  await count('16,500');
  assert.equal(await $('#ehpRedirected').innerText(), '9,500');
  await pin.click();
  await limits.last().fill('-1');
  await count('—');
  assert.equal(await limits.last().getAttribute('aria-invalid'), 'true');
  await redirects.last().fill('0');
  assert(await limits.last().isHidden());
  await count('12,500');
  await redirects.last().fill('100');
  await count('—');
  await remove.last().click();
  assert(await redirect.evaluate(el => el === document.activeElement));
  await count('12,500');
  assert(await remove.isHidden());
  await $('#ehpRestore').click();
  await count('16,500');
  assert.equal(await limits.last().inputValue(), '4000');
  await remove.first().click();
  assert.equal(await capacity.inputValue(), '4000');
  assert.equal(await redirect.getAttribute('aria-label'), 'Damage redirection 1 (%)');
  await count('11,000');
  for (let i = 1; i < 8; i++) await add.click();
  assert(await add.isDisabled() && await $('#ehpAdd').isEnabled());
  assert.equal(await redirects.count(), 8);
  await remove.last().click();
  assert(await add.isEnabled());
  await $('#ehpClear').click();
  await $('#ehpReset').click();
  assert.equal(await redirects.count(), 1);
  assert.equal(await redirect.inputValue(), '0');
  assert(await capacity.isHidden());
  await apply({Health:0, Armor:0, Shields:0, Overguard:0});
  await count('0');
  await apply({Health:1000});
  await inputs.fill('99.995');
  assert.equal(await $('#ehpHealthDR').textContent(), '>99.99%');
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
    await capacity.fill('2000');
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
              row.querySelector('label input').getAttribute('aria-label') !== words.capacity + ' ' + n ||
              row.querySelector('label input').placeholder !== words.unlimited) missing.push(lang + ' redirection ' + n);
        }
        if (app.querySelector('#ehpGuardPart').textContent !== new Intl.NumberFormat(lang).format(4000))
          missing.push(lang + ' redirection');
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 2)
          missing.push(lang + ' overflow');
      }
      return missing;
    });
    assert.deepEqual(failures, []);
  }
  await $('.ehp-info summary').click();
  await preset.selectOption('Excalibur');
  await count('1,406');
}
