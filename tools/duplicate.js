
(function(){
  'use strict';
  const {optimalChance}=window.CodexDuplicateMath;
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
  input.addEventListener('input',calculate);
document.addEventListener('codex-language-changed',calculate);
  const form=document.getElementById('duplicateCalculatorForm');
  window.codexFormAction(form,form.querySelector('.dupe-submit'),input,calculate);
  calculate();
})();
