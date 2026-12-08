
(function(){
  'use strict';
  const KEY='codex-tools-default-page-v1';
  const supported=Object.keys(window.codexTools);
  const defaults=[...document.querySelectorAll('[data-default-tool]')];
  const rivenLang=document.getElementById('rivenLanguage');
  function saved(){try{const value=localStorage.getItem(KEY);return supported.includes(value)?value:null;}catch(e){return null;}}
  function store(value){try{if(value)localStorage.setItem(KEY,value);else localStorage.removeItem(KEY);}catch(e){}}
  function syncDefault(){const current=saved();for(const input of defaults)input.checked=input.dataset.defaultTool===current;}
  function show(view,focus=true){
    if(view!=='home'&&!supported.includes(view))return;
    document.documentElement.setAttribute('data-calculator-view',view);
    document.title=view==='home'?'Codex Calcs | Warframe Tools & Circuit Calendar':window.codexTools[view].pageTitle;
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
  function routeURL(view){
    const url=new URL(window.location.href);
    if(view==='home')url.searchParams.delete('tool');
    else url.searchParams.set('tool',view);
    return url.pathname+url.search+url.hash;
  }
  function navigate(view){
    if(view!=='home'&&!supported.includes(view))return;
    if(document.documentElement.getAttribute('data-calculator-view')===view)return;
    if(view==='home'&&history.state?.fromHub){history.back();return;}
    const method=view==='home'?'replaceState':'pushState';
    history[method]({codexTool:view,fromHub:view!=='home'},'',routeURL(view));
    show(view);
  }
  document.querySelectorAll('[data-open-calculator]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.openCalculator)));
  document.querySelectorAll('[data-calc-back]').forEach(button=>button.addEventListener('click',()=>{syncDefault();navigate('home');}));
  window.addEventListener('popstate',event=>{
    const route=new URL(window.location.href).searchParams.get('tool');
    const view=supported.includes(route)?route:'home';
    syncDefault();
    show(view);
  });
  defaults.forEach(input=>input.addEventListener('change',()=>{
    // A single optional default across all tools; unchecking restores the hub.
    store(input.checked?input.dataset.defaultTool:null);
    syncDefault();
  }));
  syncDefault();
  // A routed URL takes precedence over the saved homepage/default preference.
  // replaceState ensures Back from the first tool visit returns to this entry.
  const initialRoute=new URL(window.location.href).searchParams.get('tool');
  const initialView=supported.includes(initialRoute)?initialRoute:(document.documentElement.getAttribute('data-calculator-view')||'home');
  history.replaceState({codexTool:initialView,fromHub:!!history.state?.fromHub&&initialView!=='home'},'',initialRoute!==null&&!supported.includes(initialRoute)?routeURL('home'):location.href);
  show(initialView,false);
})();
