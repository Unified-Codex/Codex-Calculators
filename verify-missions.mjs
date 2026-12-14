const stamp=Date.now();
for(const url of ['https://content.warframe.com/dynamic/worldState.php','https://api.tenno.tools/worldstate/pc/fissures,daynight,bounties']){
 try{
 const result=await fetch(url,{headers:{'User-Agent':'Unified-Tools (+https://unified-tools.com/)'},redirect:'manual',signal:AbortSignal.timeout(10000)});
 console.log('SOURCE',url,result.status,result.headers.get('access-control-allow-origin'),result.headers.get('content-length'));
 if(!result.ok)continue;
 const data=await result.json();
 const print=(name,x,len=1100)=>console.log('SAMPLE',name,JSON.stringify(x)?.slice(0,len));
 print('stamp',[stamp,data.timestamp||data.time||data.Time]);
 if(data.daynight)print("day",data.daynight,1050);if(data.bounties)for(const b of data.bounties.data) print('tennoJobNames', [b.syndicate,b.jobs.map(j=>[j.minLevel,j.maxLevel,j.title,j.rotation])]);if(data.SyndicateMissions){print('firstSynd',Object.keys(data.SyndicateMissions[0]));print('synds',data.SyndicateMissions.map(b=>b.Tag))
 print('keys',Object.keys(data).filter(k=>/issure|torm|ight|ndicate|ycle|et[u]|ime|issions/.test(k)));
 for(const b of data.SyndicateMissions)if(/Solaris|Cetus|Entrati|Fornax/.test(b.Tag)){
 print('board',[b.Tag,b.Activation,b.Expiry,b.Jobs?.map(j=>[j.JobType?.split('/').pop(),j.MinEnemyLevel,j.MaxEnemyLevel,j.Rewards?.split('/').pop()])],1850);
 if(b.Jobs?.length)print('job',[b.Jobs[0],b.Jobs.at(-1)],1250);
 }
 print('rift',data.ActiveMissions?.[0]);print('storm',data.VoidStorms?.[0])
 }
 if(data.bounties)for(const b of data.bounties.data){
 print('tennoboard',[b.syndicate,b.start,b.end,b.jobs?.length]);
 const j=b.jobs?.[0];if(j)print('tennojob',Object.fromEntries(Object.entries(j).filter(([k])=>k!=='rewards')));}
 if(data.fissures?.data)print('tennofissure',[data.fissures.data.length,data.fissures.data[0]]);
 if(data.syndicateMissions){print('totals',[data.fissures?.length,data.fissures?.filter(f=>Date.parse(f.expiry)>stamp).length,data.syndicateMissions.length,data.cetusCycle]);for(const b of data.syndicateMissions)if(/Solaris|Cetus|Entrati|Fornax/.test(b.id)){
 print('pcboard',[b.id,b.activation,b.expiry,b.jobs?.map(j=>[j.id,j.uniqueName?.split('/').pop()])],1400);if(b.jobs?.[0]) print('pcjob',Object.fromEntries(Object.entries(b.jobs[0]).filter(([k])=>k!=='rewardPool')))}}
 }catch(e){console.log('Source unavailable',e.name)}
}