// Normalize both feeds into time-limited rows. Never infer a random encounter from a reward table.
(()=>{
  const boards={Zariman:'z',EntratiLab:'c',Hex:'h',Cetus:'e',Solaris:'v',Entrati:'d',
    SteelMeridian:'sm',Arbiters:'ah',CephalonSuda:'cs',Perrin:'ps',RedVeil:'rv',NewLoka:'nl'};
  const order=Object.values(boards),catalog=window.bountyCatalog;
  const dailyTypes=new Map(window.codexFissureNodes.map(([node,type])=>[node,type]));
  const clean=s=>typeof s==='string'?s.trim().slice(0,140):'';
  const tag=s=>boards[clean(s).replace(/^\d+/,'').replace(/Syndicate$/,'')];
  const valid=(t,now)=>Number.isFinite(t)&&t>now&&t<=now+26*3600000;
  function world(list,now){
    const rows=[];
    if(!Array.isArray(list))return rows;
    for(const item of list){
      const board=tag(item?.id),end=Date.parse(item?.expiry);
      if(!order.includes(board)||!valid(end,now)||Date.parse(item.activation)>now)continue;
      if(order.indexOf(board)>=6){
        for(const name of Array.isArray(item.nodes)?item.nodes:[]){
          const node=clean(name);
          if(node)rows.push({board,end,mission:'@'+node,type:dailyTypes.get(node)||'',tier:'daily',path:'base',task:''});
        }
      }else if(['e','v','d'].includes(board)&&Array.isArray(item.jobs)){
        for(const [i,job] of item.jobs.entries()){
          const title=clean(job?.type),levels=job?.enemyLevels;
          if(!title||!Array.isArray(levels)||levels.length!==2||!levels.every(Number.isFinite))continue;
          const table=clean(job.uniqueName),vault=table.match(/VaultBountyTier([ABC])/);
          const narmer=/Narmer/i.test(table+' '+title),steel=levels[0]===100;
          const id=(narmer?'N:':'')+clean(job.id).replace(/\d{11,}$/,'');
          const tier=vault?'V'+(vault[1].charCodeAt(0)-64):narmer?'N':steel?'6':String(i+1);
          const mission=vault?'vault'+(title.match(/Chamber ([ABC])/i)?.[1]||tier):
            catalog.missions[id]?.[0]===board?id:'@'+title;
          rows.push({board,end,mission,title,tier,levels:levels.join('–'),path:steel?'steel':'base',task:''});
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
      if(!['z','c','h'].includes(board)||!Array.isArray(jobs))continue;
      for(const [i,job] of jobs.entries()){
        const mission=clean(job?.node),task=clean(job?.challenge?.split?.('/').pop());
        if(!/^SolNode\d+$/.test(mission))continue;
        const ally=clean(job.ally).split('/').pop().replace(/AllyAgent$/,'');
        rows.push({board,end,mission,task,ally,tier:String(i+1),path:'both'});
      }
    }
    return rows;
  }
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function match(row,rule){
    return (!rule.board||rule.board===row.board)&&(!rule.path||row.path==='both'||rule.path===row.path)
      &&(!rule.tier||rule.tier===row.tier)&&(!rule.mission||rule.mission===row.mission||rule.mission===row.kind)
      &&(!rule.task||rule.task===row.taskKey)&&(!rule.search||fold(rule.search).split(/\s+/).every(s=>row.search.includes(s)));
  }
  window.bountyBoards={world,oracle,order,match,fold,dailyTypes};
})();
