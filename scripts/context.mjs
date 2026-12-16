import fs from 'node:fs';
import {styles,shared,additional,focus} from './owners.mjs';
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
}else if(topic==='--check'){
  for(const id of topics)for(const refs of [owners(id),...Object.values(focus[id]||{})])refs.forEach(source);
  console.log('Source map checked for '+topics.length+' topics');
  // Documentation drift is advisory. Source and anchor errors above still fail.
  try{await syncAgents(false)}catch(error){console.warn('Review AGENTS.md:',error.message)}
}else{
  const format=args.find(a=>a.startsWith('--')),part=args.find(a=>!a.startsWith('--'));
  const sections=Object.keys(focus[topic]||{});
  if(!topics.includes(topic)||args.length>Number(!!format)+Number(!!part)||part&&!sections.includes(part)||format&&!['--measure','--summary','--index'].includes(format)){
    console.error('Usage: node scripts/context.mjs <topic> [section] [--measure|--summary|--index]');
    console.error('       node scripts/context.mjs --check | --sync-agents');
    console.error(topics.join(' '),sections.join(' '));process.exit(1);
  }
  const refs=part?focus[topic][part]:owners(topic);
  const files=[...new Set(refs.map(ref=>ref.split('#')[0]))];
  const test=topic==='development'?'node --test scripts/check-release-scope.mjs scripts/check-browser-plan.mjs scripts/check-dev.mjs && node scripts/context.mjs --check':
    topic==='offline'&&part==='startup'?'node scripts/build.mjs && node accounts/build.mjs && node --test accounts/test.mjs && node accounts/browser.mjs --audit-startup':
    'node scripts/build.mjs && node scripts/browser.mjs'+(Object.hasOwn(tools,topic)?' --tool '+topic:'');
  const data=tools[topic]?.scripts.filter(p=>p.startsWith('data/')&&p!=='data/bounty-rewards.js')||[];
  if(topic==='riven')data.push('data/riven-stats-and-weapons.js');
  const manifest=[...refs.map(source),!part&&data.length?'Data (search only) '+data.join(' '):'',
    !part&&sections.length?'Sections '+sections.join(' '):'',test].filter(Boolean).join('\n')+'\n';
  if(format==='--index'){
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
