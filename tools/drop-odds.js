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
    const enemy=row[0]==='Enemy Drops',boosted=enemy&&row[7]==='Mod'&&!conditionalOnly;
    return {conditionalOnly,boosted,unit:enemy&&!conditionalOnly?'kills':'drops',
      rates:(boosted?[1,2,4]:[1]).map(factor=>rate(row,factor))};
  }
  window.codexDropOdds=Object.freeze({percent,displayPercent,chanceFor,details});
})();
