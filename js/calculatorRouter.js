
(function(){
  'use strict';
  const KEY='codex-tools-default-page-v1';
  const supported=Object.keys(window.codexTools);
  const defaults=[...document.querySelectorAll('[data-default-tool]')].map(input=>[input,input.dataset.defaultTool]);
  defaults.push([document.getElementById('dashDefault'),'dashboard']);
  const rivenLang=document.getElementById('rivenLanguage');
  const saved=window.codexStart.preferred;
  function store(value){window.codexPreferences.write(KEY,value||'home')}
  function syncDefault(){const current=saved();for(const [input,id] of defaults)input.checked=id===current;}
  function show(view,focus=true){
    if(view!=='home'&&!supported.includes(view))return;
    document.documentElement.setAttribute('data-calculator-view',view);
    if(!document.querySelector('title[data-fixed]')){
      document.title=view==='home'?'Unified Tools':window.codexTools[view].pageTitle;
    }
    if(view!=='home')window.loadCodexTool(view);
    if(focus){
      const main=document.getElementById(view==='home'?'calculatorHome':view+'App');
      const target=main.querySelector('h1,h2')||main;
      target.tabIndex=-1;target.focus({preventScroll:true});
    }
    window.scrollTo(0,0);
    document.dispatchEvent(new CustomEvent('calculator-view-change',{detail:{view}}));
  }
  // Each tool visit is a real browser history entry. Preserve unrelated URL
  // parameters and shared-Riven hash data instead of rewriting the whole URL.
  // Native links must also work from the context menu or a long press.
  const explicitGuest=new URLSearchParams(location.search).has('guest');
  const initialLanguage=window.codexStart.entryLanguage;
  window.codexToolURL=id=>(window.codexMemory?'?account=1&':explicitGuest?'?guest=1&':'?')+'tool='+encodeURIComponent(id)+
    (!window.codexMemory&&!explicitGuest?'&lang='+window.codexResolvedLanguage():'');
  function routeParams(){
    return window.codexMemory?new URLSearchParams(location.hash.slice(1)):new URL(window.location.href).searchParams;
  }
  function routeURL(view){
    if(window.codexMemory)return '#tool='+encodeURIComponent(view);
    const url=new URL(window.location.href);
    // Keep translated entry URLs canonical after visiting the hub. Put
    // lang after tool, and leave ordinary saved-language visits unchanged.
    const entry=window.codexStart.entryLanguage;
    if(entry)url.searchParams.delete('lang');
    if(view==='home'){
      if(entry)url.searchParams.set('tool','home');
      else url.searchParams.delete('tool');
      // Consume only the shared setup when leaving a direct link.
      if(hasSetup())url.hash=url.hash.slice(1).split('&').filter(part=>!part.startsWith('setup=')).join('&');
    }
    else url.searchParams.set('tool',view);
    if(entry)url.searchParams.set('lang',entry);
    return url.pathname+url.search+url.hash;
  }
  function navigate(view){
    if(view!=='home'&&!supported.includes(view))return;
    if(document.documentElement.getAttribute('data-calculator-view')===view)return;
    if(view==='home'&&history.state?.fromHub){history.back();return;}
    const from=document.documentElement.dataset.calculatorView;
    if(from==='dashboard'&&view!=='home')history.replaceState({...history.state,codexTool:from},'',routeURL(from));
    const method=view==='home'?'replaceState':'pushState';
    history[method]({codexTool:view,fromHub:from==='home'},'',routeURL(view));
    show(view);
  }
  document.getElementById('dashboardApp')?.addEventListener('click',event=>{
    const link=event.target.closest('[data-dashboard-tool]');
    if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
    event.preventDefault();navigate(link.dataset.dashboardTool);
  });
  // Native links preserve middle-click, Ctrl/Cmd-click, context menus and long presses.
  const cards=document.querySelectorAll('[data-open-calculator]');
  function localizeLinks(){
    for(const link of cards)link.href=window.codexToolURL(link.dataset.openCalculator);
  }
  localizeLinks();
  document.addEventListener('codex-language-changed',localizeLinks);
  cards.forEach(link=>{
    link.addEventListener('click',event=>{
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
      event.preventDefault();navigate(link.dataset.openCalculator);
    });
    link.addEventListener('keydown',event=>{
      if(event.key===' '&&!event.repeat){event.preventDefault();link.click()}
    });
  });
  document.querySelectorAll('[data-calc-back]').forEach(button=>button.addEventListener('click',()=>{syncDefault();navigate('home');}));
  window.addEventListener('popstate',event=>{
    const params=routeParams(),route=params.get('tool');
    // Forward and Back may revisit URLs created before a manual or synced
    // language change. Retire just this visit's superseded language hint.
    if(!window.codexMemory&&initialLanguage&&!window.codexStart.entryLanguage&&params.get('lang')===initialLanguage){
      params.delete('lang');
      const url=new URL(location.href);
      url.search=params;
      history.replaceState(event.state,'',url);
    }
    const view=supported.includes(route)?route:hasSetup()?'riven':'home';
    syncDefault();
    show(view);
  });
  defaults.forEach(([input,id])=>input.addEventListener('change',()=>{
    // A single optional default across all tools; unchecking restores the hub.
    store(input.checked?id:null);
    syncDefault();
  }));
  window.addEventListener('pageshow',syncDefault);
  window.codexPreferences.watch(KEY,syncDefault);
  document.addEventListener('codex-hidden-change',syncDefault);
  syncDefault();
  // A routed URL takes precedence over the saved homepage/default preference.
  // replaceState ensures Back from the first tool visit returns to this entry.
  function hasSetup(){return /(?:^|[#&])setup=/.test(location.hash)}
  window.addEventListener('hashchange',()=>{
    if(!hasSetup())return;
    if(typeof restoreSharedSetupFromURL==='function')restoreSharedSetupFromURL();
    if(!routeParams().has('tool'))show('riven');
  });
  const initialRoute=routeParams().get('tool');
  const initialView=supported.includes(initialRoute)?initialRoute:hasSetup()?'riven':(document.documentElement.getAttribute('data-calculator-view')||'home');
  history.replaceState({codexTool:initialView,fromHub:!!history.state?.fromHub&&initialView!=='home'},'',initialRoute!==null&&initialRoute!=='home'&&!supported.includes(initialRoute)?routeURL(initialView):location.href);
  show(initialView,false);
})();
