(() => {
  'use strict';
  const el = id => document.getElementById('ehp' + id);
  const app = el('App');
  if (!app || app.dataset.initialized) return;
  app.dataset.initialized = 'true';

  const model = window.ehpModel, frames = window.ehpFrames;
  const preset = el('Preset'), sources = el('Sources'), bypass = el('Bypass');
  const redirections = el('Redirections');
  const groups = [
    {list:sources, key:'sources', add:el('Add')},
    {list:redirections, key:'redirections', add:el('AddRedirection')}
  ];
  const fields = {health:el('Health'), shields:el('Shields'), armor:el('Armor'), overguard:el('Overguard')};
  const rings = app.querySelectorAll('[data-layer]');
  // Both drafts stay in this view. Nothing is sent to a profile or written to storage.
  let pinned = null, words, number, percent, scientific;
  const amount = value => value == null ? '—' :
    value >= 1e12 || (value > 0 && value < 0.01) ? scientific.format(value) : number.format(value);
  // Display near-immunity without rounding the damage reduction up to 100%.
  const reduction = taken => taken <= 0.00005 + Number.EPSILON ? '>' + percent.format(0.9999) : percent.format(1 - taken);

  function localizeRows({list, add}) {
    const rows = [...list.children];
    rows.forEach((row, i) => {
      const n = number.format(i + 1);
      const label = key => words[key].replace('{n}', n);
      const input = row.querySelector('input'), remove = row.querySelector('button');
      if (list === redirections) {
        input.setAttribute('aria-label', words.redirection + ' ' + n + ' (%)');
        const capacity = row.querySelector('label input');
        row.querySelector('label span').textContent = words.capacity;
        capacity.setAttribute('aria-label', words.capacity + ' ' + n);
        capacity.placeholder = words.unlimited;
        remove.title = label('removeRedirect');
      } else {
        input.setAttribute('aria-label', label('source'));
        const select = row.querySelector('select');
        select.setAttribute('aria-label', label('target'));
        for (const option of select.options) option.textContent = words[option.value];
        remove.title = label('remove');
      }
      remove.setAttribute('aria-label', remove.title);
      remove.hidden = rows.length === 1;
    });
    add.disabled = rows.length >= model.maxSources;
  }

  function addSource(group, source = {percent:0}) {
    const row = el('Source').content.firstElementChild.cloneNode(true);
    const input = row.querySelector('input'), remove = row.querySelector('button');
    input.value = source.percent;
    if (group.list === redirections) {
      const label = el('Capacity').content.firstElementChild.cloneNode(true);
      const capacity = label.querySelector('input');
      capacity.max = model.maxStat;
      capacity.value = source.capacity ?? '';
      remove.before(label);
    } else {
      const select = document.createElement('select');
      for (const id of model.targets) select.add(new Option(words[id], id));
      select.value = source.target ?? 'both';
      remove.before(select);
    }
    remove.addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      localizeRows(group);
      next.querySelector('input').focus();
      draw();
    });
    group.list.append(row);
    return input;
  }

  function load(build) {
    preset.value = build.name;
    for (const [key, field] of Object.entries(fields)) field.value = build[key];
    for (const group of groups) {
      group.list.replaceChildren();
      for (const source of build[group.key]) addSource(group, source);
      localizeRows(group);
    }
    draw();
  }

  function reset() {
    const name = preset.value;
    const [health, shields, armor] = frames[name];
    load({name, health, shields, armor, overguard:0, sources:[{percent:0}], redirections:[{percent:0}]});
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
    build.redirections = [...redirections.children].map(row => {
      const percent = read(row.querySelector('input'), model.validPercent, words.drError, 'ehpRedirectHint');
      const label = row.querySelector('label'), capacity = label.querySelector('input');
      label.hidden = !model.validPercent(percent) || percent === 0;
      if (!label.hidden && (capacity.value || capacity.validity.badInput)) {
        return {percent, capacity:read(capacity, model.validStat, statError)};
      }
      capacity.removeAttribute('aria-invalid');
      capacity.removeAttribute('aria-describedby');
      return {percent, capacity:null};
    });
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
    el('RedirectSummary').hidden = !result || !build.redirections.some(source => source.percent > 0);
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
    for (const node of app.querySelectorAll('[data-ehp]')) node.textContent = words[node.dataset.ehp];
    groups.forEach(localizeRows);
  }

  for (const name of Object.keys(frames)) preset.add(new Option(name, name));
  preset.value = 'Excalibur';
  for (const field of Object.values(fields)) {
    field.max = model.maxStat;
    field.addEventListener('input', draw);
  }
  preset.addEventListener('change', reset);
  el('Reset').addEventListener('click', reset);
  for (const group of groups) {
    group.list.addEventListener('input', draw);
    group.add.addEventListener('click', () => {
      const input = addSource(group);
      localizeRows(group);
      input.select();
      draw();
    });
  }
  bypass.addEventListener('change', draw);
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
