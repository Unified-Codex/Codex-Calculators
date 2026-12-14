// The public total is read-only. Nothing from a visitor's browser is forwarded.
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const source='https://unified-codex.goatcounter.com/counter/TOTAL.json';
const published='https://unified-codex.github.io/Codex-Calculators/data/visits.json';

export function parseTotal(raw){
  const value=String(raw??'').trim();
  if(!/^(?:\d+|\d{1,3}(?:[,\s]\d{3})+)$/.test(value))throw Error('Invalid public visit count');
  const count=Number(value.replace(/[,\s]/g,''));
  if(!Number.isSafeInteger(count)||count<1)throw Error('Unexpected empty or unsafe total');
  return count;
}

async function read(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}

export async function snapshot(get=read){
  try{
    const count=parseTotal((await get(source)).count);
    return {count,time:Date.now()};
  }catch(error){
    console.warn('Public counter unavailable. Keeping previous snapshot.',error.message);
    const saved=await get(published);
    const count=parseTotal(saved.count);
    if(!Number.isSafeInteger(saved.time)||saved.time<=0||saved.time>Date.now()+300000)throw Error('Invalid snapshot date');
    return {count,time:saved.time};
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const total=await snapshot();
  const body=JSON.stringify(total)+'\n';
  await Promise.all(['visits','site-summary'].map(name=>writeFile('dist/data/'+name+'.json',body)));
  console.log('Public visit snapshot:',total.count,new Date(total.time).toISOString());
}
