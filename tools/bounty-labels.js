window.codexBountyLabels=lang=>{
  const {order,fold}=window.bountyBoards;
  const {nodes,tasks,missions,labels}=window.bountyCatalog;
  const tau=window.fornaxGuide.localize(lang);
  const w=window.bountyWords[lang].split('|'),d=window.bountyDetails[lang].split('|');
  w[22]=d[20];
  const extra={Critter:['n',d[12],'1'],Corporate:['n',d[13],'2'],Garden:['n',d[14],'3'],
      Teralyst:['e','Teralyst','hunt'],Tridolon:['e','Teralyst · Gantulyst · Hydrolyst','hunt'],
      Exploiter:['v','Exploiter Orb','heist']};
  for(let i=1;i<=4;i++)extra['Profit'+i]=['v','Profit-Taker · '+d[26]+' '+i,'heist'];
  const boardName=b=>b==='t'?'Tau · Fornax':b==='n'?d[11]:w[28+order.indexOf(b)];
  const tierName=t=>({field:d[7],heist:d[9],hunt:d[10],N:'Narmer'})[t]||
    (t.startsWith('V')?w[24]+' '+t.slice(1):t.startsWith('A')?'Arcana '+t.slice(1):w[5]+' '+t);
  const pathName=p=>p==='both'?w[9]+' / '+w[10]:w[p==='steel'?10:9];
  const title=(s,locale=lang)=>locale==='en'?s.toLowerCase().replace(/(^|[\s(:-])([a-z]+)/g,(_,a,b)=>a+(a===' '&&/^(and|the|of|for|to)$/.test(b)?b:b[0].toUpperCase()+b.slice(1))):
    s.toUpperCase()===s?s.slice(0,1)+s.slice(1).toLowerCase():s;
  function missionName(id,locale=lang){
    if(id.startsWith('tau:'))return tau.mission(id);
    const text=labels[locale],node=nodes[id],job=missions[id];
    if(node){
      const name=text[node[1]],kind=title(text[node[2]],locale);
      return name===kind?name:name+' · '+kind;
    }
    if(job)return title(text[job[1]],locale);
    if(extra[id])return extra[id][1];
    if(id.startsWith('arcana'))return 'Arcana · '+d[23]+' '+id.slice(6);
    if(id.startsWith('vault'))return w[24]+' '+id.slice(5);
    if(id.startsWith('type:'))return title(text[labels.en.indexOf(id.slice(5))]||id.slice(5),locale);
    return id.replace(/^@/,'');
  }
  function taskName(id,locale=lang){
    const task=tasks[id];
    return task?labels[locale][task[1]].replaceAll('#',String(task[2])):id.replace(/Challenge$/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
  }
  // Some challenge IDs share the same requirement, including the count.
  const canonical=new Map();
  const taskKey=id=>{
    if(!tasks[id])return id;
    const k=tasks[id][0]+':'+taskName(id,'en');
    if(!canonical.has(k))canonical.set(k,id);
    return canonical.get(k);
  };
  Object.keys(tasks).forEach(taskKey);
  function decorate(r){
    const kind=nodes[r.mission]?labels.en[nodes[r.mission][2]]:'';
    const type=kind?'type:'+kind:'';
    const name=missionName(r.mission);
    const location=(r.site||'').replace(/^Tent/,d[8]+' ').replace(/^Chamber/,d[23]+' ')
      .replace(/^Bounty/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
    const objective=taskName(r.task);
    const search=fold([boardName(r.board),window.bountyWords.en.split('|')[28+order.indexOf(r.board)],name,objective,
      r.title,location,r.board==='d'?'Deimos Cambion Drift':'',r.board==='e'?'Plains of Eidolon':'',r.board==='v'?'Orb Vallis':'',
      r.ally,missionName(r.mission,'en'),taskName(r.task,'en'),tierName(r.tier),pathName(r.path)].join(' '));
    return {...r,kind:type,name,location,objective,search,taskKey:taskKey(r.task)};
  }
  return {tau,w,d,extra,boardName,tierName,pathName,title,missionName,taskName,taskKey,decorate};
};
