import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {styles,shared,additional,focus} from './owners.mjs';
const root=new URL('../',import.meta.url);
const guideFile='docs/DEVELOPMENT.md';
const read=path=>fs.readFileSync(new URL(path,root),'utf8');
const exists=path=>fs.existsSync(new URL(path,root));
const tools=JSON.parse(read('tools.json'));
const topics=[...Object.keys(shared),...Object.keys(tools)];
function source(ref){
  const [file,anchor]=ref.split('#');
  if(!exists(file))throw Error('Missing source '+file);
  if(!anchor)return file;
  const line=read(file).split('\n').findIndex(s=>s.includes(anchor))+1;
  if(!line)throw Error('Missing anchor '+ref);
  return file+':'+line+'  '+anchor;
}
function owners(id){
  if(Object.hasOwn(shared,id))return shared[id];
  const test='scripts/browser/'+id+'.mjs';
  return [...new Set([
    'templates/'+id+'.html',...tools[id].scripts.filter(p=>!p.startsWith('data/')),
    ...(additional[id]||[]),...(['arbitrations','bounties','fissures','dashboard'].includes(id)?['scripts/browser/feeds.mjs']:[]),...styles[id].split(' ').map(k=>'css/'+k+'.css'),
    ...['i18n/tools/'+id+'.js','templates/icons/'+id+'.html'].filter(exists),
    test,'tools.json'
  ])];
}
// Keep one source for both the human-readable guide and focused instructions.
function guides(){
  const named=['ui','extend','site','startup','browser','performance','ci'];
  const groups=new Map(),allowed=new Set([...topics,...named]);
  for(const block of read(guideFile).split(/^## /m).slice(1)){
    const [title,tag,...lines]=block.trim().split(/\r?\n/);
    if(title==='Source index')continue;
    const names=tag?.match(/^<!-- for: ([\w -]+) -->$/)?.[1].split(' ');
    if(!names||!lines.join('').trim())throw Error('Check guide section '+title);
    for(const id of names){
      if(!allowed.has(id))throw Error('Unknown guide topic '+id);
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push('## '+title+'\n'+lines.join('\n').trim());
    }
  }
  for(const key of ['development','release','accounts','sharing','hub',...named]){
    if(!groups.has(key))throw Error('Missing guide '+key);
  }
  return groups;
}

// Match literally, including in single-line dictionaries. Give later files
// room and tell the reader exactly how many matching lines were omitted.
function findMatches(files,query){
  const hits=[];
  let total=0;
  for(const file of files){
    if(/^data\/(?:drops|loadouts)\.json$/.test(file)||/\/generated-/.test(file))continue;
    let shown=0;
    for(const [i,line] of read(file).split(/\r?\n/).entries()){
      const pos=line.indexOf(query);
      if(pos<0)continue;
      total++;
      if(shown>=2||hits.length>=8)continue;
      const from=Math.max(0,pos-55),to=from+190;
      hits.push(file+':'+(i+1)+' '+(from?'…':'')+line.slice(from,to).trim()+(to<line.length?'…':''));
      shown++;
    }
  }
  if(!total)hits.push('No literal matches. Try another topic or a wider search.');
  if(total>hits.length)hits.push((total-hits.length)+' more matching lines. Narrow the search.');
  return hits.join('\n');
}
// Keep the three generated lists in the index, outside always-loaded instructions.
async function indexLists(){
  const {languages}=await import('./locales.mjs');
  return [
    ['Tools',Object.keys(tools)],
    ['Shared topics',Object.keys(shared)],
    ['Locales',['en',...languages]]
  ].map(([label,ids])=>{
    if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!/^[\w.-]+$/.test(id)))
      throw Error('Review '+label+' in the source before refreshing '+guideFile);
    const marker='<!-- context:'+label+' -->';
    const text='- **'+label+' ('+ids.length+')** '+ids.join(' ');
    return {label,text,marker};
  });
}
export async function refreshIndex(before){
  const section=before.split(/^## /m).filter(s=>s.startsWith('Source index\n')||s.startsWith('Source index\r\n'));
  if(section.length!==1)throw Error('Expected one Source index in '+guideFile);
  let next=before;
  for(const {label,text,marker} of await indexLists()){
    const lines=next.split(/\r?\n/).filter(line=>line.endsWith(marker));
    if(lines.length!==1||!lines[0].startsWith('- **'+label+' (')||!section[0].includes(lines[0]))
      throw Error('Restore one generated '+label+' list in '+guideFile+' under Source index');
    next=next.replace(lines[0],text+' '+marker);
  }
  return next;
}
async function syncAgents(write){
  const before=read(guideFile),next=await refreshIndex(before);
  if(next===before){
    if(write)console.log('Source index lists are current');
    return;
  }
  if(!write){
    console.warn('Refresh '+guideFile+' with node scripts/context.mjs --sync-agents');
    return;
  }
  fs.writeFileSync(new URL(guideFile,root),next);
  console.log('Updated source index lists');
}
function topicInfo(id,part){
  const refs=part?focus[id][part]:owners(id);
  const data=part?[]:(tools[id]?.scripts||[]).filter(p=>p.startsWith('data/')&&p!=='data/bounty-rewards.js');
  let test='node scripts/build.mjs && node scripts/browser.mjs'+(Object.hasOwn(tools,id)?' --tool '+id:'');
  if(id==='development')test='node scripts/report.mjs development';
  if(id==='accounts'&&part==='sync'||id==='offline'&&part==='startup'){
    test='node scripts/build.mjs && node accounts/build.mjs && node --test accounts/test.mjs && node accounts/browser.mjs '+
      (part==='sync'?'--shard sync':'--audit-startup');
  }
  return {refs,data,test};
}

function index(files,filter){
  const needle=filter?.toLowerCase();
  const out=[];
  for(const file of files.filter(name=>/\.m?js$/.test(name))){
    const names=[];
    for(const [i,line] of read(file).split('\n').entries()){
      const match=line.match(/^\s*(?:export (?:default )?)?(?:async )?function (\w+)\s*\(|^\s*const (\w+)\s*=\s*(?:async )?(?:\([^)]*\)|\w+)\s*=>/);
      const name=match&&(match[1]||match[2]);
      if(name&&(!needle||name.toLowerCase().includes(needle)))names.push(name+':'+(i+1));
    }
    if(names.length)out.push(file+' '+names.join(' '));
  }
  return out.join('\n')||'No matching functions. Try --find.';
}

// Only expand mapped paths. Keep single-line catalogs, SVGs and translations bounded.
function excerpts(ranges,scope){
  const allowed=scope||new Set(topics.flatMap(id=>{
    const {refs,data}=topicInfo(id);
    return [...refs,...data,...Object.values(focus[id]||{}).flat()].map(ref=>ref.split('#')[0]);
  }));
  let remaining=48;
  const opened=new Map();
  return ranges.map(range=>{
    const [,file,start,end=start]=range.match(/^([^:]+):([1-9]\d*)(?:-([1-9]\d*))?$/)||[];
    const length=Number(end)-Number(start)+1;
    if(!allowed.has(file)||!(length>0&&length<=remaining))throw Error('Use mapped file:line[-end], up to 48 lines total.');
    if(!opened.has(file))opened.set(file,read(file).split(/\r?\n/));
    const lines=opened.get(file);
    if(Number(end)>lines.length)throw Error('Range past end of '+file);
    remaining-=length;
    return range+'\n'+lines.slice(start-1,Number(end)).map(s=>s.length>240?s.slice(0,239)+'…':s).join('\n');
  }).join('\n');
}

const usage='Usage: node scripts/context.mjs <topic> [section] [--brief [topics/guides…]] [--find <literal>|--index name|--lines ranges…]\n'+
  '       <topic> [section] [--index [name]|--measure|--summary] | --lines file:start[-end] …\n'+
  '       --guide <names…> | --list | --check | --sync-agents';
export function contextText([topic,...args]){
  if(topic==='--lines'&&args.length)return excerpts(args);
  if(topic==='--guide'&&args.length){
    const available=guides();
    if(args.some(name=>!available.has(name)))throw Error('Available guides: '+[...available.keys()].join(' '));
    return [...new Set(args.flatMap(name=>available.get(name)))].join('\n\n');
  }
  const sections=Object.keys(focus[topic]||{});
  const part=args[0]&&!args[0].startsWith('--')?args.shift():undefined;
  if(!topics.includes(topic)||part&&!sections.includes(part))
    throw Error(usage+'\n'+topics.join(' ')+' '+sections.join(' '));
  const brief=args[0]==='--brief',extra=[],notes=new Set();
  if(brief){
    args.shift();
    const available=guides();
    while(args.length&&!args[0].startsWith('--')){
      const id=args.shift();
      if(!topics.includes(id)&&!available.has(id))throw Error('Unknown topic or guide: '+id);
      extra.push(id);
    }
    for(const id of [topic,...extra])for(const note of available.get(id)||[])notes.add(note);
  }
  const [format,query]=args;
  const formats=brief?['--find','--index','--lines']:['--measure','--summary','--index','--find'];
  if(args.length&&!formats.includes(format))throw Error(usage);
  if(format==='--lines'){
    if(!query)throw Error(usage);
  }else{
    if(args.length>2||((format==='--find'||brief&&format==='--index')&&query===undefined))throw Error(usage);
    if(query!==undefined&&(!['--index','--find'].includes(format)||!query.trim()||query.length>120||/[\r\n]/.test(query)))throw Error(usage);
  }
  const ids=[...new Set([topic,...extra.filter(id=>topics.includes(id))])];
  const info=ids.map(id=>topicInfo(id,id===topic?part:undefined));
  const refs=new Set(info.flatMap(x=>x.refs));
  // A line-numbered anchor already includes the source path.
  for(const ref of refs)if(ref.includes('#'))refs.delete(ref.split('#')[0]);
  const files=[...new Set([...refs].map(ref=>ref.split('#')[0]))];
  const data=[...new Set(info.flatMap(x=>x.data))];
  let hits;
  if(format==='--index')hits=index(files,query);
  if(format==='--find')hits=findMatches([...new Set([...files,...data])],query);
  if(format==='--lines')hits=excerpts(args.slice(1),new Set([...files,...data]));
  if(hits&&!brief)return hits;
  const paths=hits?[hits]:[...Array.from(refs,source),data.length?'Data (search only) '+data.join(' '):'',
    !part&&sections.length?'Sections '+sections.join(' '):''];
  const tests=new Set(info.map(x=>x.test));
  const manifest=[...paths,...tests].filter(Boolean).join('\n');
  if(brief)return [manifest,[...notes].join('\n\n')].filter(Boolean).join('\n');
  if(!format)return manifest;
  const sizes=Object.fromEntries(files.map(file=>[file,fs.statSync(new URL(file,root)).size]));
  const result={topic,section:part,files:files.length,sourceBytes:Object.values(sizes).reduce((a,b)=>a+b,0),manifestBytes:Buffer.byteLength(manifest+'\n')};
  if(format==='--measure')result.bytesByFile=sizes;
  return JSON.stringify(result);
}

async function main(args){
  if(args.length===1&&args[0]==='--list')return console.log((await indexLists()).map(row=>row.text).join('\n'));
  if(args.length===1&&args[0]==='--sync-agents')return syncAgents(true);
  if(args.length===1&&args[0]==='--check'){
    guides();
    for(const id of topics)for(const refs of [owners(id),...Object.values(focus[id]||{})])refs.forEach(source);
    console.log('Source map checked for '+topics.length+' topics');
    // Documentation drift is advisory. Source and anchor errors above still fail.
    try{await syncAgents(false)}catch(error){console.warn('Review '+guideFile+':',error.message)}
  }else console.log(contextText(args));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{await main(process.argv.slice(2))}
  catch(error){console.error(error.message);process.exitCode=1}
}
