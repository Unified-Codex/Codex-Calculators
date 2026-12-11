// Hotfix 45.0.2, 10 Dec 2026. Preserve DE's raw catalog and its publication date.
// https://www.warframe.com/en/patch-notes/pc/45-0-2
globalThis.codexDropHotfix=(()=>{
  const names=new Map([
    ['Caustic Trigger','Caustic Induction'],['Caustic Ravage','Caustic Ruinate'],
    ['Caustic Scope','Caustic Fortuity'],['Caustic Reach','Caustic Span'],
    ['Caustic Furor','Caustic Bloodlust'],['Caustic Edge','Caustic Severity'],
    ['Caustic Ammo Chain','Caustic Barillet']
  ]);
  function older(source){
    // Compare calendar dates, independent of the browser's timezone.
    if(!source)return true;
    const date=Date.parse(/^\d{4}-\d{2}-\d{2}/.test(source)?source.slice(0,10):source.replace(',','')+' 00:00:00 UTC');
    return !Number.isFinite(date)||date<Date.UTC(2026,11,10);
  }
  function reward(item){
    return names.get(item)||item.replace(/^Meso V20 Relic\b/,'Meso V21 Relic');
  }
  // DE ExportRelicArcane confirms the same six slots for every refinement.
  // Only the last common differs from V20. Never change the contents of owned V20s.
  const rewards=['Vitrica Prime Handle','Kompressa Prime Receiver','2X Forma Blueprint',
    'Kestrel Prime Blade','Paris Prime Upper Limb','Lex Prime Blueprint'];
  const rates={Intact:[2,11,25.33],Exceptional:[4,13,23.33],Flawless:[6,17,20],Radiant:[10,20,16.67]};
  // Restore the source identity known to be missing from older raw and packed catalogs.
  function restoreTables(data){
    if(data.source_tables)return;
    const sections=[],starts=new Set((data.sections||[]).map(([offset])=>offset));
    let previous;
    for(const [i,row] of data.rows.entries()){
      const condition=row[1];
      if(row[0]==='Bounties'&&['First Completion','Subsequent Completions'].includes(condition)){
        row[1]='PROFIT-TAKER - PHASE 3';
        row[2]=condition+' · '+row[2];
      }
      const key=JSON.stringify([row[0],row[1],row[7],condition]);
      const chips=row[0]==='Bounties'&&row[1].includes('Tau Fornax')&&/X Chips$/i.test(row[3])&&row[4]===100;
      if(key!==previous||starts.has(i)||chips)sections.push([i,row[1]]);
      previous=key;
    }
    data.sections=sections;data.source_tables=true;
  }
  function apply(data){
    restoreTables(data);
    const stale=older(data.source_date),found=new Set();
    let hasSteel=false;
    for(const row of data.rows){
      const [category,source,,item]=row;
      if(category==='Relics'&&source.startsWith('Meso V20 Relic ('))row.retired=true;
      if(!stale)continue;
      if(category==='Relics'){
        if(source.startsWith('Meso V21 Relic ('))found.add(source);
        if((source.startsWith('Axi B13 Relic (')&&item==='Carrier Prime')||
           (source.startsWith('Meso V19 Relic (')&&item==='Wyrm Prime'))row[3]+=' Blueprint';
      }else{
        row[3]=reward(item);
        if(category==='Enemy Drops'&&source==='Ancient Thumper'){
          if(item==='Vespidae Lashalus'&&row[7]==='Steel Path')hasSteel=true;
          // The old distribution no longer applies. DE has not published new weights.
          else if(row[7]==='Mod')row.pending=true;
        }
      }
    }
    if(!stale)return false;
    function add(row){
      data.rows.push(row);
      data.coverage[row[0]]++;
    }
    for(const [tier,odds] of Object.entries(rates)){
      const source='Meso V21 Relic ('+tier+')';
      if(found.has(source))continue;
      data.sections?.push([data.rows.length,source]);
      rewards.forEach((item,i)=>{
        const slot=i===0?0:i<3?1:2;
        add(['Relics',source,'',item,odds[slot],['Rare','Uncommon','Common'][slot],null,'']);
      });
    }
    if(!hasSteel){
      data.sections?.push([data.rows.length,'Ancient Thumper']);
      add(['Enemy Drops','Ancient Thumper','','Vespidae Lashalus',100,'',100,'Steel Path']);
    }
    return true;
  }
  return {older,reward,apply};
})();
