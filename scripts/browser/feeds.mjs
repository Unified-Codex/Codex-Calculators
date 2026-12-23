// Synthetic feeds only. The browser suite never depends on the current game rotation.
export function nightwaveFeed(now=Date.now()){
  const date=offset=>new Date(now+offset).toISOString();
  const active={activation:date(-60000),expiry:date(3600000)};
  const weekly={...active,reputation:4500};
  const daily={...active,isDaily:true,reputation:1000};
  const elite={...active,isElite:true,reputation:7000};
  return {activation:date(-86400000),expiry:date(7200000),activeChallenges:[
    {...elite,title:'Expert',desc:'Complete 3 Sorties.'},
    {...daily,title:'Melee',desc:'Defeat 150 enemies with a Melee weapon.',expiry:date(1800000)},
    {...weekly,title:'Permanent',isPermanent:true,desc:'Complete 15 missions.'},
    {...weekly,title:'Season Weekly Bow Offense',desc:'[PH] Season Weekly Bow Offense Desc'},
    {...weekly,title:'Test <b>act</b>',desc:'With a squad of 4, complete 3 separate missions without letting the defense target fall below 80% health.'},
    {...weekly,title:'Patrol',desc:'Defeat 500 enemies.'},
    {...weekly,title:'Eximus',desc:'Defeat 30 Eximus units.'},
    {...elite,title:'Kill Shot',desc:'Defeat 1,500 enemies.'},
    {...daily,title:'Visit',desc:'Visit a Featured Dojo.',expiry:date(600000)},
    {...daily,title:'Mods',desc:'Pick up 8 Mods.',expiry:date(1200000)},
    {...weekly,title:'Expired',expiry:date(0)},
    {...weekly,title:'Future',activation:date(120000)},
    {...weekly,title:'Invalid',expiry:'unknown'},
    {...weekly,title:'Bad Standing',reputation:-1234},
    null
  ]};
}

