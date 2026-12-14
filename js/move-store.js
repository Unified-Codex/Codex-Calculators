// The guest transfer page loads the Riven and weekly data tables first.
// Never enumerate storage, touch account memory or transport a browser session.
(() => {
  'use strict';
  if (window.top !== window || window.codexMemory) return;
  const maxBytes = 1024 * 1024;
  const journalKey = 'codex-guest-move-v1';
  const weekly = 'codex-calcs-weekly-tracker-v1', honors = 'codex-teshin-weekly-purchase-v1';
  const invig = 'codex-invigorations-v1', fissures = 'codex-fissure-favorites-v1';
  const plans = new WeakMap();
  const encoder = new TextEncoder();
  const bytes = s => encoder.encode(s).length;
  class MoveError extends Error {
    constructor(code) { super(code); this.code = code; }
  }
  function check(ok, code = 'INVALID') {
    if (!ok) throw new MoveError(code);
  }
  // Keep parser diagnostics, player input and quota details out of UI messages.
  function attempt(code, fn) {
    try { return fn(); }
    catch (error) {
      if (error instanceof MoveError) throw error;
      throw new MoveError(code);
    }
  }

  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const enumOf = (...values) => v => values.includes(v);
  const bool = v => typeof v === 'boolean';
  const integer = (lo, hi) => v => Number.isSafeInteger(v) && v >= lo && v <= hi;
  const timestamp = integer(0, 8640000000000000);
  // Free-form names and filters are displayed with textContent or form values.
  // Preserve comparisons such as S>A while still rejecting markup and controls.
  const text = (max, free = false) => v => typeof v === 'string' && v.length <= max
    && !/[\x00-\x1f\x7f]|<(?!\s|\d|$)/.test(v) && (free || !/>(?!\s|\d|$)/.test(v));
  const name = (max, free = false) => v => text(max, free)(v) && !!v.trim();
  const match = re => v => typeof v === 'string' && re.test(v);
  const list = (test, max = 10000) => v => Array.isArray(v) && v.length <= max && v.every(test);
  const unique = (test, max) => v => list(test, max)(v) && new Set(v).size === v.length;
  const pair = (first, second) => v => Array.isArray(v) && v.length === 2 && first(v[0]) && second(v[1]);
  const record = (field, test) => v => object(v) && Object.entries(v).every(([k, x]) => field(k) && test(x));
  const shape = (fields, required = []) => v => object(v) && required.every(k => Object.hasOwn(v, k))
    && Object.entries(v).every(([k, x]) => Object.hasOwn(fields, k) && fields[k](x));
  const json = test => raw => attempt('INVALID', () => {
    const x = JSON.parse(raw);
    check(test(x));
    // Re-encode validated values, discarding duplicate properties and hidden whitespace.
    return JSON.stringify(x);
  });
  const scalar = test => raw => { check(test(raw)); return raw; };
  const zone = v => {
    if (!match(/^[\w+/.-]{1,80}$/)(v)) return false;
    try { new Intl.DateTimeFormat('en', {timeZone:v}); return true; }
    catch { return false; }
  };
  const tool = enumOf('dashboard','riven','weekly','fissures','arbitrations','bounties','drops','teshin',
    'circuit','gunco','nightwave','loadout','relic','coin','duplicate','invigorations','portau');
  const board = enumOf('z','c','h','e','v','d','n','t');
  const panels = unique(enumOf('cycles','fissures','arb','favorites','bounties','weekly','vendors','sortie',
    'circuit','baro','incursions','hunt','events','invasions','deep','news','nightwave','temporal','kine','calendar'));
  const dashboard = shape({order:panels, hidden:panels, closed:panels,
    selection:shape({arb:enumOf('fav','all'), bounties:board, fissures:enumOf('0','1','2','3')})});

  const tasks = new Map(window.codex_weekly_data.TASKS.map(t => [t.id, t]));
  function reset(now, day) {
    const d = new Date(now);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() - day + 7) % 7);
  }
  const start = day => value => timestamp(value) && reset(value, day) === value;
  const period = day => v => match(/^\d{1,16}$/)(v) && String(+v) === v && start(day)(+v);
  function counts(value) {
    if (!object(value)) return false;
    let pulses = 0;
    for (const [id, n] of Object.entries(value)) {
      const task = tasks.get(id);
      if (!task || !integer(0, task.max || 1)(n)) return false;
      pulses += n * (task.cost || 0);
    }
    return pulses <= 5;
  }
  const week = shape({week:period(1), friday:period(5), counts}, ['week','friday','counts']);

  // Local snapshots predate ranked codes. Preserve missing ranks as R8.
  const weapons = new Map(WP.map(w => [w[0].normalize().toLowerCase(), w]));
  const rivenFields = shape({
    name:name(80,true), savedAt:timestamp, rank:integer(0,8), w:integer(0,W.length-1),
    weaponCategory:name(40), c:integer(0,C.length-1), d:enumOf(1,'1'),
    sel:list(integer(-1,S.length-1),4), bow:bool, weaponName:text(120)
  }, ['name','w','c']);
  function riven(item) {
    if (!rivenFields(item)) return false;
    const {w, c, weaponName = '', weaponCategory = W[w], sel = []} = item;
    const actual = weapons.get(weaponName.trim().normalize().toLowerCase());
    if (weaponCategory !== W[w] || weaponName.trim() && !actual) return false;
    if (actual && actual[1] !== w && !(actual[0] === 'Coda Bubonico' && w === 0)) return false;
    if (item.bow !== undefined && item.bow !== !!actual?.[3]) return false;
    if (sel.length > C[c].p + C[c].n) return false;
    let spliced = false;
    return sel.every((v, i) => {
      if (v === -1) return true;
      if (sel.indexOf(v) !== i || S[v][(actual?.[1] ?? w) + 1] === null) return false;
      if (/^Verglas( Prime)?$/.test(actual?.[0]) && /^(Impact|Slash|Puncture) Damage$/.test(S[v][0])) return false;
      // The frozen RV stat table starts spliced stats at Ammo Efficiency.
      if (v >= 32) {
        if (spliced || i >= C[c].p) return false;
        spliced = true;
      }
      return i < C[c].p || ![6,12,13,22,23].includes(v);
    });
  }
  const categories = enumOf('warframe','primary','secondary','melee','companion','archgun');
  const families = unique(v => name(220)(v) && categories(v.split('|')[0]) && /^[^|]+\|[^|]+$/.test(v));
  const gear = shape({name:name(95), id:text(200)}, ['name']);
  const modifiers = unique(enumOf('empty-frame','no-rivens','no-exilus','no-shards','no-combined','no-arcanes',
    'no-companion','no-prime-mods','no-galvanized','no-augments','no-aura','no-multishot','no-incarnon','no-corrupted','no-ability'));
  const loadout = shape({excluded:families, genesis:families, modifiers, locks:unique(categories),
    only:enumOf('none','primary','secondary','melee'), companion:bool, archgun:bool,
    rolls:record(categories, v => v === null || gear(v))});
  const tone = enumOf('','void','sonar','orokin','surge');
  const node = match(/^(Sol|Settlement|Clan)Node\d{1,8}$/);
  const grade = enumOf('S','A','B','C','D','F','?');
  const time = match(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/);
  const arb = shape({
    favorites:unique(node), hidden:unique(node), grades:record(node,grade),
    plan:unique(v => match(/^\d{9,11}-(Sol|Settlement|Clan)Node\d{1,8}$/)(v) && +v.split('-')[0] % 3600 === 0),
    tones:list(pair(node,tone)), sound:tone, days:enumOf('1','3','7','30','60','90'),
    // "quiet" is a display filter here. Push settings are always excluded.
    quiet:bool, from:time, until:time, q:text(512,true), compare:v => v === '' || zone(v)
  });
  const configName = v => name(82,true)(v) && v.startsWith('c:') && !!v.slice(2).trim();
  const configs = shape({
    entries:list(pair(configName, unique(match(/^\d{1,5}:[SABCDF?]$/)))),
    active:v => ['basic','all'].includes(v) || configName(v)
  });
  const colors = shape({mode:enumOf('row','grade','off'), colors:record(match(/^[SABCDF]$/),match(/^#[a-f0-9]{6}$/i))});
  const bountyId = v => text(220)(v) && !Object.hasOwn(Object.prototype, v) && v !== 'prototype';
  const rule = shape({board:v => v === '' || board(v), tier:bountyId, mission:bountyId,
    task:bountyId, path:enumOf('','base','steel','both'), search:text(512,true)});
  const mission = shape({mode:integer(0,2), node:name(160), missionType:text(160), nodeKey:text(160)}, ['mode','node']);
  const volume = integer(1,100);
  const fissure = shape({nodes:list(mission), sound:v => tone(v) || v === 'custom',
    volume:v => volume(v) || match(/^(?:[1-9]\d?|100)$/)(v), clipRevision:match(/^[a-f0-9-]{36}$/i)});
  const invigInputs = shape({name:name(64), week:start(1), mode:enumOf('auto','previous','current'),
    slots:unique(name(80),3)}, ['name','week','mode','slots']);

  const schema = new Map([
    ['rc-pal', ['Theme', scalar(enumOf('','gold','red','corpus','grineer','infested','sentient','lotus','wally'))]],
    ['rc-pal-manual', ['Manual theme', scalar(enumOf('1'))]],
    ['riven-language-preference', ['Language', scalar(enumOf('auto','en','es','pt','fr','ru','de','it','pl','zh','ja','ar'))]],
    ['codex-timezone-preference-v1', ['Time zone', scalar(v => v === 'auto' || zone(v))]],
    ['codex-tools-default-page-v1', ['Default tool', scalar(v => v === 'home' || tool(v))]],
    ['codex-dashboard-intro-v1', ['Dashboard introduction', scalar(enumOf('seen'))]],
    ['codex-hidden-tools-v1', ['Hidden tools', json(unique(tool))]],
    ['codex-tool-order-v2', ['Tool order', json(unique(tool))]],
    ['codex-dashboard-v1', ['Dashboard panels', json(dashboard)]],
    [weekly, ['Weekly progress', json(week)]],
    ['codex-calcs-weekly-hidden-v1', ['Hidden weekly tasks', json(unique(v => tasks.has(v)))]],
    [honors, ['Steel Path Honors purchase', json(shape({start:start(1), bought:bool}, ['start','bought']))]],
    ['codex-circuit-mode-v1', ['Circuit mode', scalar(enumOf('normal','steel'))]],
    ['codex-circuit-wishlist-v1', ['Circuit wishlist', json(shape({normal:unique(name(100)), steel:unique(name(100))}))]],
    ['riven-calculator-saved-setups-v1', ['Saved Rivens', json(list(riven))]],
    ['codex-calcs-relic-settings-v1', ['Relic settings', json(shape({
      rarity:enumOf('common','uncommon','rare'), refine:enumOf('intact','exceptional','flawless','radiant'),
      squad:integer(1,4), runs:integer(1,999)
    }))]],
    ['codex-loadout-settings-v1', ['Loadout settings', json(loadout)]],
    ['codex-arbitrations-v1', ['Arbitration favorites and plans', json(arb)]],
    ['codex-arbitrations-v1-configs', ['Arbitration filters', json(configs)]],
    ['codex-arbitrations-v1-palette', ['Arbitration colors', json(colors)]],
    ['codex-bounties-v1', ['Bounty favorites', json(list(v => rule(v) && Object.values(v).some(Boolean)))]],
    ['codex-bounties-v1-hidden', ['Hidden boards', json(unique(board))]],
    ['codex-bounties-v1-audio', ['Bounty audio', json(shape({sound:tone, volume}, ['sound','volume']))]],
    [fissures, ['Fissure favorites', json(fissure)]],
    ['codex-account-tip-v1', ['Account tip', scalar(enumOf('seen'))]],
    ['riven-calculator-share-prompt-seen-v1', ['Riven sharing tip', scalar(enumOf('seen','allow-repeat','pending'))]],
    [invig, ['Invigoration name and inputs', json(v => invigInputs(v) && v.slots.length === (v.mode === 'auto' ? 0 : 3))]]
  ]);

  function validate(key, raw, code = 'INVALID') {
    try {
      check(schema.has(key) && typeof raw === 'string' && raw.length <= maxBytes);
      return schema.get(key)[1](raw);
    } catch { throw new MoveError(code); }
  }
  function file(prefs) {
    check(Object.keys(prefs).length, 'EMPTY');
    const text = JSON.stringify({format:'codex-guest', version:1, savedAt:Date.now(), prefs});
    check(bytes(text) <= maxBytes);
    return text;
  }
  function exportFile(includeInvig = false, omit = []) {
    const prefs = {}, skipped = [];
    for (const [key, [label]] of schema) {
      if (key === invig && includeInvig !== true) continue;
      const raw = attempt('STORAGE', () => localStorage.getItem(key));
      if (raw === null) continue;
      try { prefs[key] = validate(key, raw, 'DAMAGED'); }
      catch (error) {
        if (error.code !== 'DAMAGED') throw error;
        skipped.push(label);
      }
    }
    // A partial download needs explicit consent for this exact set of labels.
    // Never pass malformed raw values out of the engine, even in diagnostics.
    check(Array.isArray(omit));
    if (skipped.length && !omit.length) {
      const error = new MoveError('DAMAGED');
      if (Object.keys(prefs).length) error.skipped = Object.freeze(skipped);
      throw error;
    }
    check(skipped.length === omit.length && skipped.every((v,i) => omit[i] === v), 'STALE');
    return file(prefs);
  }
  function parse(text) {
    check(typeof text === 'string' && text.length <= maxBytes && bytes(text) <= maxBytes);
    const data = attempt('INVALID', () => JSON.parse(text));
    check(shape({format:enumOf('codex-guest'), version:enumOf(1), savedAt:timestamp, prefs:object},
      ['format','version','savedAt','prefs'])(data));
    check(Object.keys(data.prefs).length && Object.keys(data.prefs).every(key => schema.has(key)));
    return data.prefs;
  }

  // Never re-date old progress. When only one period expired, preserve this
  // device's still-current progress for that period, even on "replace".
  function current(key, value, local, now) {
    if (key === honors && JSON.parse(value).start !== reset(now, 1)) return {value:null};
    if (key === fissures && JSON.parse(value).sound === 'custom') return {value, note:'audio'};
    if (key !== weekly) return {value};
    const from = JSON.parse(value), to = JSON.parse(local);
    const next = {week:String(reset(now, 1)), friday:String(reset(now, 5)), counts:{}};
    const monday = from.week === next.week, friday = from.friday === next.friday;
    if (monday && friday) return {value};
    let kept = false;
    for (const [id, task] of tasks) {
      const period = task.period === 'friday' ? 'friday' : 'week';
      const active = from[period] === next[period];
      const source = active ? from : to;
      if (source?.[period] === next[period] && Object.hasOwn(source.counts, id)) {
        next.counts[id] = source.counts[id];
        if (active) kept = true;
      }
    }
    if (!kept) return {value:null};
    return {value:JSON.stringify(next), note:monday ? 'friday' : 'monday'};
  }

  // Give the player useful context before replacing a save, without
  // rendering arbitrary input, search text, build names or a player name.
  const countsFor = new Map([
    ['riven-calculator-saved-setups-v1', v => v.length],
    ['codex-hidden-tools-v1', v => v.length],
    ['codex-calcs-weekly-hidden-v1', v => v.length],
    [weekly, v => Object.values(v.counts).filter(n => n > 0).length],
    ['codex-arbitrations-v1', v => (v.favorites?.length || 0) + (v.plan?.length || 0)],
    ['codex-arbitrations-v1-configs', v => v.entries?.length || 0],
    ['codex-bounties-v1', v => v.length],
    ['codex-bounties-v1-hidden', v => v.length],
    [fissures, v => v.nodes?.length || 0],
    ['codex-circuit-wishlist-v1', v => (v.normal?.length || 0) + (v.steel?.length || 0)]
  ]);
  const count = (k, value) => value === null ? null : countsFor.get(k)?.(JSON.parse(value)) ?? null;
  const show = (k, value) => {
    if (value === null) return null;
    if (k === 'rc-pal') return value || 'Tenno Void';
    return ['riven-language-preference','codex-timezone-preference-v1','codex-tools-default-page-v1',
      'codex-circuit-mode-v1'].includes(k) ? value : null;
  };
  function preview(text) {
    const prefs = parse(text), now = Date.now(), rows = [], values = new Map();
    for (const [key, [label]] of schema) {
      if (!Object.hasOwn(prefs, key)) continue;
      const incoming = validate(key, prefs[key]);
      const raw = attempt('STORAGE', () => localStorage.getItem(key));
      const local = raw === null ? null : validate(key, raw, 'DAMAGED');
      const {value, note = ''} = current(key, incoming, local, now);
      const status = value === null ? 'expired' : value === local ? 'same' : local === null ? 'new' : 'conflict';
      const here = key === weekly && local !== null ? current(key, local, null, now).value : local;
      rows.push(Object.freeze({key, label, status, note,
        hereCount:count(key, here), incomingCount:count(key, value),
        hereValue:show(key, local), incomingValue:show(key, value)}));
      values.set(key, {raw, value});
    }
    const plan = Object.freeze({rows:Object.freeze(rows)});
    plans.set(plan, {values, now});
    return plan;
  }

  // Keep one undo point. Store it before changing any key and validate it as
  // strictly as an import before using it for recovery after an interrupted tab.
  function readJournal() {
    const raw = localStorage.getItem(journalKey);
    if (raw === null) return null;
    const data = attempt('DAMAGED', () => JSON.parse(raw));
    check(shape({
      id:match(/^[a-f0-9-]{36}$/i), phase:enumOf('writing','written','restoring','partial'), before:object, after:object
    }, ['id','phase','before','after'])(data), 'DAMAGED');
    const keys = Object.keys(data.before);
    check(keys.length && keys.length === Object.keys(data.after).length, 'DAMAGED');
    for (const k of keys) {
      check(schema.has(k) && Object.hasOwn(data.after, k), 'DAMAGED');
      if (data.before[k] !== null) validate(k, data.before[k], 'DAMAGED');
      validate(k, data.after[k], 'DAMAGED');
    }
    return data;
  }
  function backup() {
    return attempt('STORAGE', () => !!readJournal());
  }
  function backupFile() {
    const {before = {}} = attempt('STORAGE', readJournal) || {};
    const prefs = {};
    for (const [k, v] of Object.entries(before)) if (v !== null) prefs[k] = validate(k, v, 'DAMAGED');
    return file(prefs);
  }
  function equal(values) {
    return Object.keys(values).every(k => localStorage.getItem(k) === values[k]);
  }
  function putJournal(data, phase) {
    // Leave room for the longer recovery phase even near the storage limit.
    const raw = JSON.stringify({...data, phase}) + (phase === 'restoring' ? '' : '  ');
    localStorage.setItem(journalKey, raw);
    check(localStorage.getItem(journalKey) === raw, 'STALE');
    return raw;
  }
  function write(values, other, marker) {
    const keys = Object.keys(values);
    const delta = k => (values[k]?.length ?? -k.length) - (other[k]?.length ?? -k.length);
    // Release space first, including when rolling back a quota failure.
    for (const k of keys.sort((a, b) => delta(a) - delta(b))) {
      check(localStorage.getItem(journalKey) === marker, 'STALE');
      const seen = localStorage.getItem(k);
      if (seen === values[k]) continue;
      check(seen === other[k], 'STALE');
      if (values[k] === null) localStorage.removeItem(k);
      else localStorage.setItem(k, values[k]);
    }
    check(localStorage.getItem(journalKey) === marker && equal(values), 'VERIFY');
  }
  function rollback(data) {
    const {before, after} = data;
    // An interrupted transaction can contain either image of each key. A
    // third value is a later edit. Keep it and leave the previous values
    // available for download, without blocking a fresh review forever.
    const untouched = {};
    let conflict = false;
    for (const key of Object.keys(before)) {
      const value = localStorage.getItem(key);
      if (value === after[key] || value === before[key]) untouched[key] = before[key];
      else conflict = true;
    }
    const marker = putJournal(data, 'restoring');
    write(untouched, after, marker);
    if (conflict) putJournal(data, 'partial');
    else localStorage.removeItem(journalKey);
    if (sessionStorage.getItem(journalKey) === data.id) sessionStorage.removeItem(journalKey);
    check(!conflict, 'STALE');
  }
  function recover() {
    return attempt('STORAGE', () => {
      const data = readJournal();
      if (!data || data.phase === 'written' || data.phase === 'partial') return false;
      rollback(data);
      return true;
    });
  }
  function restore() {
    return attempt('STORAGE', () => {
      const data = readJournal();
      check(data && data.phase === 'written' && equal(data.after), 'STALE');
      rollback(data);
      return true;
    });
  }
  function verify() {
    return attempt('STORAGE', () => {
      const id = sessionStorage.getItem(journalKey);
      if (!id) return null;
      const data = readJournal();
      sessionStorage.removeItem(journalKey);
      check(data?.id === id && data.phase === 'written' && equal(data.after), 'VERIFY');
      return {restored:Object.keys(data.after).map(k => schema.get(k)[0])};
    });
  }
  function commit(plan, choices) {
    const {values, now} = plans.get(plan);
    const before = {}, after = {}, when = Date.now();
    for (const {key, status} of plan.rows) {
      const {raw, value} = values.get(key);
      check(localStorage.getItem(key) === raw, 'STALE');
      if (key === weekly || key === honors) {
        check(reset(now, 1) === reset(when, 1) && reset(now, 5) === reset(when, 5), 'STALE');
      }
      if (status !== 'conflict' && status !== 'new') continue;
      const choice = Object.hasOwn(choices, key) ? choices[key] : status === 'new' && key !== invig ? 'replace' : null;
      check(choice === 'keep' || choice === 'replace', 'CONFLICT');
      if (choice === 'keep') continue;
      before[key] = raw;
      after[key] = value;
    }
    const changed = Object.keys(after).length;
    if (!changed) return {changed};
    const prior = readJournal();
    check(!prior || prior.phase === 'written' || prior.phase === 'partial', 'STALE');
    const data = {id:crypto.randomUUID(), phase:'writing', before, after};
    // Verify session storage before writing. A different tab cannot inherit
    // success from a backup alone. The session marker contains no player data.
    sessionStorage.setItem(journalKey, data.id);
    let marker, started = false;
    try {
      check(sessionStorage.getItem(journalKey) === data.id, 'STORAGE');
      marker = putJournal(data, 'writing');
      check(equal(before), 'STALE');
      started = true;
      write(after, before, marker);
      putJournal(data, 'written');
      return {changed};
    } catch (error) {
      if (marker && localStorage.getItem(journalKey) === marker) {
        if (started) rollback(data);
        else localStorage.removeItem(journalKey);
        if (prior) putJournal(prior, prior.phase);
      }
      sessionStorage.removeItem(journalKey);
      throw error;
    }
  }
  async function apply(plan, choices = {}) {
    check(plans.has(plan) && object(choices), 'INVALID');
    const selection = {...choices};
    // Use the same lock names as the weekly tracker and preference editors.
    // Browsers without Web Locks still compare each value before writing.
    const locks = [journalKey, ...plan.rows.map(row => row.key).sort()];
    function next() {
      if (navigator.locks && locks.length) return navigator.locks.request(locks.shift(), next);
      check(plans.has(plan), 'STALE');
      const result = commit(plan, selection);
      plans.delete(plan);
      return result;
    }
    try { return await next(); }
    catch (error) {
      if (error instanceof MoveError) throw error;
      throw new MoveError('STORAGE');
    }
  }
  window.codexMoveStore = Object.freeze({maxBytes, exportFile, preview, apply, verify, backup, backupFile, restore, recover});
})();
