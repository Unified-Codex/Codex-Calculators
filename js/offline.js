/* Offline mobile app support (the calculator itself remains fully client-side). */
(function initOfflineApp(){
  if(window.codexMemory)return;
  const button=$('installOfflineBtn');
  const installContainer=$('mobileOfflineInstall');
  const guide=$('offlineInstallOverlay');
  const guideClose=$('offlineInstallClose');
  const guideSteps=$('offlineInstallSteps');
  window.codexOffline();
  let deferredInstallPrompt=null;
  let installedInThisSession=false;
  const modeQuery=window.matchMedia('(display-mode: standalone)');
  const isRunningInstalled=()=>modeQuery.matches||
    window.matchMedia('(display-mode: fullscreen)').matches||
    window.navigator.standalone===true;
  function refreshInstallButton(){
    const onMobile=window.matchMedia('(max-width:620px)').matches;
    installContainer.hidden=!onMobile||isRunningInstalled()||installedInThisSession;
  }
  refreshInstallButton();
  if(modeQuery.addEventListener)modeQuery.addEventListener('change',refreshInstallButton);
  window.addEventListener('resize',refreshInstallButton);
  window.addEventListener('beforeinstallprompt',event=>{
    if(isRunningInstalled())return;
    event.preventDefault();
    deferredInstallPrompt=event;
    refreshInstallButton();
  });
  window.addEventListener('appinstalled',()=>{
    installedInThisSession=true;
    deferredInstallPrompt=null;
    guide.hidden=true;
    refreshInstallButton();
  });
  function renderGuideSteps(){
    const ua=navigator.userAgent||'';
    const isiOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const isAndroid=/Android/.test(ua);
    const steps=isiOS
      ? ['Open Unified Tools in a browser that supports Add to Home Screen (Safari is a reliable choice).',
         'Tap Share, then choose Add to Home Screen.',
         'Enable Open as Web App if the option appears, then tap Add.',
         'Launch Unified Tools from your Home Screen.']
      : isAndroid
      ? ['Open Unified Tools in Chrome or another browser that supports installing web apps.',
         'Open the browser menu (⋮) and select Install app or Add to Home screen.',
         'Confirm installation, then launch the calculator from your Home Screen.']
      : ['Open this page in a browser that supports installing websites as apps.',
         'Use the browser menu to choose Install app or Add to Home Screen.'];
    guideSteps.replaceChildren(...steps.map(step=>{const li=document.createElement('li');li.textContent=window.rivenLongTranslate?.(step)||step;return li;}));
  }
  document.addEventListener('codex-language-changed',()=>{if(!guide.hidden)renderGuideSteps()});
  function openGuide(){
    renderGuideSteps();
    guide.hidden=false;
    guideClose.focus();
  }
  function closeGuide(){guide.hidden=true;button.focus();}
  guideClose.addEventListener('click',closeGuide);
  guide.addEventListener('click',e=>{if(e.target===guide)closeGuide();});
  guide.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeGuide();}
    if(e.key==='Tab'){
      // Only one interactive control in the guide: keep focus within the dialog.
      e.preventDefault();guideClose.focus();
    }
  });
  button.addEventListener('click',async()=>{
    if(isRunningInstalled()){refreshInstallButton();return;}
    const prompt=deferredInstallPrompt;
    if(!prompt){openGuide();return;}
    deferredInstallPrompt=null;
    try{
      await prompt.prompt();
      const result=await prompt.userChoice;
      if(result&&result.outcome==='accepted'){
        installedInThisSession=true;
        refreshInstallButton();
      }
    }catch(e){openGuide();}
  });

})();
