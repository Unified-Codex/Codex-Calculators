import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {tools as accountTools} from '../accounts/preferences.mjs';

const window = {};
for (const file of ['data/ehp-frames.js', 'tools/ehp-model.js']) {
  runInNewContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), {window}, {filename:file});
}
const {ehpModel:model, ehpFrames:frames} = window;
const close = (actual, expected) => assert(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);
const empty = {health:0, armor:0, shields:0, overguard:0};
const calc = (stats, bypass) => model.calculate({...empty, ...stats}, bypass);

assert(accountTools.has('ehp'));
for (const [name, sample] of Object.entries({
  Excalibur:[370,370,240], 'Hildryn Prime':[370,1880,315], 'Nidus Prime':[925,0,525],
  Kullervo:[1205,0,650], 'Lavos Prime':[800,410,675], Grendel:[1295,95,370], Inaros:[2310,0,240],
  'Sirius & Orion':[575,455,160], 'Orion & Sirius':[450,370,300]
})) assert.deepEqual([...frames[name]], sample, name);
assert(Object.keys(frames).length >= 122);
for (const [name, stats] of Object.entries(frames)) {
  assert.equal(stats.length, 3, name);
  assert(stats.every(value => model.validStat(value) && Number.isInteger(value)), name);
  const [health, shields, armor] = stats;
  const result = calc({health, shields, armor});
  close(result.total, health + health * armor / 300 + 2 * shields);
  close(result.healthTaken + result.armorReduction, 1);
}

assert.equal(calc({}).total, 0);
for (const [armor, expected] of [[0,1000], [300,2000], [600,3000], [2700,10000], [5700,20000]]) {
  close(calc({health:1000, armor}).total, expected);
  close(calc({shields:500, armor}).total, 1000);
}
const both = {target:'both', percent:50};
const shield = {target:'shields', percent:75};
const healthOnly = {target:'health', percent:90};
const stats = {health:1000, armor:300, shields:500, overguard:400, sources:[both, shield, healthOnly]};
const result = calc(stats);
close(result.health, 40000);
close(result.shields, 8000);
close(result.overguard, 400);
close(result.total, 48400);
close(calc(stats, true).total, 40400);
close(calc({...stats, sources:[both, both]}).total, 12400);
close(calc({...stats, sources:[shield, healthOnly, both]}).total, result.total);
close(calc({health:90, sources:[{target:'both', percent:62.5}]}).total, 240);
// Ordinary mitigation never scales Overguard. Redirection is applied upstream.
const guarded = {overguard:1000, armor:2700, sources:[both, shield, healthOnly]};
close(calc(guarded).overguard, 1000);
close(calc(guarded).guardTaken, 1);
const redirect = percent => ({percent});
const single = {...guarded, redirections:[redirect(90)]};
close(calc(single).overguard, 10000);
close(calc(single).guardTaken, 0.1);
close(calc(single).redirected, 9000);
close(calc({overguard:90, redirections:[redirect(62.5)]}).total, 240);
const layered = {health:1000, armor:300, shields:500, overguard:1000, sources:[both]};
const all = {...layered, redirections:[redirect(90)]};
const r = calc(all);
close(r.overguard, 10000);
close(r.shields, 20000);
close(r.health, 40000);
close(r.redirected, 63000);
close(r.total, 70000);
close(r.shieldTaken, 0.025);
close(r.healthTaken, 0.025);
const ignored = calc(all, true);
close(ignored.shields, 0);
close(ignored.health, 40000);
close(ignored.total, 50000);
close(ignored.redirected, 45000);
close(calc({...layered, redirections:[redirect(0)]}).total, 7000);
close(calc({redirections:[redirect(90)]}).total, 0);

// Two 50% effects pass on a quarter of incoming damage, even on Overguard.
const half = redirect(50);
const stacked = calc({...layered, redirections:[half, half]});
close(stacked.total, 28000);
close(stacked.overguard, 4000);
close(stacked.guardTaken, 0.25);
close(stacked.shields, 8000);
close(stacked.health, 16000);
close(stacked.redirected, 21000);
close(calc({...guarded, redirections:[redirect(90), half]}).total, 20000);
close(calc({...guarded, redirections:[half, redirect(90)]}).total, 20000);
close(calc({...layered, redirections:[half, half]}, true).total, 20000);
close(calc({...guarded, redirections:Array(model.maxSources).fill(half)}).total, 256000);
const extreme = calc({...stats, sources:Array(model.maxSources).fill({...both, percent:99.999}),
  redirections:Array(model.maxSources).fill(redirect(99.999))});
assert(Number.isFinite(extreme.total) && extreme.healthTaken > 0);
for (const bad of [-1, undefined, NaN, Infinity, null, '100', model.maxStat + 1]) {
  for (const field of Object.keys(empty)) assert.equal(calc({[field]:bad}), null);
}
for (const bad of [-0.1, 100, 110, Infinity, NaN, '', null]) {
  assert.equal(calc({sources:[{...both, percent:bad}]}), null);
  assert.equal(calc({redirections:[half, redirect(bad)]}), null);
}
for (const redirections of [null, [null], [{}], Array(model.maxSources + 1).fill(half)]) {
  assert.equal(calc({redirections}), null);
}
for (const sources of [null, [null], [{...both, target:'overguard'}], Array(model.maxSources + 1).fill(both)]) {
  assert.equal(calc({sources}), null);
}
console.log('Player armor, shields, Overguard, stacking reductions and redirections, validation and ' + Object.keys(frames).length + ' EHP presets passed.');
