// Keep the update and cache version increasing. Set the public label for each release.
self.CODEX_VERSION = "10.6.9";
self.CODEX_DISPLAY_VERSION = "10.6.9";

// This deferred script also runs when the launcher itself cannot be fetched.
// The worker imports the release constants only. Never reload automatically.
if(typeof document!=='undefined'&&parent===window){
  window.codexLaunchFailed=()=>{
    const button=document.getElementById('launchRecovery')?.content.querySelector('button');
    if(!button||window.codexLaunchReady)return;
    const labels=[...button.children];
    const find=lang=>labels.find(label=>label.lang===lang);
    let saved;
    try{saved=localStorage.getItem('riven-language-preference')}catch{}
    const locale=Intl.DateTimeFormat().resolvedOptions().locale;
    const browser=window.codexBrowserLanguage?.(labels.map(el=>el.lang))||
      (/^zh-(hant|tw|hk|mo)/i.test(locale)?'zh-Hant':locale.split('-')[0]);
    button.replaceChildren(find(new URLSearchParams(location.search).get('lang'))||find(saved)||find(browser)||labels[0]);
    button.onclick=()=>location.reload();
    document.body.replaceChildren(button);
    document.body.hidden=false;
    button.focus();
  };
  document.addEventListener('DOMContentLoaded',()=>{
    if(window.codexLaunchReady===undefined)window.codexLaunchFailed();
  });
}
