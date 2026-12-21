
(function(){
'use strict';
// Locale maps are compiled once at build time and all remain available offline.
const maps=window.codexLocaleMaps=Object.create(null);
const supported=window.codexSupportedLanguages;
const {hints,languageKey:STORAGE,languageChoice,resolveLanguage}=window.codexStart;
const pending=new Map(),keySet=new Set();
function loadLanguage(lang){
 if(pending.has(lang))return pending.get(lang);
 const job=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const path='i18n/generated-'+lang+'.js';
  const prepared=hints.get(path);
  function finish(){pending.delete(lang);prepared?.hint?.remove();hints.delete(path)}
  script.onerror=()=>{finish();script.remove();reject(Error('Language '+lang))};
  script.onload=()=>{
   if(!maps[lang]||!window.dashboardWords[lang]){delete maps[lang];return script.onerror()}
   for(const key of Object.keys(maps[lang]))keySet.add(key);
   finish();resolve();
  };
  function insert(code){
   if(code)script.text=code;
   else script.src='./'+path+'?v='+self.CODEX_VERSION;
   document.head.append(script);
   if(code)script.onload();
  }
  if(window.codexCachedAsset)(prepared?.source??window.codexCachedAsset(path)).then(insert);
  else insert();
 });
 pending.set(lang,job);return job;
}
window.rivenLongTranslate = text => (maps[active]||{})[text] || text;
window.rivenLocalizeCodeError=msg=>{if(active==='en')return msg;return maps[active]?.[msg]||maps[active]?.['Could not import this code. Check the code and calculator version.']||msg;};
const select=document.getElementById('rivenLanguage');
// Store the English fallback once. Auto uses the normal interface translator.
const languageOptions=Array.from(select.options).filter(o=>o.value!=='auto')
  .map(option=>({option,english:option.textContent}));
// Re-read the choice after home loads in case another tab changed it.
let preferred=languageChoice();
select.value=preferred;
let active='en';
window.codexResolvedLanguage=()=>active;
const original=new WeakMap();
const attrOriginal=new WeakMap();
const skip='script,style,code,pre,textarea,#patchNotesList,#olderPatchNotes,#patchSearchResults,#setupDialogContent,[data-relic-i18n],[data-relic-option],#relicSummary,#relicTakeaway,#btSearch,time,[data-localized]';
function translateText(node){if(!node.parentElement||node.parentElement.closest(skip))return;const prior=original.get(node);const originalText=prior&&prior.result===node.nodeValue?prior.text:node.nodeValue;const clean=originalText.trim();if(!keySet.has(clean)&&!(active==='ar'&&(/^[+-]?\d+(?:[.,]\d+)?%\s+to\s+[+-]?\d+(?:[.,]\d+)?%$/.test(clean)||/^Positive\s*·\s*base\s*[\d.]+%$/.test(clean)||/^Negative\s*·\s*base\s*[\d.]+%$/.test(clean))))return;let value=(maps[active]||{})[clean]||clean;if(active==='ar'&&value===clean){if(/^Positive\s*·\s*base\s*[\d.]+%$/.test(clean))value=clean.replace('Positive · base','موجب · الأساس');if(/^Negative\s*·\s*base\s*[\d.]+%$/.test(clean))value=clean.replace('Negative · base','سالب · الأساس');} const result=originalText.replace(clean,value);original.set(node,{text:originalText,result});if(node.nodeValue!==result)node.nodeValue=result}
function translateAttributes(el){
 if(el.closest(skip))return;
 let state=attrOriginal.get(el);
 for(const name of ['placeholder','title','aria-label']){
  const current=el.getAttribute(name);
  if(current===null)continue;
  if(!state){state={};attrOriginal.set(el,state)}
  const prev=state[name],value=prev?.result===current?prev.value:current;
  const result=maps[active]?.[value]||value;
  state[name]={value,result};
  if(result!==current)el.setAttribute(name,result);
 }
}
function walk(root){if(root.nodeType===3){translateText(root);return}if(root.nodeType!==1)return;const el=root;if(el.matches('script,style'))return;translateAttributes(el);const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(walker.nextNode())translateText(walker.currentNode);if(el.querySelectorAll)el.querySelectorAll('[placeholder],[title],[aria-label]').forEach(translateAttributes)}
// Translate changed subtrees only. A language switch explicitly refreshes the full page.
const observer=new MutationObserver(records=>{
 if(active==='en')return;
 const roots=new Set();
 for(const change of records){
  if(change.type==='characterData')roots.add(change.target);
  else for(const node of change.addedNodes)roots.add(node);
 }
 for(const root of roots){
  if(!root.isConnected)continue;
  let parent=root.parentElement;
  while(parent&&!roots.has(parent))parent=parent.parentElement;
  if(!parent)walk(root);
 }
});
function update(){active=resolveLanguage(preferred);document.documentElement.lang=active;document.documentElement.dir=active==='ar'?'rtl':'ltr';walk(document.body);select.value=preferred;
for(const {option,english} of languageOptions){
  const name=maps[active]?.['language.'+option.value]||english;
  if(option.textContent!==name)option.textContent=name;
}
const releaseDate=document.getElementById('patchFirstReleasedDate');
if(releaseDate){const locale=({zh:'zh-CN',pt:'pt-BR'}[active]||active);try{releaseDate.textContent=new Intl.DateTimeFormat(locale,{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,9,1)))}catch(e){releaseDate.textContent='October 2026'}}
}
function applyLanguage(){
  update();
  if(typeof render==='function')render();
  if(typeof renderBase==='function'&&!document.getElementById('bp')?.hidden)renderBase();
  if(typeof renderSplice==='function'&&!document.getElementById('spp')?.hidden)renderSplice();
  if(typeof renderPatchNotes==='function')renderPatchNotes();
  if(typeof filterPatchNotes==='function')filterPatchNotes();
  document.dispatchEvent(new CustomEvent('codex-language-changed',{detail:{language:active}}));
}
let request=0;
const restored=new WeakSet();
function syncChoice(value,save){
 select.value=value;
 const change=new Event('change',{bubbles:true});
 if(!save)restored.add(change);
 select.dispatchEvent(change);
}
function choose(value,save){
 const lang=resolveLanguage(value);
 const id=++request;
 if(lang==='en'||maps[lang]){
  select.removeAttribute('aria-busy');
  preferred=value;
  if(window.codexStart.entryLanguage&&(save||preferred!==window.codexStart.entryLanguage)){
   window.codexStart.entryLanguage=null;
   if(!window.codexMemory){
    const url=new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(history.state,'',url);
   }
  }
  if(save)window.codexPreferences.write(STORAGE,preferred);
  applyLanguage();return true;
 }
 select.setAttribute('aria-busy','true');
 loadLanguage(lang).then(()=>{
  if(request!==id)return;
  syncChoice(value,save);
 }).catch(()=>{
  if(request!==id)return;
  select.removeAttribute('aria-busy');
  select.value=preferred;
 });
 return false;
}
select.addEventListener('change',event=>{
 if(!choose(select.value,!restored.has(event)))event.stopImmediatePropagation();
},true);
window.codexPreferences.watch(STORAGE,value=>{
 syncChoice(supported.includes(value)?value:'auto',false);
});
window.addEventListener('languagechange',()=>{
 if(preferred==='auto'&&select.value==='auto')choose('auto',false);
});
choose(preferred,false);observer.observe(document.body,{childList:true,subtree:true,characterData:true});
})();
