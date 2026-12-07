
(function(){
  'use strict';
  const KEY='codex-tools-default-page-v1';
  const supported=['riven','duplicate','weekly','relic','circuit','coin','nightwave','gunco','loadout','teshin','drops'];
  const defaults=[...document.querySelectorAll('[data-default-tool]')];
  const rivenLang=document.getElementById('rivenLanguage');
  function saved(){try{const value=localStorage.getItem(KEY);return supported.includes(value)?value:null;}catch(e){return null;}}
  function store(value){try{if(value)localStorage.setItem(KEY,value);else localStorage.removeItem(KEY);}catch(e){}}
  function syncDefault(){const current=saved();for(const input of defaults)input.checked=input.dataset.defaultTool===current;}
  function show(view){
    if(view!=='home'&&!supported.includes(view))return;
    document.documentElement.setAttribute('data-calculator-view',view);
    document.title=view==='home'?'Codex Calcs | Warframe Tools & Circuit Calendar':view==='riven'?'Riven Stat Range Calculator':view==='duplicate'?'Melee Duplicate Calculator':view==='relic'?'Relic Probability | Codex Calcs':view==='circuit'?'Circuit Rotation Calendar | Codex Calcs':view==='coin'?'Coin Toss | Codex Calcs':view==='nightwave'?'Nightwave Rank ETA | Codex Calcs':view==='gunco'?'Galvanized Gunco Chart | Codex Calcs':view==='loadout'?'Loadout Randomizer | Codex Calcs':view==='teshin'?'Steel Path Honors | Codex Calcs':view==='drops'?'Drop Database | Codex Calcs':'Weekly Tracker | Codex Calcs';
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
    history.pushState({codexTool:view},'',routeURL(view));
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
    // A single optional default across all four tools; unchecking restores the hub.
    store(input.checked?input.dataset.defaultTool:null);
    syncDefault();
  }));
  syncDefault();
  // A routed URL takes precedence over the saved homepage/default preference.
  // replaceState ensures Back from the first tool visit returns to this entry.
  const initialRoute=new URL(window.location.href).searchParams.get('tool');
  const initialView=supported.includes(initialRoute)?initialRoute:(document.documentElement.getAttribute('data-calculator-view')||'home');
  history.replaceState({codexTool:initialView},'',window.location.href);
  show(initialView);
})();
