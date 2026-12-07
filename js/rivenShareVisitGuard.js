
/* This is a local UI preference, not an analytics visitor identifier.
   Record the first eligible visit BEFORE opening the modal so reloads and
   interrupted sessions cannot cause an automatic repeat. */
(function(){
  'use strict';
  const key='riven-calculator-share-prompt-seen-v1';
  window.rivenShowSharePromptOnce=false;
  try {
    const storage=window.localStorage;
    const state=storage.getItem(key);
    if(state==='allow-repeat' || state==='pending') {
      // A pending first-time visitor may enter Melee Duplicate before Rivens.
      window.rivenShowSharePromptOnce=true;
    } else if(state===null) {
      // Existing users of older releases never see an unexpected share dialog.
      const returning=['rc-pal','riven-language-preference',
        'riven-calculator-saved-setups-v1','riven-calculator-public-views-v1']
        .some(k=>storage.getItem(k)!==null);
      // Keep eligibility if they explore Melee Duplicate first; mark as seen
      // BEFORE actually displaying the request inside the Riven calculator.
      storage.setItem(key,returning?'seen':'pending');
      window.rivenShowSharePromptOnce=!returning&&storage.getItem(key)==='pending';
    }
  } catch(e) {
    // No persistent storage => do not display a modal we cannot suppress later.
  }
})();
