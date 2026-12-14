// Only time-limited rows enter the feed cache. Permanent jobs are added separately.
(()=>{
  const boards={Zariman:'z',EntratiLab:'c',Hex:'h',Cetus:'e',Solaris:'v',Entrati:'d'};
  const order=[...Object.values(boards),'n','t'],catalog=window.bountyCatalog;
  const clean=s=>typeof s==='string'?s.trim().slice(0,140):'';
  const tag=s=>boards[clean(s).replace(/^\d+/,'').replace(/Syndicate$/,'')];
  const valid=(t,now)=>Number.isFinite(t)&&t>now&&t<=now+26*3600000;
  // These providers serialize activation in UTC. An absent or damaged value
  // must stay unknown, never become a start inferred from the expiry.
  function activation(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value))return;
    const start=Date.parse(value);
    if(Number.isSafeInteger(start)&&start>0&&new Date(start).toISOString().slice(0,19)===value.slice(0,19))return start;
  }
  // Ordinary open-world tiers have stable level ranges even if a job disappears.
  const plains=['5–15','10–30','20–40','30–50','40–60'];
  const ranges={e:plains,v:plains,d:['5–15','15–25','25–30','30–40','40–60']};
  const regularBoards=Object.keys(ranges);
  const sizes={z:5,c:5,h:7};
  const narmerJob=job=>/Narmer/i.test(clean(job?.uniqueName)+' '+clean(job?.type));
  function world(list,now){
    const rows=[],dusk=new Map();
    if(!Array.isArray(list))return rows;
    for(const item of list){
      const board=tag(item?.id),end=Date.parse(item?.expiry),start=activation(item?.activation);
      const timing=start===undefined?{end}:{start,end};
      if(/^\d*TauFornaxSyndicate$/.test(clean(item?.id))&&valid(end,now)&&!(start>now)){
        rows.push({board:'t',clock:true,...timing});
        continue;
      }
      if(!order.includes(board)||!valid(end,now)||start>now)continue;
      if(['e','v','d'].includes(board)&&Array.isArray(item.jobs)){
        if(item.jobs.some(job=>job?.timeBound&&narmerJob(job)))timing.timedNarmer=true;
        for(const job of item.jobs){
          const title=clean(job?.type),levels=job?.enemyLevels;
          if(!title||!Array.isArray(levels)||levels.length!==2||!levels.every(Number.isFinite))continue;
          const table=clean(job.uniqueName),vault=table.match(/VaultBountyTier([ABC])/);
          const narmer=narmerJob(job),steel=levels[0]===100;
          let slot=timing;
          if(narmer&&job.timeBound){
            const phase=clean(job.timeBound).toLowerCase(),until=activation(job.expiry);
            const paired=start!==undefined&&activation(item.expiry)===end;
            if(board==='e'&&phase==='day'&&until<end&&!(start>=until)){
              // The feed includes both jobs, even after Cetus has closed.
              // Retain its exact cutoff only for the matching board rotation.
              if(paired){
                const key=start+'|'+end;
                if(!dusk.has(key))dusk.set(key,until);
                else if(dusk.get(key)!==until)dusk.set(key,NaN);
              }
              if(until<=now)continue;
              slot={...timing,boardEnd:end,end:until};
            }else if(board==='v'&&phase==='night'&&paired&&until===end){
              // Board activation identifies the rotation, never the job's
              // start for first-scan notifications.
              slot={timedNarmer:true,boardStart:start,end};
            }else continue;
          }
          const id=(narmer?'N:':'')+clean(job.id).replace(/\d{11,}$/,'');
          const tier=vault?'V'+(vault[1].charCodeAt(0)-64):narmer?'N':steel?'6':String(ranges[board].indexOf(levels.join('–'))+1);
          if(tier==='0')continue;
          const mission=vault?'vault'+(title.match(/Chamber ([ABC])/i)?.[1]||tier):
            catalog.missions[id]?.[0]===board?id:'@'+title;
          const stages=Array.isArray(job.standingStages)?job.standingStages:[];
          const xp=stages.length&&stages.every(x=>Number.isFinite(x)&&x>=0)?stages.reduce((a,b)=>a+b,0):0;
          const rotation=table.match(/Table([ABC])Rewards/)?.[1];
          rows.push({board,...slot,mission,title,tier,levels:levels.join('–'),
            path:steel?'steel':'base',task:'',xp,rotation,stages:stages.length});
        }
      }
    }
    // The Solaris entry may precede the Cetus entry. An absent or
    // contradictory day cutoff cannot establish night availability.
    return rows.filter(r=>{
      if(r.boardStart!==undefined)return dusk.get(r.boardStart+'|'+r.end)<=now;
      if(r.boardEnd!==undefined)return !Number.isNaN(dusk.get(r.start+'|'+r.boardEnd));
      return true;
    });
  }
  // Narmer, Vaults, Steel Path and Tau clocks are not evidence that the
  // ordinary offers were published. A board may legitimately omit a tier.
  const active=(r,now)=>valid(r.end,now)&&!(r.start>now);
  function missingWorld(rows,now=Date.now()){
    return regularBoards.filter(board=>!rows.some(r=>r.board===board&&/^[1-5]$/.test(r.tier)&&active(r,now)));
  }
  function mergeWorld(primary,backup,now=Date.now()){
    const fresh=r=>!r.retained&&active(r,now);
    const rows=primary.filter(fresh);
    for(const board of [...missingWorld(rows,now),'t']){
      const offers=backup.filter(r=>r.board===board&&fresh(r));
      // Never choose between conflicting backup rotations or mission IDs.
      if(new Set(offers.map(r=>r.boardEnd??r.end)).size>1||
         new Set(offers.map(r=>r.boardStart??r.start).filter(Number.isFinite)).size>1)continue;
      const tiers=new Map(offers.map(r=>[r.tier,r]));
      if(offers.some(r=>tiers.get(r.tier).mission!==r.mission))continue;
      for(const r of tiers.values()){
        if(!rows.some(p=>p.board===board&&p.tier===r.tier))rows.push(r);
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
    const end=Date.parse(data?.expiry),start=activation(data?.activation);
    if(!valid(end,now)||typeof data.isDay!=='boolean'||
      data.state!=null&&clean(data.state).toLowerCase()!==(data.isDay?'day':'night'))throw Error('Invalid Cetus clock');
    if(start>now)return [];
    const timing=start===undefined?{end}:{start,end};
    if(data.isDay)return [{board:'e',clock:true,...timing}];
    return ['Teralyst','Tridolon'].map((mission,i)=>({board:'e',mission,...timing,tier:'hunt',task:'',path:'base',xp:i?5000:1000}));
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
  const safeId=id=>typeof id==='string'&&!Object.hasOwn(Object.prototype,id);
  function validRow(r){
    if(!r||!order.includes(r.board)||!Number.isSafeInteger(r.end)||r.end>Date.now()+26*3600000)return false;
    if(r.start!==undefined&&(!Number.isSafeInteger(r.start)||r.start<=0||r.start>=r.end))return false;
    if(r.clock===true)return true;
    if(![r.mission,r.tier,r.task].every(safeId)||!['base','steel','both'].includes(r.path))return false;
    if(['title','levels','ally','rotation','site'].some(k=>r[k]!=null&&typeof r[k]!=='string'))return false;
    if(['xp','stages'].some(k=>r[k]!=null&&!Number.isFinite(r[k])))return false;
    if(r.tier==='field')return Array.isArray(r.sites)&&r.sites.length>0&&r.sites.every(s=>typeof s==='string'&&/^(Tent[ABC]|Chamber[ABC]|Bounty\w+)$/.test(s));
    return !r.sites;
  }
  function preferences(stored){
    const {nodes,missions,labels}=catalog;
    const rules=Array.isArray(stored)?stored.filter(x=>x&&typeof x==='object'&&Object.values(x).every(v=>typeof v==='string')
    &&[x.mission??'',x.task??'',x.tier??''].every(safeId)
      &&(!x.board||order.includes(x.board))&&x.tier!=='daily'&&(!x.mission?.startsWith('@')||x.board)
    &&(!x.mission?.startsWith('type:')||Object.values(nodes).some(n=>'type:'+labels.en[n[2]]===x.mission))):[];
    // Older versions filed both planets' Narmer jobs under Cetus.
    for(const f of rules)if(f.board&&f.mission?.startsWith('N:')&&missions[f.mission])f.board=missions[f.mission][0];
    return rules;
  }
  function combine(parse,incoming,previous,now,damaged){
    const expected=parse===oracle?['z','c','h']:parse===cetus?['e']:regularBoards;
    const rows=incoming.slice();
    let incomplete=damaged.size>0||parse===world&&missingWorld(incoming,now).length>0;
    const timedNarmer=parse===world&&incoming.some(r=>r.timedNarmer);
    for(const board of expected){
      const fresh=incoming.filter(r=>r.board===board);
      if(!fresh.length)incomplete=true;
      for(const old of previous){
        if(old.board!==board||old.end<=now)continue;
        // Older caches could list both Narmer jobs for the full rotation.
        if(timedNarmer&&old.tier==='N')continue;
        if(fresh.length){
          if(parse===cetus||!fresh.some(r=>(r.boardEnd??r.end)===(old.boardEnd??old.end)))continue;
          if(parse===field){
            // A partial site can confirm individual missions, but cannot cancel the rest.
            const sites=old.sites.filter(site=>!fresh.some(r=>r.sites.includes(site)&&
              (!damaged.has(board+'|'+site)||r.mission===old.mission)));
            if(sites.length){rows.push({...old,sites,retained:true});incomplete=true}
            continue;
          }
          if(fresh.some(r=>r.tier===old.tier))continue;
        }
        rows.push({...old,retained:true});incomplete=true;
      }
    }
    if(parse===world&&!rows.some(r=>r.board==='t')){
      const clock=previous.find(r=>r.board==='t'&&r.clock&&r.end>now);
      if(clock){rows.push({...clock,retained:true});incomplete=true}
    }
    return {rows,incomplete};
  }
  window.bountyBoards={activation,validRow,preferences,combine,world,missingWorld,mergeWorld,oracle,order,match,alertMatch,fold,field,cetus,permanent,priority,eligible};
})();
