// Only time-limited rows enter the feed cache. Permanent jobs are added separately.
(()=>{
  const boards={Zariman:'z',EntratiLab:'c',Hex:'h',Cetus:'e',Solaris:'v',Entrati:'d'};
  const order=[...Object.values(boards),'n','t'],catalog=window.bountyCatalog;
  const clean=s=>typeof s==='string'?s.trim().slice(0,140):'';
  const tag=s=>boards[clean(s).replace(/^\d+/,'').replace(/Syndicate$/,'')];
  const valid=(t,now)=>Number.isFinite(t)&&t>now&&t<=now+26*3600000;
  // Ordinary open-world tiers have stable level ranges even if a job disappears.
  const plains=['5–15','10–30','20–40','30–50','40–60'];
  const ranges={e:plains,v:plains,d:['5–15','15–25','25–30','30–40','40–60']};
  const sizes={z:5,c:5,h:7};
  function world(list,now){
    const rows=[];
    if(!Array.isArray(list))return rows;
    for(const item of list){
      const board=tag(item?.id),end=Date.parse(item?.expiry);
      if(/^\d*TauFornaxSyndicate$/.test(clean(item?.id))&&valid(end,now)&&!(Date.parse(item.activation)>now)){
        rows.push({board:'t',clock:true,end});
        continue;
      }
      if(!order.includes(board)||!valid(end,now)||Date.parse(item.activation)>now)continue;
      if(['e','v','d'].includes(board)&&Array.isArray(item.jobs)){
        for(const job of item.jobs){
          const title=clean(job?.type),levels=job?.enemyLevels;
          if(!title||!Array.isArray(levels)||levels.length!==2||!levels.every(Number.isFinite))continue;
          const table=clean(job.uniqueName),vault=table.match(/VaultBountyTier([ABC])/);
          const narmer=/Narmer/i.test(table+' '+title),steel=levels[0]===100;
          const id=(narmer?'N:':'')+clean(job.id).replace(/\d{11,}$/,'');
          const tier=vault?'V'+(vault[1].charCodeAt(0)-64):narmer?'N':steel?'6':String(ranges[board].indexOf(levels.join('–'))+1);
          if(tier==='0')continue;
          const mission=vault?'vault'+(title.match(/Chamber ([ABC])/i)?.[1]||tier):
            catalog.missions[id]?.[0]===board?id:'@'+title;
          const stages=Array.isArray(job.standingStages)?job.standingStages:[];
          const xp=stages.length&&stages.every(x=>Number.isFinite(x)&&x>=0)?stages.reduce((a,b)=>a+b,0):0;
          const rotation=table.match(/Table([ABC])Rewards/)?.[1];
          rows.push({board,end,mission,title,tier,levels:levels.join('–'),
            path:steel?'steel':'base',task:'',xp,rotation,stages:stages.length});
        }
      }
    }
    return rows;
  }
  function oracle(data,now){
    const rows=[],end=data?.expiry;
    if(!valid(end,now)||!data.bounties)return rows;
    for(const [name,jobs] of Object.entries(data.bounties)){
      const board=tag(name);
      // Oracle has no explicit tier. Reject the entire ambiguous board.
      if(!Array.isArray(jobs)||jobs.length!==sizes[board]||
        !jobs.every(job=>/^SolNode\d+$/.test(clean(job?.node))&&
          (job.challenge==null||typeof job.challenge==='string'&&!Object.hasOwn(Object.prototype,clean(job.challenge.split('/').pop())))&&
          (!catalog.nodes[job.node]||catalog.nodes[job.node][0]===board)))continue;
      for(const [i,job] of jobs.entries()){
        const mission=clean(job?.node),task=clean(job.challenge?.split('/').pop());
        const ally=clean(job.ally).split('/').pop().replace(/AllyAgent$/,'');
        rows.push({board,end,mission,task,ally,tier:String(i+1),path:'both'});
      }
    }
    return rows;
  }
  function field(data,now,damaged=new Set()){
    if(!valid(data?.expiry,now))return [];
    const groups=new Map();
    for(const [tagName,board] of [['CetusSyndicate','e'],['SolarisSyndicate','v'],['EntratiSyndicate','d']]){
      for(const [site,paths] of Object.entries(data[tagName]||{})){
        if(!Array.isArray(paths)||!/^(Tent[ABC]|Chamber[ABC]|Bounty\w+)$/.test(site))continue;
        for(const p of paths){
          const mission=clean(p).split('/').pop();
          if(catalog.missions[mission]?.[0]!==board){
            damaged.add(board+'|'+site);
            continue;
          }
          if(!groups.has(mission))groups.set(mission,{board,end:data.expiry,mission,path:'base',tier:'field',task:'',sites:[]});
          groups.get(mission).sites.push(site);
        }
      }
    }
    return [...groups.values()];
  }
  function cetus(data,now){
    const end=Date.parse(data?.expiry);
    if(!valid(end,now)||typeof data.isDay!=='boolean')throw Error('Invalid Cetus clock');
    if(data.isDay)return [{board:'e',clock:true,end}];
    return ['Teralyst','Tridolon'].map((mission,i)=>({board:'e',mission,end,tier:'hunt',task:'',path:'base',xp:i?5000:1000}));
  }
  const permanent=[
    ...['Critter','Corporate','Garden'].map((mission,i)=>({board:'n',mission,tier:String(i+1),levels:'30–40'})),
    ...['Profit1','Profit2','Profit3','Profit4','Exploiter'].map((mission,i)=>({board:'v',mission,tier:'heist',xp:1000,levels:i===3?'50–60':'40–60'}))
  ].map(r=>({...r,path:'base',task:'',fixed:true}));
  const preferred=['RescueBountyResc','ReclamationBountyCap','ReclamationBountyCache'];
  function priority(r){
    if(r.tier==='N')return 100;
    const i=preferred.indexOf(r.mission);
    if(r.board==='e'&&i>=0)return i;
    return r.tier==='field'?30:r.fixed?40:10;
  }
  function eligible(node,tier){
    return Object.entries(window.bountyRules[node]||{}).filter(([,tiers])=>!tier||tiers.includes(tier)).map(([id])=>id);
  }
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function matchesSearch(row,query){
    const words=fold(query).trim().split(/\s+/);
    // A location letter must match the tent or chamber, even if it occurs elsewhere in the row.
    if(/^(Tent|Chamber)[ABC]$/.test(row.site)){
      const phrase=' '+words.join(' ')+' ';
      const prefix=' '+fold(row.location.slice(0,-1));
      if(['A','B','C'].some(id=>!row.site.endsWith(id)&&phrase.includes(prefix+id.toLowerCase()+' ')))return false;
    }
    return words.every(s=>row.search.includes(s));
  }
  function match(row,rule){
    return (!rule.board||rule.board===row.board)&&(!rule.path||row.path==='both'||rule.path===row.path)
      &&(!rule.tier||rule.tier===row.tier)&&(!rule.mission||rule.mission===row.mission||rule.mission===row.kind)
      &&(!rule.task||rule.task===row.taskKey)&&(!rule.search||matchesSearch(row,rule.search));
  }
  function alertMatch(row,rule){
    return !!(rule.mission&&rule.tier&&(!row.taskKey||rule.task)&&match(row,rule));
  }
  window.bountyBoards={world,oracle,order,match,alertMatch,fold,field,cetus,permanent,priority,eligible};
})();
