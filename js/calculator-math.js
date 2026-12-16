// Pure functions shared by the browser and regression tests.
(() => {
  function expectedDamage(chance,multiplier){
    const cc=Math.max(0,Math.min(3,chance));
    const yellow=Math.max(0,1-Math.abs(cc-1));
    return (1+cc*(multiplier-1))*(1+yellow);
  }
  function optimalChance(m){
    // Check all piecewise boundaries and interior maxima on [0,1], [1,2].
    const points=[0,1,2];
    if(m<1)points.push(Math.min(1,m/(2*(1-m))));
    if(m>1)points.push(Math.max(1,1.5-.5/(m-1)));
    let bestChance=0,bestDamage=1;
    for(const cc of points){
      const damage=expectedDamage(cc,m);
      if(damage>bestDamage){bestChance=cc;bestDamage=damage}
    }
    return {bestChance,bestDamage};
  }
  const odds={rare:{intact:.02,exceptional:.04,flawless:.06,radiant:.1},uncommon:{intact:.11,exceptional:.13,flawless:.17,radiant:.20},common:{intact:.76/3,exceptional:.70/3,flawless:.60/3,radiant:.50/3}};
  // The max-rank companion buff adds to modded crit damage before tier scaling.
  function finalMultiplier(value,bond){
    const m=Number(value);
    return Number.isFinite(m)&&m>0?m+(bond?1.2:0):NaN;
  }
  window.CodexDuplicateMath={expectedDamage,optimalChance,finalMultiplier};
  window.CodexRelicMath={
    perRelic:(rarity,refine)=>typeof rarity==='string'&&typeof refine==='string'&&
      Object.hasOwn(odds,rarity)&&Object.hasOwn(odds[rarity],refine)?odds[rarity][refine]:undefined,
    squadChance:(p,s)=>1-(1-p)**s,atLeastOne:(p,s,r)=>-Math.expm1(s*r*Math.log1p(-p)),
    expectedCopies:(p,s,r)=>r*(1-(1-p)**s),staggerExpected:(p,s)=>s*p,
    overlapChance:(p,s)=>1-(1-p)**s-s*p*(1-p)**(s-1)
  };
})();
