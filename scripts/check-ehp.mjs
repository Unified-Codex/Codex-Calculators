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
const halo = {...guarded, redirection:90};
close(calc(halo).overguard, 10000);
close(calc(halo).guardTaken, 0.1);
close(calc({...halo, capacity:2000}).overguard, 3000);
close(calc({...halo, capacity:0}).overguard, 1000);
close(calc({...halo, capacity:100000}).redirected, 9000);
close(calc({overguard:90, redirection:62.5}).total, 240);
const layered = {health:1000, armor:300, shields:500, overguard:1000, sources:[both], redirection:90};
for (const [capacity, guard, shields, health] of [
  [null, 10000, 20000, 40000], [0, 1000, 2000, 4000], [2000, 3000, 2000, 4000],
  [9000, 10000, 2000, 4000], [9500, 10000, 2500, 4000], [28000, 10000, 20000, 5000]
]) {
  const r = calc({...layered, capacity});
  close(r.overguard, guard);
  close(r.shields, shields);
  close(r.health, health);
  close(r.redirected, capacity ?? 63000);
  close(r.total, 7000 + r.redirected);
  close(r.guardTaken, 1000 / guard);
  close(r.shieldTaken, 500 / shields);
  close(r.healthTaken, 1000 / health);
}
const bypassed = calc({...layered, capacity:9500}, true);
close(bypassed.shields, 0);
close(bypassed.health, 4500);
close(bypassed.total, 14500);
close(calc({...layered, redirection:0, capacity:5000}).total, 7000);
close(calc({redirection:90, capacity:5000}).total, 0);
const extreme = calc({...stats, sources:Array(model.maxSources).fill({...both, percent:99.999})});
assert(Number.isFinite(extreme.total) && extreme.healthTaken > 0);
for (const bad of [-1, undefined, NaN, Infinity, null, '100', model.maxStat + 1]) {
  for (const field of Object.keys(empty)) assert.equal(calc({[field]:bad}), null);
}
for (const bad of [-0.1, 100, 110, Infinity, NaN, '', null]) {
  assert.equal(calc({sources:[{...both, percent:bad}]}), null);
  assert.equal(calc({redirection:bad}), null);
}
for (const bad of [-1, Infinity, NaN, '', '5000', model.maxStat + 1]) {
  assert.equal(calc({...halo, capacity:bad}), null);
}
for (const sources of [null, [null], [{...both, target:'overguard'}], Array(model.maxSources + 1).fill(both)]) {
  assert.equal(calc({sources}), null);
}
console.log('Player armor, shields, Overguard, reduction stacking, redirection, absorption limits, validation and ' + Object.keys(frames).length + ' EHP presets passed.');
