(() => {
  'use strict';
  const el = id => document.getElementById('ehp' + id);
  const app = el('App');
  if (!app || app.dataset.initialized) return;
  app.dataset.initialized = 'true';

  const model = window.ehpModel, frames = window.ehpFrames;
  const preset = el('Preset'), sources = el('Sources'), bypass = el('Bypass');
  const redirection = el('Redirection'), capacity = el('Capacity'), halo = el('Halo');
  const haloPercent = 90;
  const fields = {health:el('Health'), shields:el('Shields'), armor:el('Armor'), overguard:el('Overguard')};
  const rings = app.querySelectorAll('[data-layer]');
  // Both drafts stay in this view. Nothing is sent to a profile or written to storage.
  let pinned = null, words, number, percent, scientific;
  const amount = value => value == null ? '—' :
    value >= 1e12 || (value > 0 && value < 0.01) ? scientific.format(value) : number.format(value);
  // Display near-immunity without rounding the damage reduction up to 100%.
  const reduction = taken => taken <= 0.00005 + Number.EPSILON ? '>' + percent.format(0.9999) : percent.format(1 - taken);

  function localizeRows() {
    const rows = [...sources.children];
    rows.forEach((row, i) => {
      const label = key => words[key].replace('{n}', number.format(i + 1));
      const select = row.querySelector('select'), remove = row.querySelector('button');
      row.querySelector('input').setAttribute('aria-label', label('source'));
      select.setAttribute('aria-label', label('target'));
      for (const option of select.options) option.textContent = words[option.value];
      remove.setAttribute('aria-label', label('remove'));
      remove.title = label('remove');
      remove.hidden = rows.length === 1;
    });
    el('Add').disabled = rows.length >= model.maxSources;
  }

  function addSource({percent = 0, target = 'both'} = {}) {
    const row = el('Source').content.firstElementChild.cloneNode(true);
    const select = row.querySelector('select'), input = row.querySelector('input');
    for (const id of model.targets) select.add(new Option(words[id], id));
    select.value = target;
    input.value = percent;
    row.querySelector('button').addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      localizeRows();
      next.querySelector('input').focus();
      draw();
    });
    sources.append(row);
    return input;
  }

  function load(build) {
    preset.value = build.name;
    for (const [key, field] of Object.entries(fields)) field.value = build[key];
    redirection.value = build.redirection;
    capacity.value = build.capacity ?? '';
    sources.replaceChildren();
    for (const source of build.sources) addSource(source);
    localizeRows();
    draw();
  }

  function reset() {
    const name = preset.value;
    const [health, shields, armor] = frames[name];
    load({name, health, shields, armor, overguard:0, redirection:0, sources:[{percent:0, target:'both'}]});
  }

  function readBuild() {
    let message = '';
    function read(field, valid, error, hint) {
      const value = field.valueAsNumber;
      if (!valid(value)) {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', 'ehpError');
        message ||= error;
      } else {
        field.removeAttribute('aria-invalid');
        if (hint) field.setAttribute('aria-describedby', hint);
        else field.removeAttribute('aria-describedby');
      }
      return value;
    }
    const build = {name:preset.value};
    const statError = words.statError.replace('{max}', number.format(model.maxStat));
    for (const [key, field] of Object.entries(fields)) {
      build[key] = read(field, model.validStat, statError);
    }
    build.sources = [...sources.children].map(row => ({
      percent:read(row.querySelector('input'), model.validPercent, words.drError),
      target:row.querySelector('select').value
    }));
    build.redirection = read(redirection, model.validPercent, words.drError, 'ehpRedirectHint');
    const active = build.redirection > 0 && model.validPercent(build.redirection);
    halo.setAttribute('aria-pressed', String(build.redirection === haloPercent));
    el('CapacityRow').hidden = !active;
    if (active && (capacity.value || capacity.validity.badInput)) {
      build.capacity = read(capacity, model.validStat, statError);
    } else {
      capacity.removeAttribute('aria-invalid');
      capacity.removeAttribute('aria-describedby');
      build.capacity = null;
    }
    el('Error').textContent = message;
    return message ? null : build;
  }

  function comparison(result) {
    el('Pin').hidden = !!pinned;
    el('Pin').disabled = !result;
    el('Comparison').hidden = !pinned;
    const delta = el('Delta');
    delta.hidden = !pinned || !result;
    if (!pinned) return;
    // Use the same incoming damage scenario for both sides, even after a toggle.
    const base = model.calculate(pinned, bypass.checked).total;
    el('Baseline').textContent = pinned.name + ' · ' + amount(base) + ' EHP';
    if (!result) return;
    const difference = result.total - base;
    const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
    const change = base ? Math.abs(difference) / base : null;
    const ratio = Number.isFinite(change) && change < 1e10 ? ' (' + sign + percent.format(change) + ')' : '';
    delta.textContent = sign + amount(Math.abs(difference)) + ' EHP' + ratio;
    delta.dataset.direction = Math.sign(difference);
  }

  function draw() {
    const build = readBuild();
    const result = build && model.calculate(build, bypass.checked);
    const total = el('Total');
    total.textContent = amount(result?.total);
    total.classList.toggle('ehp-long', total.textContent.length > 8);
    el('ArmorDR').textContent = result ? reduction(1 - result.armorReduction) : '';
    el('HealthDR').textContent = result && build.health ? reduction(result.healthTaken) : '—';
    el('ShieldDR').textContent = result?.shields ? reduction(result.shieldTaken) : '—';
    el('GuardDR').textContent = result?.overguard ? reduction(result.guardTaken) : '—';
    el('RedirectSummary').hidden = !result || !build.redirection;
    el('Redirected').textContent = amount(result?.redirected);
    el('HealthPart').textContent = amount(result?.health);
    el('ShieldPart').textContent = amount(result?.shields);
    el('GuardPart').textContent = amount(result?.overguard);
    let offset = 0;
    for (const ring of rings) {
      const size = result?.total ? result[ring.dataset.layer] / result.total * 100 : 0;
      ring.setAttribute('stroke-dasharray', size + ' 100');
      ring.setAttribute('stroke-dashoffset', -offset);
      offset += size;
    }
    comparison(result);
  }

  function translate() {
    const lang = window.codexResolvedLanguage();
    words = window.ehpWords[lang] || window.ehpWords.en;
    number = new Intl.NumberFormat(lang, {maximumFractionDigits:2});
    percent = new Intl.NumberFormat(lang, {style:'percent', maximumFractionDigits:2});
    scientific = new Intl.NumberFormat(lang, {notation:'scientific', maximumFractionDigits:3});
    capacity.placeholder = words.unlimited;
    el('HaloValue').textContent = percent.format(haloPercent / 100);
    for (const node of app.querySelectorAll('[data-ehp]')) node.textContent = words[node.dataset.ehp];
    localizeRows();
  }

  for (const name of Object.keys(frames)) preset.add(new Option(name, name));
  preset.value = 'Excalibur';
  for (const field of Object.values(fields)) {
    field.max = model.maxStat;
    field.addEventListener('input', draw);
  }
  preset.addEventListener('change', reset);
  el('Reset').addEventListener('click', reset);
  sources.addEventListener('input', draw);
  capacity.max = model.maxStat;
  capacity.addEventListener('input', draw);
  redirection.addEventListener('input', draw);
  halo.addEventListener('click', () => {
    redirection.value = redirection.valueAsNumber === haloPercent ? 0 : haloPercent;
    draw();
  });
  bypass.addEventListener('change', draw);
  el('Add').addEventListener('click', () => {
    const input = addSource();
    localizeRows();
    input.select();
    draw();
  });
  el('Pin').addEventListener('click', () => {
    pinned = readBuild();
    draw();
    if (pinned) el('Restore').focus({preventScroll:true});
  });
  el('Restore').addEventListener('click', () => load(pinned));
  el('Clear').addEventListener('click', () => {
    pinned = null;
    draw();
    (el('Pin').disabled ? app.querySelector('[aria-invalid]') : el('Pin')).focus();
  });
  document.addEventListener('codex-language-changed', () => { translate(); draw(); });
  translate();
  reset();
})();
