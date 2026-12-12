
(function(){
  if(window.codexMemory)return;
  'use strict';
  const overlay=document.getElementById('shareWelcomeOverlay');
  if(!overlay || !window.rivenShowSharePromptOnce)return;
  const check=document.getElementById('shareNeverAgain');
  const close=document.getElementById('shareWelcomeClose');
  const copy=document.getElementById('shareCopyLink');
  const status=document.getElementById('shareWelcomeStatus');
  const key='riven-calculator-share-prompt-seen-v1';
  function dismiss(){
    // It has already been marked as seen at page startup; only explicitly
    // unchecking restores future visibility. Default: permanently dismissed.
    try{localStorage.setItem(key,check.checked?'seen':'allow-repeat')}catch(e){}
    overlay.hidden=true;
    window.rivenShowSharePromptOnce=false;
    document.getElementById('feedbackOpen')?.focus({preventScroll:true});
  }
  const feedbackLink=document.getElementById('shareFeedbackLink');
  feedbackLink?.addEventListener('click',event=>{
    event.preventDefault();
    dismiss();
    document.getElementById('feedbackOpen')?.click();
  });
  close.addEventListener('click',dismiss);
  overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss()});
  document.addEventListener('keydown',e=>{
    if(overlay.hidden)return;
    if(e.key==='Escape'){e.preventDefault();dismiss();return;}
    if(e.key!=='Tab')return;
    const nodes=[...overlay.querySelectorAll('input:not([disabled]),button:not([disabled]),a[href]')];
    const index=nodes.indexOf(document.activeElement);
    if(e.shiftKey && index<=0){e.preventDefault();nodes[nodes.length-1].focus()}
    else if(!e.shiftKey && index===nodes.length-1){e.preventDefault();nodes[0].focus()}
  });
  copy.addEventListener('click',async()=>{
    const url='https://unified-codex.github.io/Codex-Calculators/';
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
      else{
        const field=document.createElement('textarea');field.value=url;field.style.position='fixed';field.style.opacity='0';
        document.body.appendChild(field);field.select();
        const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Copy failed');
      }
      status.textContent=rivenUi('Link copied!');
    }catch(e){status.textContent=rivenUi('Unable to copy. Please copy the address from your browser.');}
  });
  // Existing first-visit preference is preserved; this dialog opens on the homepage.
  // Translation initialization has completed; opening after startup keeps
  // the dialog stable on the user's very first visit.
  function openOnHomepage(){
    if(document.documentElement.getAttribute('data-calculator-view')!=='home'||!window.rivenShowSharePromptOnce||!overlay.hidden)return;
    // Record before opening, so refreshing or quitting cannot repeat it.
    try{localStorage.setItem(key,'seen')}catch(e){return;}
    overlay.hidden=false;close.focus({preventScroll:true});
  }
  document.addEventListener('calculator-view-change',openOnHomepage);
  openOnHomepage();
  window.addEventListener('pageshow',event=>{if(event.persisted && !overlay.hidden)dismiss()});
})();
