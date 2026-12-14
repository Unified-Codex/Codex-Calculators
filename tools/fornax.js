// The public Tau feed currently exposes the cycle clock, not the assignments.
// Keep eligible missions and rewards out of live rows, saved matches and alerts.
window.fornaxGuide=(()=>{
  const {hubs,levels,arcanes,source,rewards}=window.codexFornax;
  const types=[...new Set(hubs.flatMap(h=>h.types))];
  const keys=window.codexMissionTerms.en.split('|');
  const fold=window.bountyBoards.fold;
  function localize(lang){
    const [notice,possible,bonus,mayhem,racket]=window.fornaxTerms[lang].split('|');
    const labels=window.codexMissionTerms[lang].split('|');
    const typeName=type=>({Mayhem:mayhem,Racket:racket})[type]||labels[keys.indexOf(type)]||type;
    const mission=id=>typeName(id.slice(4));
    function draw({section,filter,disclosure,create,w,d}){
      if(filter.board&&filter.board!=='t'||filter.task)return;
      const words=fold(filter.search||'').split(/\s+/);
      const panels=[];
      for(const hub of hubs){
        if(filter.mission&&!hub.types.some(type=>'tau:'+type===filter.mission))continue;
        const names=hub.types.map(typeName);
        const panel=disclosure('tau-'+hub.area,hub.name+' · Brysko '+hub.part,'bt-subgroup');
        panel.dataset.hub=hub.area;
        panel.append(create('small',possible+' · '+names.join(' · ')));
        for(const [i,level] of levels.entries()){
          if(filter.tier&&filter.tier!==String(i+1))continue;
          const key=source(hub,i);
          // DE also lists separate, identically titled 100% Chips tables.
          // Don't merge those into a normal bounty pool.
          const published=Object.values(window.bountyRewards[key]||{}).flat()
            .filter(([name,p])=>!(p===100&&/Chips$/i.test(name)));
          const items=published.length?published:rewards(hub,i);
          const text=fold(['Tau Fornax',hub.name,hub.area,hub.part,...hub.types,...names,
            ...arcanes,level,...items.map(([name])=>name)].join(' '));
          if(!words.every(word=>text.includes(word)))continue;
          const tier=disclosure('tau-'+hub.area+i,w[5]+' '+(i+1)+' · '+level,'bt-location');
          const fill=()=>{
            if(!tier.open||tier.children.length>1)return;
            for(const [name,chance] of items){
              const row=create('p');
              row.append(create('span',window.rivenLongTranslate?.(name)||name),create('bdi',chance.toLocaleString(lang,{maximumSignificantDigits:21})+'%'));
              tier.append(row);
            }
          };
          tier.addEventListener('toggle',fill);fill();
          panel.append(tier);
        }
        if(panel.children.length>2)panels.push(panel);
      }
      if(!panels.length)return;
      const note=create('p',notice);note.className='bt-info';
      const extra=disclosure('steel',w[10]+' · 1 '+d[4]+' + '+bonus,'bt-tau-bonus');
      extra.append(create('small',arcanes.join(' · ')));
      section.append(note,create('small','Fornax Alliance · '+d[1]),extra,...panels);
    }
    return {mission,draw};
  }
  return {types,localize};
})();
