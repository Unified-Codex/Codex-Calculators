// Optional local presentation layer. The actual check, exit status and full
// combined output are authoritative. CI continues to run its normal commands.
import {spawnSync} from 'node:child_process';
import {closeSync,mkdirSync,mkdtempSync,openSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stripVTControlCharacters} from 'node:util';

export const developmentTests=['scripts/check-release-scope.mjs','scripts/check-browser-plan.mjs',
  'scripts/check-dev.mjs','scripts/check-workflow.mjs'];

const project=pathToFileURL(process.cwd()).href+'/';
function clip(line){
  const text=line.replaceAll(project,'').replaceAll(process.cwd(),'.');
  return text.length<=200?text:text.slice(0,160)+' … '+text.slice(-32);
}
export function summarize(output,status){
  const lines=stripVTControlCharacters(output).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const parts=[status===0?'Exit 0':'FAILED (exit '+status+')'];
  const counts={};
  for(const line of lines){
    const match=/^(?:ℹ|#)\s+(pass|fail|cancelled|skipped|todo)\s+(\d+)$/i.exec(line);
    if(match){
      const key=match[1].toLowerCase();
      counts[key]=(counts[key]||0)+Number(match[2]);
    }
  }
  for(const [key,value] of Object.entries(counts))if(value||key==='pass')parts.push(key+' '+value);
  const totals=lines.filter(s=>/^Ran \d+ tests? in /.test(s));
  if(totals.length)parts.push(totals.at(-1));
  const views=lines.filter(s=>/^(source|dist) \d+x\d+ · .+ passed$/.test(s));
  if(views.length)parts.push(views.length+' browser sizes');
  const metrics=lines.findLast(s=>s.startsWith('{"mode":')&&s.includes('"elapsedMs"'));
  if(metrics){
    try{
      const {mode,target,toolCount,viewports,elapsedMs,passed}=JSON.parse(metrics);
      parts.push(mode+' '+target+' ('+toolCount+'), '+viewports.join('/')+', '+elapsedMs+'ms');
      if(passed!==true)parts.push('CHECK METRICS');
    }catch{parts.push('Unreadable metrics, inspect log')}
  }
  const alerts=lines.filter(s=>/\b(?:warn(?:ing)?|unavailable|failed|fatal|skipped)\b|^::error::|^not ok |^✖|^Trace:|Error:/i.test(s)
    &&!/^(?:ℹ|#)\s+(?:fail|skipped) \d+$/i.test(s)&&!s.startsWith('✔ '));
  if(alerts.length)parts.push(alerts.length===1?'1 diagnostic':alerts.length+' diagnostics');
  // Include the first error and trace even when a runner prints a long footer.
  const details=status===0?alerts.slice(0,2):[
    ...alerts.filter(s=>/Error:|^not ok |^✖|^::error::/.test(s)).slice(0,3),
    ...lines.filter(s=>/^assert[.(]|^at .*\.m?js:\d+/.test(s)).slice(0,4),
    ...lines.filter(s=>/^Trace:/.test(s)).slice(0,2),...lines.slice(-4)];
  return [parts.join(' · '),...new Set(details.map(clip))].join('\n');
}

function commands([name,...args]){
  if(name==='development'&&!args.length)return [[process.execPath,'--test',...developmentTests],
    [process.execPath,'scripts/context.mjs','--check']];
  // Only fixed npm targets can reach the Windows command interpreter.
  if(['check','test','production'].includes(name)&&!args.length){
    const task=name==='test'?'test':'run '+name;
    return process.platform==='win32'?[['cmd.exe','/d','/c','npm.cmd '+task]]:[['npm',...task.split(' ')]];
  }
  if((name==='--test'&&args.length)||name?.endsWith('.mjs'))return [[process.execPath,name,...args]];
  throw Error('Usage: node scripts/report.mjs development|check|test|production|--test <files>|<script.mjs> [args]');
}

export function run(args){
  const plan=commands(args);
  mkdirSync('test-results',{recursive:true});
  const log=mkdtempSync('test-results/check-')+'/output.log';
  const fd=openSync(log,'wx',0o600);
  const started=Date.now();
  let status=0,error;
  try{
    for(const [program,...argv] of plan){
      const result=spawnSync(program,argv,{stdio:['ignore',fd,fd],windowsHide:true});
      status=result.status??1;
      if(status!==0){
        error=result.error?.message||result.signal;
        break;
      }
    }
  }finally{closeSync(fd)}
  const raw=readFileSync(log,'utf8');
  console.log(summarize(raw,status));
  if(error)console.error(clip(error));
  console.log((Date.now()-started)+'ms · '+Buffer.byteLength(raw)+' bytes · '+log);
  return status;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  process.exitCode=run(process.argv.slice(2));
}
