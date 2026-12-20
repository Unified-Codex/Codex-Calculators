// Optional local presentation layer. The actual check, exit status and full
// combined output are authoritative. CI continues to run its normal commands.
import {spawnSync} from 'node:child_process';
import {closeSync,mkdirSync,mkdtempSync,openSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stripVTControlCharacters} from 'node:util';

export const developmentTests=['scripts/check-release-scope.mjs','scripts/check-browser-plan.mjs',
  'scripts/check-dev.mjs','scripts/check-workflow.mjs'];

const project=pathToFileURL(process.cwd()).href+'/';
function clip(line){
  const text=line.replaceAll(project,'').replaceAll(process.cwd(),'.');
  return text.length<=200?text:text.slice(0,160)+' … '+text.slice(-32);
}
function failures(lines){
  const groups=new Map();
  for(const line of new Set(lines)){
    const [,mode,width,message]=/^(source|dist) (\d+)px · (.+)$/.exec(line)||[];
    const key=width?mode+'\n'+message:line;
    if(!groups.has(key))groups.set(key,{line,widths:[]});
    if(width)groups.get(key).widths.push(width);
  }
  return [...groups.values()].map(({line,widths})=>
    widths.length>1?line.replace(/\d+px/,widths.join('/')+'px'):line);
}
export function summarize(output,status){
  const lines=stripVTControlCharacters(output).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const parts=[status===null?'No exit recorded':status===0?'Exit 0':'FAILED (exit '+status+')'];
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
  if(views.length)parts.push(views.length+' browser size'+(views.length===1?'':'s'));
  const metrics=lines.findLast(s=>s.startsWith('{"mode":')&&s.includes('"elapsedMs"'));
  if(metrics){
    try{
      const {mode,target,toolCount,viewports,elapsedMs,passed}=JSON.parse(metrics);
      parts.push(mode+' '+target+' ('+toolCount+'), '+viewports.join('/')+', '+elapsedMs+'ms');
      if(passed!==true)parts.push('CHECK METRICS');
    }catch{parts.push('Unreadable metrics, inspect log')}
  }
  const failure=/^(?:source|dist) \d+px · |Error(?: \[\w+\])?:|^not ok |^✖|^::error::/i;
  const alerts=lines.filter(s=>!/^(?:✔ |ok \d+ - |✖ failing tests:|(?:ℹ|#)\s+(?:fail|skipped) \d+$)/i.test(s)
    &&(failure.test(s)||/\b(?:warn(?:ing)?|unavailable|failed|fatal|skipped)\b|^Trace:/i.test(s)));
  if(alerts.length)parts.push(alerts.length===1?'1 diagnostic':alerts.length+' diagnostics');
  // Keep failed stages even if later views pass. Deduplicate before limiting
  // so a repeated warning or stack frame cannot crowd out the useful lines.
  const unique=rows=>[...new Set(rows.map(clip))];
  const errors=failures(alerts.filter(s=>failure.test(s))).slice(0,3);
  const details=[...errors,...unique(alerts.filter(s=>s.startsWith('Trace:'))).slice(0,3),
    ...unique(alerts.filter(s=>!failure.test(s)&&!s.startsWith('Trace:'))).slice(0,2)];
  if(status||errors.length){
    details.push(...unique(lines.filter(s=>/^assert[.(]|^at .*\.m?js:\d+/.test(s))).slice(0,4));
    if(!errors.length)details.push(...lines.slice(-4));
  }
  if(status===null&&lines.length&&lines.at(-1)!==metrics)details.push(lines.at(-1));
  return [parts.join(' · '),...unique(details)].join('\n');
}

export function checkStatus(ids,root='test-results'){
  if(!ids.length||ids.some(id=>!/^(?:check-)?[A-Za-z0-9]{6}$/.test(id))){
    return {code:1,text:'Usage: node scripts/report.mjs --status <id> [id ...]'};
  }
  const lines=[];
  let failure=0,pending=false;
  for(const arg of ids){
    const id=arg.slice(-6),dir=root+'/check-'+id;
    try{
      // Read the exit first. A log without a result can also belong to an
      // interrupted or older check, so never infer success from its contents.
      let result;
      try{result=JSON.parse(readFileSync(dir+'/result.json','utf8'))}
      catch(error){if(error.code!=='ENOENT')throw error}
      if(result!==undefined&&(!Number.isInteger(result?.status)||result.status<0||result.status>255))
        throw Error('Invalid check result');
      const raw=readFileSync(dir+'/output.log','utf8');
      lines.push(id+' '+summarize(raw,result?.status??null));
      if(result?.error)lines.push(clip(result.error));
      if(result===undefined)pending=true;
      else failure ||= result.status;
    }catch{
      lines.push(id+' Unable to read check, inspect '+dir);
      failure ||= 1;
    }
  }
  return {code:failure||(pending?2:0),text:lines.join('\n')};
}

export function commands([name,...args],platform=process.platform){
  if(name==='development'&&!args.length)return [[process.execPath,'--test',...developmentTests],
    [process.execPath,'scripts/context.mjs','--check']];
  // Only fixed npm targets can reach the Windows command interpreter.
  if(['check','test','production'].includes(name)){
    const parallel=name!=='check'&&args.length===1&&args[0]==='--parallel';
    if(args.length&&!parallel)throw Error('Only test and production accept --parallel');
    const task=(name==='test'?'test':'run '+name)+(parallel?' -- --parallel':'');
    return platform==='win32'?[['cmd.exe','/d','/c','npm.cmd '+task]]:[['npm',...task.split(' ')]];
  }
  if((name==='--test'&&args.length)||name?.endsWith('.mjs'))return [[process.execPath,name,...args]];
  throw Error('Usage: node scripts/report.mjs development|check|test [--parallel]|production [--parallel]|--test <files>|<script.mjs> [args]|--status <id> ...');
}

export function run(args){
  if(args[0]==='--status'){
    const {code,text}=checkStatus(args.slice(1));
    console.log(text);
    return code;
  }
  const plan=commands(args);
  mkdirSync('test-results',{recursive:true});
  const dir=mkdtempSync('test-results/check-'),log=dir+'/output.log';
  const fd=openSync(log,'wx',0o600);
  console.log(log);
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
  try{writeFileSync(dir+'/result.json',JSON.stringify({status,error}),{flag:'wx',mode:0o600})}
  catch{console.error('Warning: could not record the exit status for --status')}
  const raw=readFileSync(log,'utf8');
  console.log(summarize(raw,status));
  if(error)console.error(clip(error));
  console.log((Date.now()-started)+'ms · '+Buffer.byteLength(raw)+' bytes');
  return status;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  process.exitCode=run(process.argv.slice(2));
}
