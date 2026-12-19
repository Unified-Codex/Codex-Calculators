import fs from 'node:fs';
import {styles,shared,additional,focus} from './owners.mjs';
import {developmentTests} from './report.mjs';
const root=new URL('../',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');
const exists=path=>fs.existsSync(new URL(path,root));
const tools=JSON.parse(read('tools.json'));
const topics=[...Object.keys(shared),...Object.keys(tools)];
const [topic,...args]=process.argv.slice(2);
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
  for(const block of read('docs/DEVELOPMENT.md').split(/^## /m).slice(1)){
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
  if(!total)hits.push('No literal matches in the mapped sources. Check other topics or widen the search.');
  if(total>hits.length)hits.push((total-hits.length)+' more matching lines. Narrow the search or inspect the relevant file.');
  console.log(hits.join('\n'));
}
// Only the three marked lists are generated. Keep prose and line endings intact.
async function syncAgents(write){
  const {languages}=await import('./locales.mjs');
  const file='AGENTS.md',before=read(file);
  const lists=[
    ['Tools',Object.keys(tools)],
    ['Shared topics',Object.keys(shared)],
    ['Locales',['en',...languages]]
  ];
  let next=before;
  for(const [label,ids] of lists){
    if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!/^[\w.-]+$/.test(id)))
      throw Error('Review '+label+' in the source before refreshing '+file);
    const marker='<!-- context:'+label+' -->';
    const lines=next.split(/\r?\n/).filter(line=>line.endsWith(marker));
    if(lines.length!==1||!lines[0].startsWith('- **'+label+' ('))
      throw Error('Restore one generated '+label+' list in '+file);
    const list='- **'+label+' ('+ids.length+')** '+ids.map(id=>'`'+id+'`').join(', ')+' '+marker;
    next=next.replace(lines[0],list);
  }
  if(next===before){
    if(write)console.log('AGENTS.md lists are current');
    return;
  }
  if(!write){
    console.warn('Refresh AGENTS.md with node scripts/context.mjs --sync-agents');
    return;
  }
  fs.writeFileSync(new URL(file,root),next);
  console.log('Updated AGENTS.md lists');
}
if(topic==='--sync-agents'&&!args.length){
  await syncAgents(true);
}else if(topic==='--guide'&&args.length===1){
  const available=guides(),parts=available.get(args[0]);
  if(!parts){
    console.error('Available guides: '+[...available.keys()].join(' '));
    process.exit(1);
  }
  console.log(parts.join('\n\n'));
}else if(topic==='--check'&&!args.length){
  guides();
  for(const id of topics)for(const refs of [owners(id),...Object.values(focus[id]||{})])refs.forEach(source);
  console.log('Source map checked for '+topics.length+' topics');
  // Documentation drift is advisory. Source and anchor errors above still fail.
  try{await syncAgents(false)}catch(error){console.warn('Review AGENTS.md:',error.message)}
}else{
  const find=args.indexOf('--find');
  const query=find>=0?args.splice(find+1,1)[0]:null;
  const format=args.find(a=>a.startsWith('--')),part=args.find(a=>!a.startsWith('--'));
  const sections=Object.keys(focus[topic]||{});
  if(!topics.includes(topic)||args.length>Number(!!format)+Number(!!part)||part&&!sections.includes(part)||format&&!['--measure','--summary','--index','--brief','--find'].includes(format)||
    find>=0&&(!query?.trim()||query.length>120||/[\r\n]/.test(query))){
    console.error('Usage: node scripts/context.mjs <topic> [section] [--brief|--find <literal>|--measure|--summary|--index]');
    console.error('       node scripts/context.mjs --guide <name> | --check | --sync-agents');
    console.error(topics.join(' '),sections.join(' '));process.exit(1);
  }
  const refs=part?focus[topic][part]:owners(topic);
  const files=[...new Set(refs.map(ref=>ref.split('#')[0]))];
  const test=topic==='development'?'node --test '+developmentTests.join(' ')+' && node scripts/context.mjs --check':
    topic==='offline'&&part==='startup'?'node scripts/build.mjs && node accounts/build.mjs && node --test accounts/test.mjs && node accounts/browser.mjs --audit-startup':
    'node scripts/build.mjs && node scripts/browser.mjs'+(Object.hasOwn(tools,topic)?' --tool '+topic:'');
  const data=tools[topic]?.scripts.filter(p=>p.startsWith('data/')&&p!=='data/bounty-rewards.js')||[];
  if(topic==='riven')data.push('data/riven-stats-and-weapons.js');
  const manifest=[...refs.map(source),!part&&data.length?'Data (search only) '+data.join(' '):'',
    !part&&sections.length?'Sections '+sections.join(' '):'',test].filter(Boolean).join('\n')+'\n';
  if(format==='--brief'){
    process.stdout.write(manifest);
    const notes=guides().get(topic);
    if(notes)console.log(notes.join('\n\n'));
  }else if(format==='--find'){
    findMatches([...new Set([...files,...(part?[]:data)])],query);
  }else if(format==='--index'){
    for(const file of files.filter(name=>/\.m?js$/.test(name))){
      const lines=read(file).split('\n');
      const names=[];
      for(const [i,line] of lines.entries()){
        const match=line.match(/^\s*(?:export (?:default )?)?(?:async )?function (\w+)\s*\(|^\s*const (\w+)\s*=\s*(?:async )?(?:\([^)]*\)|\w+)\s*=>/);
        if(match)names.push((match[1]||match[2])+':'+(i+1));
      }
      if(names.length)console.log(file,names.join(' '));
    }
  }else if(format){
    const sizes=Object.fromEntries(files.map(file=>[file,fs.statSync(new URL(file,root)).size]));
    const result={topic,section:part,files:files.length,sourceBytes:Object.values(sizes).reduce((a,b)=>a+b,0),manifestBytes:Buffer.byteLength(manifest)};
    if(format==='--measure')result.bytesByFile=sizes;
    console.log(JSON.stringify(result));
  }else process.stdout.write(manifest);
}
