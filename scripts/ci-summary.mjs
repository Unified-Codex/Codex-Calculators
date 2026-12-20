// Read public Actions metadata. Never dispatch, rerun or deploy from here.
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const base='https://api.github.com/repos/Unified-Codex/Codex-Calculators/actions/';
async function get(path){
  // GitHub can cache public runs and job lists for a minute. A previous state
  // only shortens the displayed result, never the request for fresh evidence.
  const response=await fetch(base+path,{
    signal:AbortSignal.timeout(20000),redirect:'error',credentials:'omit',
    cache:'no-store',headers:{'Cache-Control':'no-cache'}
  });
  if(!response.ok)throw Error('GitHub HTTP '+response.status+'. Check the exact push in GitHub.');
  return response.json();
}
function complete(data,key){
  if(!Array.isArray(data[key])||data[key].length!==data.total_count)throw Error('Incomplete GitHub '+key+'. Check GitHub before promotion.');
  return data[key];
}
const successful=job=>job.conclusion==='success';
const skipped=job=>job.conclusion==='skipped';
const pending=job=>job.status!=='completed';
const names=jobs=>jobs.map(j=>j.name).join(', ');
const byId=(a,b)=>a.id-b.id;

// Read the three usual workflows together. Keep output stable if GitHub
// reorders results or the requests finish in a different order.
async function readJobs(runs,request){
  if(runs.some(run=>!Number.isSafeInteger(run.id)))throw Error('Missing workflow ID');
  const results=[];
  for(let i=0;i<runs.length;i+=3){
    const batch=runs.slice(i,i+3);
    results.push(...await Promise.all(batch.map(async run=>{
      const data=await request('runs/'+run.id+'/jobs?per_page=100');
      return {run,jobs:complete(data,'jobs').toSorted(byId)};
    })));
  }
  return results;
}
function failure(job){
  const failed=(job.steps||[]).filter(s=>s.name&&s.conclusion&&!successful(s)&&!skipped(s));
  const steps=failed.slice(0,2).map(s=>s.name.replace(/\s+/g,' ').slice(0,96));
  if(failed.length>steps.length)steps.push('+'+(failed.length-steps.length)+' more');
  return job.name+' '+job.conclusion+' #'+job.id+(steps.length?' ('+steps.join(', ')+')':'');
}

// 0 means the reported workflows succeeded, 2 means pending or missing, 1 means failure.
// Explicitly distinguish a skipped rollout from the individual deployment steps.
async function readPush(sha,branch,previous,request){
  if(!/^[0-9a-f]{40}$/.test(sha)||!/^(?:main|(?:codex|release)\/[\w./-]+)$/.test(branch))
    throw Error('Usage: node scripts/ci-summary.mjs <full SHA> <branch> [previous-state|--wait]');
  const params=new URLSearchParams({event:'push',head_sha:sha,branch,per_page:100});
  const runs=complete(await request('runs?'+params),'workflow_runs')
    .filter(run=>run.event==='push'&&run.head_sha===sha&&run.head_branch===branch).sort(byId);
  let failed=false,waiting=!runs.some(r=>r.name==='Calculator release checks');
  const lines=[];
  if(waiting)lines.push('Awaiting release checks for this push');
  for(const {run,jobs} of await readJobs(runs,request)){
    const active=jobs.filter(pending),omitted=jobs.filter(skipped);
    const bad=jobs.filter(j=>!pending(j)&&!successful(j)&&!skipped(j));
    const state=[run.name+' '+run.id+' '+(run.conclusion||run.status),jobs.filter(successful).length+' passed'];
    if(active.length)state.push(active.length+' pending');
    if(omitted.length)state.push('skipped '+names(omitted));
    if(bad.length)state.push(...bad.map(failure));
    if(!jobs.length)state.push('no jobs reported');
    failed ||= bad.length>0||(!pending(run)&&!successful(run));
    waiting ||= pending(run)||active.length>0||!jobs.length;
    for(const job of jobs.filter(j=>['verify','deploy-root','publish'].includes(j.name)&&successful(j))){
      const steps=job.steps||[];
      const incomplete=steps.filter(s=>!successful(s));
      if(!steps.length||incomplete.length){
        state.push(job.name+' review '+(names(incomplete)||'missing steps'));
        failed=true;
      }else state.push(job.name+' steps OK');
    }
    lines.push(state.join(' · '));
  }
  const code=failed?1:waiting?2:0;
  const body=lines.join('\n');
  const key=createHash('sha256').update([sha,branch,body].join('\n')).digest('hex').slice(0,10);
  return {code,key,text:code===2&&key===previous?'Pending, unchanged':body+'\n'+sha.slice(0,8)+' '+branch+' · state '+key};
}
// Keep a full final report even if the pending state never changed.
export async function checkPush(sha,branch,option,request=get,delay=sleep){
  if(option!=='--wait')return readPush(sha,branch,option,request);
  for(let retries=10;;retries--){
    const result=await readPush(sha,branch,undefined,request);
    if(result.code!==2||!retries)return result;
    await delay(60000);
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const result=await checkPush(process.argv[2],process.argv[3],process.argv[4]);
    console.log(result.text);
    process.exitCode=result.code;
  }catch(error){console.error(error.message);process.exitCode=1}
}
