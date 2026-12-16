
(function(){
  'use strict';
  const {optimalChance,finalMultiplier}=window.CodexDuplicateMath;
  const bond=document.getElementById('dupeTenaciousBond'),hint=document.getElementById('dupeBondHint');
  const effective=document.getElementById('dupeEffective');
  const input=document.getElementById('duplicateCritMultiplier');
  const error=document.getElementById('duplicateInputError');
  const chanceOutput=document.getElementById('duplicateOptimalCC');
  const damageOutput=document.getElementById('duplicateExpectedDamage');
  const t=key=>window.rivenLongTranslate?.(key)||key;
  function calculate(){
    const multiplier=finalMultiplier(input.value,bond.checked);
    const messages=window.duplicateWords.bondHint;
    hint.textContent=messages[window.codexResolvedLanguage?.()]||messages.en;
    hint.hidden=!bond.checked;
    effective.textContent='';
    if(!Number.isFinite(multiplier)){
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
    if(bond.checked)effective.textContent=Number(input.value)+'× → '+Number(multiplier.toPrecision(12))+'×';
    chanceOutput.textContent=(result.bestChance*100).toFixed(1)+'%';
    damageOutput.textContent=result.bestDamage.toFixed(2)+'x';
  }
  input.addEventListener('input',calculate);
  bond.addEventListener('change',calculate);
  document.addEventListener('codex-language-changed',calculate);
  const form=document.getElementById('duplicateCalculatorForm');
  window.codexFormAction(form,form.querySelector('.dupe-submit'),input,calculate);
  calculate();
})();