export async function installFeeds(ctx,arbitrationTime=Date.now){
  // Explicit outage by default. Individual recovery tests supply a fresh backup.
  await ctx.route('https://codex-accounts.unified-codex.workers.dev/api/rotations',route=>
    route.fulfill({status:503,json:{reason:'fixture-offline'},headers:{'access-control-allow-origin':'*'}}));
  let arbRequests=0;
  await ctx.route('https://browse.wf/arbys.txt',route=>{
    arbRequests++;
    if(arbRequests>1)return route.abort();
    const first=Math.floor(arbitrationTime()/3600000)*3600;
    const body=Array.from({length:91*24+1},(_,i)=>(first+i*3600)+','+['SolNode25','SolNode711','SolNode87','SolNode450','SettlementNode11'][i%5]).join('\n');
    return route.fulfill({body,headers:{'access-control-allow-origin':'*'}});
  });
  let bountyRequests=0;
  let bountyExpiry=Date.now()+5400000;
  const board=(tag,jobs=[],nodes=[])=>({id:bountyExpiry+tag+'Syndicate',expiry:new Date(bountyExpiry).toISOString(),jobs,nodes});
  const bountyRoute=(route,json)=>{
    if(++bountyRequests>4&&bountyRequests<=8)return route.abort();
    return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  };
  const syndicates=()=>[
    board('TauFornax'),
    board('Cetus',[{id:'CaptureBountyCapTwo'+bountyExpiry,type:'Spy Catcher',enemyLevels:[5,15],standingStages:[500,500,500],uniqueName:'/TierATableARewards'},
      {id:'RescueBountyResc'+bountyExpiry,type:'Search and Rescue',enemyLevels:[100,100]},
      {id:'AttritionBountyExt'+bountyExpiry,type:'For the Unum (Narmer)',enemyLevels:[50,70]}]),
    board('Solaris',[{id:'VenusIntelJobRecovery'+bountyExpiry,type:'Recovery',enemyLevels:[5,15]},
      {id:'NarmerVenusCullJobExterminate'+bountyExpiry,type:'Crush the Cult (Narmer)',enemyLevels:[50,70]}]),
    board('Entrati',[{id:'DeimosKeyPiecesBounty'+bountyExpiry,type:'Key Pieces',enemyLevels:[15,25]},
      {type:'Isolation Vault Chamber B',enemyLevels:[30,40],uniqueName:'/VaultBountyTierATableBRewards'}]),
    ...['SteelMeridian','Arbiters','CephalonSuda','Perrin','RedVeil','NewLoka'].map(k=>board(k,[],['Everest (Earth)']))
  ];
  await ctx.route('https://api.warframestat.us/pc/syndicateMissions',route=>bountyRoute(route,syndicates()));
  await ctx.route('https://browse.wf/sp-incursions.txt',route=>route.fulfill({
    body:Math.floor(Date.now()/86400000)*86400+';SettlementNode14,SolNode36,SolNode710,SolNode25,ClanNode14,TauNode155',
    headers:{'access-control-allow-origin':'*'}
  }));
  await ctx.route('https://api.warframestat.us/pc/nightwave',route=>
    route.fulfill({json:nightwaveFeed(),headers:{'access-control-allow-origin':'*'}}));
  await ctx.route('https://api.warframestat.us/pc',route=>{
    const date=offset=>new Date(Date.now()+offset).toISOString();
    const active={activation:date(-60000),expiry:date(1800000)};
    const cycle=state=>({...active,state});
    const missions=[{node:'Test (Earth)',missionType:'Capture',type:'Capture'}];
    const fissures=['Earth','Lua','Veil','Fornax'].map((name,i)=>({...active,id:'mission-'+i,
      node:'Test ('+name+')',missionType:'Capture',tier:'Lith',isHard:i===1,isStorm:i===2,enemy:'Grineer'}));
    const archimedeas=['C T_ L A B','C T_ H E X'].map(typeKey=>({...active,typeKey,
      personalModifiers:[{key:'AnemicShields',name:'Anemic Shields',description:'[PH] Anemic Shields Desc'}],
      missions:[{missionType:'Defense',deviation:{name:'Test deviation',description:'Deviation effect'},
        risks:[{name:'Test risk',description:'Risk effect'},{name:'Elite test',description:'Elite effect',isHard:true}]}]}));
    const calendar={...active,season:'Fall',days:[
      {date:'1999-10-03T00:00:00Z',events:[{challenge:{title:'Check in',description:'Complete a task'}}]},
      {date:'1999-10-12T00:00:00Z',events:[{reward:'First prize'},{reward:'Second prize'}]},
      {date:'1999-11-02T00:00:00Z',events:[{type:'Birthday',dialogueName:'Eleanor'}]},
      {date:'1999-11-03T00:00:00Z',events:[{dialogueName:'Arthur'},{reward:'November prize'}]},
      {date:'1999-11-08T00:00:00Z',events:[{type:'Birthday'}]},
      {date:'1999-12-04T00:00:00Z',events:[]},
      {date:'1999-12-25T00:00:00Z',events:[{upgrade:{title:'Test buff',description:'Bonus effect'}},
        {upgrade:{title:'[PH] Clone Companion',description:'[PH] Clone Companion Desc'}},
        {upgrade:{title:'Energy Orbs',description:'[PH]'}}]}
    ]};
    const json={timestamp:date(0),fissures,syndicateMissions:syndicates(),
      cetusCycle:{...cycle('night'),isDay:false,expiry:new Date(bountyExpiry).toISOString()},earthCycle:cycle('day'),
      vallisCycle:cycle('cold'),cambionCycle:cycle('vome'),duviriCycle:cycle('joy'),zarimanCycle:cycle('corpus'),
      sortie:{...active,variants:missions},archonHunt:{...active,missions,boss:'Archon Nira'},voidTrader:{...active,location:'Relay'},
      alerts:[],events:[],dailyDeals:[],invasions:[],archimedeas,calendar,news:[{date:date(-1000),message:'Update',link:'javascript:alert(1)'}],
      nightwave:{activeChallenges:[
        {...active,title:'Elite test',isElite:true,reputation:7000,desc:'[PH] Elite test Desc'},
        {...active,title:'Patrol',isDaily:true,reputation:1000},
        {...active,title:'Weekly test',isPermanent:true,reputation:4500}
      ]}};
    return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  });
  await ctx.route('https://api.warframestat.us/pc/cetusCycle',route=>bountyRoute(route,{isDay:false,expiry:new Date(bountyExpiry).toISOString()}));
  await ctx.route('https://oracle.browse.wf/location-bounties',route=>bountyRoute(route,{expiry:bountyExpiry,CetusSyndicate:{
    TentA:['/ReclamationBountyCap'],TentB:['/ReclamationBountyCache'],TentC:['/ReclamationBountyCap']
  },SolarisSyndicate:{
    BountyWarehouse:['/VenusTheftJobResource','/VenusIntelJobSpy'],BountyRepairBay:['/VenusTheftJobResource'],
    BountyDigSite:['/VenusIntelJobResource'],BountyPufferFarm:['/VenusHelpingJobSpy'],
    BountyCoolantCoil:['/VenusIntelJobRecovery'],BountySunDial:['/VenusWetworkJobSpy'],BountyNefsHead:['/VenusArtifactJobAmbush']
  },EntratiSyndicate:{
    ChamberA:['/DeimosAreaDefenseBounty','/DeimosAssassinateBounty'],ChamberB:['/DeimosAreaDefenseBounty'],
    ChamberC:['/DeimosExcavateBounty'],TentA:['/DeimosPurifyBounty'],TentB:['/DeimosKeyPiecesBounty']
  }}));
  const jobs=(...numbers)=>numbers.map(n=>({node:'SolNode'+n}));
  await ctx.route('https://oracle.browse.wf/bounty-cycle',route=>bountyRoute(route,{expiry:bountyExpiry,bounties:{
    ZarimanSyndicate:[{node:'SolNode231',challenge:'/ZarimanExterminateFastCompleteChallenge'},...jobs(230,232,233,235)],
    EntratiLabSyndicate:[{node:'SolNode716',challenge:'/EntratiLabLootCratesChallenge'},...jobs(715,717,718,719)],
    HexSyndicate:[{node:'SolNode854',challenge:'/VaniaDestroyPropsEasy',ally:'/ArthurAllyAgent'},...jobs(850,851,852,856,858,850)]
  }}));
  let fissureRequests=0,fissureEpoch;
  await ctx.route('https://api.warframestat.us/pc/fissures',route=>{
    fissureRequests++;
    if(fissureRequests===3)return route.abort();
    const epoch=fissureEpoch??=Date.now();
    const sample=Array.from({length:6},(_,i)=>({
      id:String(i),node:'Test '+i+' (Earth)',missionType:'Capture',enemy:'Grineer',
      isHard:i%2===1,isStorm:i===2||i===3,tier:'Lith',tierNum:1,
      activation:new Date(epoch+(i===5?60000:-60000)).toISOString(),
      expiry:new Date(epoch+(i===4?-1000:1800000)).toISOString()
    }));
    sample[3]={...sample[2],id:'3',isHard:true};
    return route.fulfill({json:sample.filter(m=>m.id!=='3'||fissureRequests===1),headers:{'access-control-allow-origin':'*'}});
  });
  return {
    arbitrations:()=>arbRequests,
    bounties:()=>bountyRequests,
    fissures:()=>fissureRequests,
    advanceExpiry:()=>{bountyExpiry+=9000000}
  };
}

export function testClip(sample=0){
  const wav=Buffer.alloc(1644);
  wav.write('RIFF');wav.writeUInt32LE(1636,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(1600,40);
  wav.writeUInt16LE(sample,48);
  return {name:'test.wav',mimeType:'audio/wav',buffer:wav};
}
