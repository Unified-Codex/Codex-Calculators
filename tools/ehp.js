(() => {
  'use strict';
  const el = id => document.getElementById('ehp' + id);
  const app = el('App');
  if (!app || app.dataset.initialized) return;
  app.dataset.initialized = 'true';

  const model = window.ehpModel, frames = window.ehpFrames;
  const preset = el('Preset'), sources = el('Sources'), bypass = el('Bypass');
  const misc = new Option('', '');
  const dialog = el('RedirectionDialog'), notice = el('Notice');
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
    if (group.list === sources) {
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
    for (const [key, field] of Object.entries(fields)) {
      field.required = !!build.name;
      field.value = build.blanks?.includes(key) ? '' : build[key] ?? '';
    }
    for (const group of groups) {
      group.list.replaceChildren();
      for (const source of build[group.key]) addSource(group, source);
      localizeRows(group);
    }
    draw();
  }

  function reset() {
    const name = preset.value;
    const [health, shields, armor] = frames[name] ?? [];
    load({name, health, shields, armor, overguard:name ? 0 : '', sources:[{percent:0}], redirections:[{percent:0}]});
  }

  function readBuild() {
    let message = '';
    function read(field, valid, error) {
      const value = !field.required && !field.value && !field.validity.badInput ? 0 : field.valueAsNumber;
      if (!valid(value)) {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', 'ehpError');
        message ||= error;
      } else {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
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
    build.redirections = [...redirections.children].map(row => ({
      percent:read(row.querySelector('input'), model.validPercent, words.drError)
    }));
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
    el('Baseline').textContent = (pinned.name || words.misc) + ' · ' + amount(base) + ' EHP';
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
    function layer(name, value, taken) {
      el(name + 'DR').textContent = value ? reduction(taken) : '—';
      el(name + 'Multiplier').textContent = value ? amount(1 / taken) + '×' : '—';
      el(name + 'Part').textContent = amount(value);
    }
    layer('Health', result?.health, result?.healthTaken);
    layer('Shield', result?.shields, result?.shieldTaken);
    layer('Guard', result?.overguard, result?.guardTaken);
    el('RedirectSummary').hidden = !result || !build.redirections.some(source => source.percent > 0);
    el('Redirected').textContent = amount(result?.redirected);
    let offset = 0;
    for (const ring of rings) {
      const size = result?.total ? result[ring.dataset.layer] / result.total * 100 : 0;
      ring.setAttribute('stroke-dasharray', size + ' 100');
      ring.setAttribute('stroke-dashoffset', -offset);
      offset += size;
    }
    comparison(result);
  }

  // Bracketed terms open the reference. Keep the translated text out of HTML.
  function renderNotice() {
    const parts = words.notice.split(/(\*\*.+?\*\*|\[.+?\])/g);
    notice.replaceChildren(...parts.map((part, i) => {
      if (i % 2 === 0) return part;
      const link = part.startsWith('[');
      const node = document.createElement(link ? 'button' : 'strong');
      node.textContent = link ? part.slice(1, -1) : part.slice(2, -2);
      if (link) {
        node.type = 'button';
        node.className = 'ehp-reference';
        node.setAttribute('aria-haspopup', 'dialog');
        node.setAttribute('aria-controls', dialog.id);
      }
      return node;
    }));
  }

  // Use the in-game names for lookups. Variants and stacks share a single row.
  const references = [
    ['Nidus · Parasitic Link', 'nidus', 90, true],
    ['Trinity · Link', 'trinity', 75],
    ['Nezha · Warding Halo', 'nezha', 90],
    ['Yareli · Merulina', 'yareli', 90],
    ['Nekros · Shield of Shadows', 'nekros', 90, true],
    ['Loki · Deceptive Bond', 'loki', 50],
    ['Ack & Brunt · Electromagnetic Shielding', 'shielding', 50],
    ['Ancient Protector Specter', 'specter', 90],
    ['Marrow', 'marrow', 80, true]
  ];
  function renderReferences() {
    el('ListClose').setAttribute('aria-label', words.close);
    el('SourceList').replaceChildren(...references.map(([name, key, rate, capped]) => {
      const row = document.createElement('li');
      const title = document.createElement('bdi'), value = document.createElement('bdi');
      const detail = document.createElement('span');
      const formatted = percent.format(rate / 100);
      title.textContent = name;
      value.textContent = capped ? words.upTo.replace('{n}', formatted) : formatted;
      detail.textContent = words[key];
      row.append(title, value, detail);
      return row;
    }));
  }

  function translate() {
    const lang = window.codexResolvedLanguage();
    words = window.ehpWords[lang] || window.ehpWords.en;
    number = new Intl.NumberFormat(lang, {maximumFractionDigits:2});
    percent = new Intl.NumberFormat(lang, {style:'percent', maximumFractionDigits:2});
    scientific = new Intl.NumberFormat(lang, {notation:'scientific', maximumFractionDigits:3});
    for (const node of app.querySelectorAll('[data-ehp]')) node.textContent = words[node.dataset.ehp];
    misc.textContent = words.misc;
    renderNotice();
    renderReferences();
    groups.forEach(localizeRows);
  }

  preset.add(misc);
  for (const name of Object.keys(frames)) preset.add(new Option(name, name));
  preset.value = '';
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
    if (pinned && !pinned.name) pinned.blanks = Object.keys(fields).filter(key => fields[key].value === '');
    draw();
    if (pinned) el('Restore').focus({preventScroll:true});
  });
  el('Restore').addEventListener('click', () => load(pinned));
  el('Clear').addEventListener('click', () => {
    pinned = null;
    draw();
    (el('Pin').disabled ? app.querySelector('[aria-invalid]') : el('Pin')).focus();
  });
  app.addEventListener('click', event => {
    if (!event.target.closest('.ehp-reference')) return;
    dialog.showModal();
    dialog.querySelector('.ehp-list-body').scrollTop = 0;
  });
  el('ListClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
  document.addEventListener('calculator-view-change', event => {
    if (dialog.open && event.detail.view !== 'ehp') dialog.close();
  });
  document.addEventListener('codex-language-changed', () => { translate(); draw(); });
  translate();
  reset();
})();
