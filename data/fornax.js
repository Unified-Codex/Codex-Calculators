// DE Update 45, 9 Dec 2026. The three reward pools use internal area names.
// https://www.warframe.com/en/patch-notes/pc/45-0-0
// https://warframe-web-assets.nyc3.cdn.digitaloceanspaces.com/uploads/cms/hnfvc0o3jnfvc873njb03enrf56.html
window.codexFornax=(()=>{
  const hubs=[
    {area:'Casino',name:'Lastbloom Lounge',part:'Neuroptics',resource:'Lastbloom Signet',types:['Void Cascade','Mayhem','Survival','Assassination']},
    {area:'Docks',name:'Manifold 90-BF',part:'Systems',resource:'Universal Amniotika',types:['Spy','Racket','Mayhem','Survival']},
    {area:'Junkyard',name:'Elder Rustgarden',part:'Chassis',resource:'Hydraulystic Fluid',types:['Spy','Racket','Assassination','Void Cascade']}
  ];
  const levels=['55–60','65–70','75–80','85–90'];
  const arcanes=['Arcane Transposition','Melee Scourge','Secondary Dauntless','Shotgun Chipflip'];
  const source=(hub,i)=>'Level '+levels[i].replace('–',' - ')+' Tau Fornax '+hub.area+' Bounty';
  // Fallback for devices with the pre-Tau catalog. Prefer refreshed tables.
  function rewards(hub,i){
    const names=[
      [1500,1800,2400,3000][i]+' Endo',
      [10,15,20,30][i]+'X '+hub.resource,
      '4X Fornax Alliance '+['Jack','Queen','King','Ace'][i]+' Card',
      [50000,60000,70000,80000][i]+'X Chips',
      ['Ayatan Ayr Sculpture','Ayatan Piv Sculpture','Ayatan Orta Sculpture','Aya'][i],
      'Brysko '+hub.part+' Blueprint'
    ];
    if(i<2)names.push((i+1)*5+'X Chimeric Distillate');
    names.push([65000,75000,85000,100000][i]+'X Chips');
    const odds=i<2?[21.05,21.05,15.79,13.16,5.26,13.16,5.26,5.26]:[22.22,22.22,16.67,13.89,5.56,13.89,5.56];
    return names.map((name,j)=>[name,odds[j]]);
  }
  return {hubs,levels,arcanes,source,rewards};
})();
