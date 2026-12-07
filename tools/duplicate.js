
(function(){
  'use strict';
  // Direct port of the supplied Python model: only yellow (tier-one) crits duplicate.
  // Duplicate hits reroll their crit tier independently. The optimum is searched at 1% intervals.
  function expectedDamage(chance,multiplier){
    chance=Math.max(0,Math.min(3,chance));
    const p0=Math.max(0,1-chance);
    const p1=Math.max(0,Math.min(1,chance)-Math.max(0,chance-1));
    const p2=Math.max(0,Math.min(1,chance-1)-Math.max(0,chance-2));
    const p3=Math.max(0,Math.min(1,chance-2));
    const initial=p0+p1*multiplier+p2*(1+(multiplier-1)*2)+p3*(1+(multiplier-1)*3);
    return initial+p1*initial;
  }
  function optimalChance(multiplier){
    let bestDamage=0,bestChance=1;
    for(let percentage=100;percentage<=200;percentage++){
      const cc=percentage/100;
      const damage=expectedDamage(cc,multiplier);
      if(damage>bestDamage){bestChance=cc;bestDamage=damage;}
    }
    return {bestChance,bestDamage};
  }
  const input=document.getElementById('duplicateCritMultiplier');
  const error=document.getElementById('duplicateInputError');
  const chanceOutput=document.getElementById('duplicateOptimalCC');
  const damageOutput=document.getElementById('duplicateExpectedDamage');
  const t=key=>window.rivenLongTranslate?.(key)||key;
  function calculate(){
    const raw=input.value.trim();
    const multiplier=Number(raw);
    if(!raw||!Number.isFinite(multiplier)||multiplier<=0){
      error.textContent=t('Enter a valid critical multiplier greater than zero.');
      input.setAttribute('aria-invalid','true');
      chanceOutput.textContent=t('Invalid input');
      damageOutput.textContent=t('Invalid input');
      return;
    }
    const result=optimalChance(multiplier);
    if(!Number.isFinite(result.bestDamage)){
      error.textContent=t('The multiplier is too large to calculate.');
      input.setAttribute('aria-invalid','true');
      chanceOutput.textContent=t('Invalid input');
      damageOutput.textContent=t('Invalid input');
      return;
    }
    error.textContent='';input.removeAttribute('aria-invalid');
    chanceOutput.textContent=(result.bestChance*100).toFixed(1)+'%';
    damageOutput.textContent=result.bestDamage.toFixed(2)+'x';
  }
  document.getElementById('duplicateCalculatorForm').addEventListener('submit',event=>{event.preventDefault();calculate()});
  calculate();
})();
