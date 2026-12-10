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
if(topic==='--check'){
  for(const id of topics)for(const refs of [owners(id),...Object.values(focus[id]||{})])refs.forEach(source);
  console.log('Source map checked for '+topics.length+' topics');
}else{
  const format=args.find(a=>a.startsWith('--')),part=args.find(a=>!a.startsWith('--'));
  const sections=Object.keys(focus[topic]||{});
  if(!topics.includes(topic)||args.length>Number(!!format)+Number(!!part)||part&&!sections.includes(part)||format&&!['--measure','--summary','--index'].includes(format)){
    console.error('Usage: node scripts/context.mjs <topic> [section] [--measure|--summary|--index]');
    console.error(topics.join(' '),sections.join(' '));process.exit(1);
  }
  const refs=part?focus[topic][part]:owners(topic);
  const files=[...new Set(refs.map(ref=>ref.split('#')[0]))];
  const test='node scripts/build.mjs && node scripts/browser.mjs'+(Object.hasOwn(tools,topic)?' --tool '+topic:'');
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
