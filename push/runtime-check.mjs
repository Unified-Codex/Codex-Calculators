// Keep the native fetch regression on the same compatibility settings as the
// deployed alert Worker. Changes to either config must update this fixture too.
import './build.mjs';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const deployed=JSON.parse(readFileSync(new URL('./wrangler.jsonc',import.meta.url),'utf8'));
const fixture=readFileSync(new URL('./runtime-test.capnp',import.meta.url),'utf8');
const dates=[...fixture.matchAll(/\bcompatibilityDate\s*=\s*"([^"]+)"/g)].map(match=>match[1]);
const flagSets=[...fixture.matchAll(/\bcompatibilityFlags\s*=\s*(\[[^\]]*\])/g)].map(match=>JSON.parse(match[1]).sort());
const flags=[...(deployed.compatibility_flags||[])].sort();
assert.equal(dates.length,2,'both native test services must specify a compatibility date');
assert(dates.every(date=>date===deployed.compatibility_date),
  'runtime-test.capnp must use the deployed alert Worker compatibility date');
assert(flagSets.length===0&&flags.length===0||flagSets.length===2,
  'runtime-test.capnp must mirror deployed compatibility flags for both services');
for(const actual of flagSets)assert.deepEqual(actual,flags,
  'runtime-test.capnp compatibility flags differ from deployment');

const result=spawnSync('npx',['--yes','--package=workerd@1.20261210.1','--',
  'workerd','test','push/runtime-test.capnp'],{
  cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'inherit',timeout:60000});
if(result.error)throw result.error;
assert.equal(result.status,0,'native alert transport regression failed');
