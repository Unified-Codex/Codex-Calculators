const stamp=Date.now();
for(const url of ['https://api.warframestat.us/pc','https://api.warframestat.us/ps4','https://api.warframestat.us/xb1','https://raw.githubusercontent.com/calamity-inc/warframe-worldstate-history/senpai/worldState.json','https://oracle.browse.wf/worldState.min.json','https://api.tenno.tools/worldstate/pc/fissures,daynight']){
 try{
 const result=await fetch(url,{headers:{'User-Agent':'UnifiedTools/10.1 (+https://unified-tools.com/)'},redirect:'manual',signal:AbortSignal.timeout(8000)});
 console.log('SOURCE',url,result.status,result.headers.get('last-modified'),result.headers.get('date'));
 if(!result.ok)continue;
 const d=await result.json();
 const print=(name,x,len=780)=>console.log('SAMPLE',name,JSON.stringify(x)?.slice(0,len));
 print('stamp',[stamp,d.timestamp||d.time||d.Time]);
 print('sample',d.syndicateMissions?.filter(b=>/CetusSyndicate/.test(b.id)).map(b=>[b.activation,b.expiry,b.jobs[0]?.id]));
 print('fissures',d.fissures?.data?.slice(0,1)||d.fissures?.slice(0,1));
 print('storm',[d.VoidStorms?.length,d.VoidStorms?.[0],d.ActiveMissions?.length,d.ActiveMissions?.[0]]);
 print('day',d.daynight?.data?.[0])
 }catch(e){console.log('Source unavailable',e.name)}
}