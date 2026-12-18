
(function(){
  'use strict';
  const overlay=document.getElementById('shareWelcomeOverlay');
  if(!overlay||!window.codexFirstVisit)return;
  const close=document.getElementById('shareWelcomeClose');
  const copy=document.getElementById('shareCopyLink');
  const status=document.getElementById('shareWelcomeStatus');
  let shown=false;
  function dismiss(){
    if(overlay.hidden)return;
    // Keep the overlay up through navigation so the account tip waits its turn.
    if(document.documentElement.dataset.calculatorView==='dashboard')
      document.querySelector('#dashboardApp [data-calc-back]').click();
    overlay.hidden=true;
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
    const url=new URL('./',location.href).href;
    try{
      await window.codexCopyText(url);
      status.textContent=rivenUi('Link copied!');
    }catch(e){status.textContent=rivenUi('Unable to copy. Please copy the address from your browser.');}
  });
  function show(){
    if(shown||!window.codexFirstVisit)return;
    shown=true;
    overlay.hidden=false;close.focus({preventScroll:true});
  }
  function openOnHomepage(){
    if(document.documentElement.dataset.calculatorView==='home')show();
  }
  // Both routes through the first Dashboard (Got it and Back to Tools)
  // lead to the same sequence. Direct tool links wait for the hub.
  document.getElementById('dashIntro').addEventListener('close',()=>{
    if(document.documentElement.dataset.calculatorView==='dashboard'&&!new URL(location.href).searchParams.has('tool'))show();
  },{once:true});
  document.addEventListener('calculator-view-change',openOnHomepage);
  openOnHomepage();
  window.addEventListener('pagehide',()=>{overlay.hidden=true},{once:true});
})();
