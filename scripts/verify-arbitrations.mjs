// Optional online audit. Run with Node 22+. Keep external outages out of normal builds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={window:{}};
vm.runInNewContext(readFileSync(new URL('../data/arbitrations.js',import.meta.url),'utf8'),context);
const {start,rotation,nodes,labels}=context.window.arbitrationData;
async function read(url,json=false){
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(url+' returned '+r.status);
  return json?r.json():r.text();
}
const [raw,mirror,other,details,grades,regions,wfcd]=await Promise.all([
  read('https://browse.wf/arbys.txt'),
  read('https://raw.githubusercontent.com/calamity-inc/browse.wf/senpai/arbys.txt'),
  read('https://arbi.wf.wiki/data/arbys.schedule.v2.json',true),
  read('https://arbi.wf.wiki/data/arbys.nodes.zh.json',true),
  read('https://raw.githubusercontent.com/calamity-inc/browse.wf/senpai/supplemental-data/arbyTiers.js'),
  read('https://raw.githubusercontent.com/calamity-inc/warframe-public-export-plus/senpai/ExportRegions.json',true),
  read('https://raw.githubusercontent.com/WFCD/warframe-worldstate-data/master/data/solNodes.json',true)
]);
assert(raw.trim()===mirror.trim(),'browse.wf and its mirror differ');
const entries=raw.trim().split(/\r?\n/).map(line=>line.split(','));
assert.equal(other.stepSec,3600);
assert.equal(other.seq.length,entries.length);
let snapshot=0;
for(const [i,[t,id]] of entries.entries()){
  assert.equal(+t,other.startTs+i*3600,'Time mismatch '+t);
  assert.equal(id,other.nodes[other.seq[i]],'Schedule mismatch '+t);
  if(+t>=start){
    assert.equal(nodes[rotation.charCodeAt((+t-start)/3600)-35]?.[0],id,'Update snapshot at '+t);
    snapshot++;
  }
}
assert.equal(snapshot,rotation.length);
const tiers=Object.fromEntries([...grades.matchAll(/\b((?:Sol|Clan|Settlement)Node\d+)\s*:\s*["']([SABCDF])["']/g)].map(m=>m.slice(1)));
const differences=[];
for(const [id,a,b,c,d,g] of nodes){
  const n=regions[id],w=details.nodes[id],meta=wfcd[id];
  assert.equal(n.name,w.nameKey,id);
  assert.equal(n.systemName,w.systemNameKey,id);
  assert.equal(n.missionType,w.missionType,id);
  assert.equal(n.faction,w.faction,id);
  assert.equal(meta.value,labels.en[a]+' ('+labels.en[b]+')',id);
  assert.equal(meta.type.replace(/^Dark Sector /,''),labels.en[c].replace(/^Conjunction /,''),id);
  if(meta.enemy!==labels.en[d])differences.push(id);
  assert.equal(g,tiers[id]||'?',id+' Arbitration Goons grade');
}
assert.deepEqual(differences.sort(),['SolNode130','SolNode230','SolNode232','SolNode233','SolNode450'],'Review changed faction metadata');
console.log(entries.length,'matching hourly entries,',snapshot,'offline entries,',nodes.length,'nodes,',Object.keys(tiers).length,'explicit grades. Reviewed faction differences:',differences);
