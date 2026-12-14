import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirm,manifest} from './verify-live.mjs';

function fixture(target,changes={}){
  const root=target==='root';
  const base=root?'https://unified-tools.com/':'https://unified-codex.github.io/Codex-Calculators/';
  const dir=root?'dist/':'redirect-dist/';
  const expected=manifest(target,path=>{
    assert(path.startsWith(dir));
    return path.slice(dir.length);
  });
  const requests=[];
  async function get(url,options){
    assert(url.href.startsWith(base));
    assert.equal(options.redirect,'error');
    assert.equal(url.search,'?check=fixture');
    const file=url.href.slice(base.length).split('?')[0]||'index.html';
    requests.push(file);
    const total='{"count":12,"time":12345}\n';
    return new Response(changes[file]??(['data/site-summary.json','data/visits.json'].includes(file)?total:file));
  }
  return {requests,run:()=>confirm(target,expected,'fixture',get)};
}

test('root promotion needs both current catalogs even when version.js is unchanged',async()=>{
  await fixture('root').run();
  for(const file of ['index.html','sw.js','data/drops.json','data/loadouts.json','data/riven-stats-and-weapons.js']){
    await assert.rejects(fixture('root',{[file]:'older bytes'}).run(),/differs from verified build/);
  }
  await assert.rejects(fixture('root',{'data/site-summary.json':'{}'}).run(),/snapshots differ/);
});

test('Pages serves the redirect and alert cleanup without a visit snapshot or calculator catalogs',async()=>{
  const pages=fixture('redirect');
  await pages.run();
  assert(!pages.requests.some(name=>name.startsWith('data/')));
  for(const file of ['index.html','sw.js','move.html','stop-alerts.html','js/legacy-alerts.js']){
    assert(pages.requests.includes(file));
    await assert.rejects(fixture('redirect',{[file]:'old app'}).run(),/differs from verified build/);
  }
});
