// Explicit tool and shared setup URLs take priority over a first-run tour.
(()=>{
  const key='codex-tools-default-page-v1',tour='codex-dashboard-intro-v1';
  const known=id=>Object.hasOwn(window.codexTools,id);
  function isHidden(id){
    try{
      const hidden=JSON.parse(localStorage.getItem('codex-hidden-tools-v1')||'[]');
      return Array.isArray(hidden)&&hidden.includes(id);
    }catch{return false}
  }
  function preferred(){
    let saved;
    try{saved=localStorage.getItem(key)}catch{}
    const id=saved==='home'||known(saved)?saved:'dashboard';
    return isHidden(id)?'home':id;
  }
  // A guest tour belongs to the first document only. Account preferences
  // remain in the verified frame and have their own Dashboard introduction.
  let pending=window.codexMemory?.firstVisit??!!window.codexFirstVisit;
  function seen(){
    pending=false;
    try{localStorage.setItem(tour,'seen')}catch{try{sessionStorage.setItem(tour,'seen')}catch{}}
  }
  window.codexStart={preferred,tour,pending:()=>pending,seen};
  const query=new URL(location.href).searchParams;
  const link=query.get('tool')??
    (window.codexMemory?new URLSearchParams(location.hash.slice(1)).get('tool'):null);
  const view=known(link)?link:/(?:^|[#&])setup=/.test(location.hash)?'riven':
    link!==null?'home':pending?'dashboard':preferred();
  if(view!=='dashboard')pending=false;
  // A forced first visit must agree with the default shown on both screens.
  // Direct links and choices made after the walkthrough keep their own defaults.
  if(link===null&&view==='dashboard'&&!isHidden('dashboard')){
    try{if(localStorage.getItem(key)!=='dashboard')localStorage.setItem(key,'dashboard')}catch{}
  }
  document.documentElement.dataset.calculatorView=view;
  // Start only the resolved first view. In account mode this script runs
  // after verification and after the in-memory preferences are installed.
  const tool=window.codexTools[view],hints=new Map();
  function preload(path){
    if(hints.has(path))return;
    if(window.codexCachedAsset)hints.set(path,{source:window.codexCachedAsset(path)});
    else{
      const href='./'+path+'?v='+self.CODEX_VERSION;
      // Guest pages and older cached launchers use the ordinary hint path.
      const hint=window.codexPreload?.(href)??document.createElement('link');
      if(!hint.isConnected){
        hint.rel='preload';hint.as=path.endsWith('.css')?'style':'script';
        hint.href=href;document.head.append(hint);
      }
      hints.set(path,{hint});
    }
  }
  // A signed-in frame reaches this point only with its verified memory
  // store. Never guess an account language from the outer guest preferences.
  const supported=window.codexSupportedLanguages;
  const languageKey='riven-language-preference';
  // The URL selects a language for this visit only. Keep the stored choice
  // intact, including Auto, and never build an asset path from arbitrary input.
  const requested=window.codexMemory?window.codexMemory.entryLanguage:
    (known(link)||link==='home')&&query.getAll('tool').length===1&&query.getAll('lang').length===1&&query.get('lang');
  const entryLanguage=supported.includes(requested)?requested:null;
  function languageChoice(){
    if(entryLanguage)return entryLanguage;
    let value;
    try{value=localStorage.getItem(languageKey)}catch{}
    return supported.includes(value)?value:'auto';
  }
  const resolveLanguage=value=>supported.includes(value)?value:window.codexBrowserLanguage(supported);
  Object.assign(window.codexStart,{preload,hints,languageKey,languageChoice,resolveLanguage,entryLanguage});
  const lang=resolveLanguage(languageChoice());
  if(lang!=='en')preload('i18n/generated-'+lang+'.js');
  if(tool)for(const path of [...tool.scripts,...(tool.styles||[])])preload(path);
})();
