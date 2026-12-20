// The matrix and the local runners share this plan. Never split a user's
// sequence of tool visits, shared tabs, saved settings or offline reloads.
import {pathToFileURL} from 'node:url';
import {functionalViewports} from './widescreen.mjs';

export const browserMatrix={
  build:['source','dist'],
  shard:functionalViewports.map(size=>String(size.width))
};
export function browserPlan({shard,tool,wide,parallel}={},portauOrigin){
  if(parallel&&(shard!==undefined||wide||portauOrigin))
    throw Error('Use --parallel without --shard, --wide or a shared PORTAU_TEST_ORIGIN.');
  if(shard!==undefined&&(tool||wide||!browserMatrix.shard.includes(shard)))
    throw Error('Use --shard with one full browser width: '+browserMatrix.shard.join(', '));
  const functional=wide?[]:functionalViewports.filter(size=>!shard||String(size.width)===shard);
  // Run all resize and display-scale checks once, on the fastest functional shard.
  const smallest=Math.min(...functionalViewports.map(size=>size.width));
  return {functional,sitewide:tool?[]:functional,
    layout:!!wide||(!tool&&(!shard||Number(shard)===smallest))};
}

// Keep sitewide and layout checks in one sequence. Local parallel runs give
// each functional width its own complete tool sequence and browser context.
export async function runBrowserChecks(shard,{sitewide,functional,layout},parallelViews){
  if(!shard&&!parallelViews){
    await sitewide();
    await functional();
    await layout();
    return;
  }
  const separate=async()=>{await sitewide();await layout()};
  const jobs=[separate];
  if(parallelViews){
    for(const view of parallelViews)jobs.push(()=>functional([view]));
  }else jobs.push(functional);
  const results=await Promise.allSettled(jobs.map(async job=>job()));
  const errors=results.filter(result=>result.status==='rejected').map(result=>result.reason);
  if(errors.length)throw new AggregateError(errors,'Browser checks failed for '+(shard||'parallel run'));
}

export const desktopSize=functionalViewports.find(size=>size.width===1440);
export const phone={width:393,height:870};
const uhd=functionalViewports.find(size=>size.width===3840);
const each=(name,sizes=functionalViewports)=>sizes.map(size=>[name,size]);
const groups={
  profiles:[['friends'],...each('feedback'),...each('rewards'),...each('move'),...each('profiles',[desktopSize,uhd])],
  sync:each('sync'),
  upgrades:[...each('restart',[phone,uhd]),['production'],...each('cached',[phone,uhd])]
};
export const accountShards=Object.keys(groups);
export function accountPlan(shard='all'){
  if(shard==='all')return Object.values(groups).flat();
  if(!Object.hasOwn(groups,shard))throw Error('Unknown account shard: '+shard);
  return groups[shard];
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log('browsers='+JSON.stringify(browserMatrix));
  console.log('accounts='+JSON.stringify(accountShards));
}
