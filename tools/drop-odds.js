// Drop table inputs are already percentages. Preserve the published decimal
// digits through multiplication. Only the human-readable reciprocal may round.
(()=>{
  'use strict';
  function decimal(value){
    if(!Number.isFinite(value)||value<0||value>100)throw RangeError('Invalid drop percentage');
    const [mantissa,exp='0']=String(value).split('e');
    const [whole,fraction='']=mantissa.split('.');
    const scale=fraction.length-Number(exp);
    return {n:BigInt(whole+fraction)*10n**BigInt(Math.max(0,-scale)),scale:Math.max(0,scale)};
  }
  function print(n,scale,min=2){
    const digits=n.toString().padStart(scale+1,'0');
    if(!scale)return digits+(min?'.'+'0'.repeat(min):'');
    const tail=digits.slice(-scale).replace(/0+$/,'').padEnd(min,'0');
    return digits.slice(0,-scale)+(tail?'.'+tail:'');
  }
  const percent=value=>{
    const {n,scale}=decimal(value);
    return print(n,scale)+'%';
  };
  function product(row,factor=1){
    const item=decimal(row[4]);
    if(!Number.isFinite(row[6]))return item;
    const table=decimal(row[6]),scaled=table.n*BigInt(factor);
    const ceiling=100n*10n**BigInt(table.scale);
    // Boost the chance of entering the table, never the item's weight in it.
    return {n:item.n*(scaled>ceiling?ceiling:scaled),scale:table.scale+item.scale+2};
  }
  const conditional=row=>row[0]==='Enemy Drops'&&!Number.isFinite(row[6]);
  // DE groups destructibles and reward containers with enemies. The table
  // math is identical, but opening a container isn't a kill or a mod boost.
  const rewardSource=/\b(?:Storage Container|Storage Crate|Cache|Coffer|Molted Cask|Equisitus Hoard|Grokdrul Drum|Iradite Formation|Thermal Sludge Cann?ister|Proto-Infested Clump|Experimental Arc-Relay Reserve|Specter Particles|Omnipak|Void Surplus)(?: \(Level [^)]+\))?$/i;
  const perKill=row=>row[0]==='Enemy Drops'&&!conditional(row)&&!rewardSource.test(row[1]);
  // No mission field is supplied for enemies. Restrict exceptions to
  // recognizable Proxima units and craft. Keep the eligibility note for
  // shared names, which can occur in several different mission types.
  const railjackSource=/^(?:Elite )?(?:Taro|Axio|Vorac|Orm|Kosma|Gyre|Exo) |\b(?:Crewship|Ramsled|Cannon Battery|Corpus Cargo Ship|Corpus Mining Turret)$|^(?:Elite )?(?:Bladeswarm|Bloodfrenzy) .*(?:Basilisk|Outrider|Weaver|Gox|Harpi|Cutter|Dreg|Raptor)$/i;
  function displayPercent(row){
    if(row.pending)return null;
    const {n,scale}=product(row);
    return print(n,scale)+'%';
  }
  function chanceFor(row){
    if(row.pending||conditional(row))return null;
    if(!Number.isFinite(row[6]))return row[4];
    const {n,scale}=product(row);
    return Number(print(n,scale));
  }
  function rate(row,factor){
    const {n,scale}=product(row,factor);
    const percent=print(n,scale)+'%';
    if(!n)return {factor,percent,oneIn:null,approximate:false};
    const total=100n*10n**BigInt(scale);
    // Avoid implying "1 in 1" for a rare miss. Give common drops more detail.
    let places=total<100n*n?2:0;
    let units=10n**BigInt(places);
    while(n<total&&(total-n)*units*2n<n){units*=10n;places++}
    const rounded=(total*units+n/2n)/n;
    return {factor,percent,oneIn:print(rounded,places,0),approximate:rounded*n!==total*units};
  }
  function details(row){
    if(row.pending)return null;
    const conditionalOnly=conditional(row);
    const kills=perKill(row),boosted=kills&&row[7]==='Mod';
    const railjack=boosted&&railjackSource.test(row[1]);
    const factors=!boosted?[1]:railjack?[1,2]:[1,2,4];
    return {conditionalOnly,boosted,railjack,unit:conditionalOnly?'drops':kills?'kills':'rolls',
      rates:factors.map(factor=>rate(row,factor))};
  }
  window.codexDropOdds=Object.freeze({percent,displayPercent,chanceFor,details,perKill});
})();
