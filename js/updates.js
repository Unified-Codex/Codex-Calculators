// Only the outer Pages document owns the registration and refresh prompt.
// Every tab decides when to reload, even if a different tab activated the worker.
window.codexOffline=async function(prepare){
  'use strict';
  if(parent!==window||document.documentElement.hasAttribute('data-dev-server'))return;
  const notice=document.getElementById('pwaUpdateNotice');
  const message=document.getElementById('pwaUpdateMessage');
  const later=document.getElementById('pwaUpdateLater'),now=document.getElementById('pwaUpdateNow');
  const labels={
  "ko": "v{v} 준비 완료. 새로고침하면 최신 버전이 적용됩니다.|나중에|지금 업데이트|변경 사항을 모두 동기화한 뒤 다시 시도하세요.",
  "tr": "v{v} hazır. Son sürümü kullanmak için sayfayı yenileyin.|Daha sonra|Şimdi güncelle|Değişikliklerinizi eşitlemeyi bitirip tekrar deneyin.",
  "uk": "Версія v{v} готова. Оновіть сторінку, щоб скористатися останньою версією.|Пізніше|Оновити зараз|Завершіть синхронізацію змін і повторіть спробу.",
  "th": "เวอร์ชัน v{v} พร้อมแล้ว รีเฟรชเพื่อใช้เวอร์ชันล่าสุด|ไว้ภายหลัง|อัปเดตตอนนี้|รอให้ซิงค์การเปลี่ยนแปลงเสร็จแล้วลองอีกครั้ง",
  "zh-Hant": "版本 {v} 已準備就緒。請重新整理頁面以使用新版本。|稍後|立即更新|請完成同步後重試。",

    "en": "v{v} is ready. Refresh to use the latest version.|Later|Update now|Finish syncing your changes, then try again.",
    "es": "La versión {v} está disponible. Recarga la página para usarla.|Más tarde|Actualizar ahora|Termina de sincronizar los cambios y vuelve a intentarlo.",
    "pt": "A versão {v} está disponível. Recarregue a página para usá-la.|Mais tarde|Atualizar agora|Conclua a sincronização das alterações e tente novamente.",
    "fr": "La version {v} est prête. Actualisez la page pour l’utiliser.|Plus tard|Mettre à jour|Terminez la synchronisation des modifications et réessayez.",
    "ru": "Доступна версия {v}. Обновите страницу, чтобы начать её использовать.|Позже|Обновить|Завершите синхронизацию изменений и повторите попытку.",
    "de": "Version {v} ist verfügbar. Lade die Seite neu, um sie zu nutzen.|Später|Jetzt aktualisieren|Schließe die Synchronisierung ab und versuche es erneut.",
    "it": "La versione {v} è pronta. Ricarica la pagina per usarla.|Più tardi|Aggiorna ora|Completa la sincronizzazione delle modifiche e riprova.",
    "pl": "Wersja {v} jest dostępna. Odśwież stronę, aby z niej skorzystać.|Później|Aktualizuj teraz|Dokończ synchronizację zmian i spróbuj ponownie.",
    "zh": "版本 {v} 已就绪。请刷新页面以使用新版本。|稍后|立即更新|请完成同步后重试。",
    "ja": "バージョン {v} が利用できます。ページを再読み込みしてください。|後で|今すぐ更新|変更の同期を完了してから再試行してください。",
    "ar": "الإصدار {v} جاهز. حدّث الصفحة لاستخدامه.|لاحقًا|تحديث الآن|أكمل مزامنة التغييرات ثم أعد المحاولة."
  };
  const currentVersion=document.querySelector('meta[name="riven-version"]')?.content||'0';
  const versionNumbers=value=>String(value||'').replace(/^v\.?/i,'').split('.').map(part=>Number(part)||0);
  function compareVersions(a,b){
    const aa=versionNumbers(a),bb=versionNumbers(b);
    for(let i=0;i<Math.max(aa.length,bb.length);i++){
      if((aa[i]||0)!==(bb[i]||0))return (aa[i]||0)>(bb[i]||0)?1:-1;
    }
    return 0;
  }
  const minute=60000;
  let reg,offered='',deferUntil=0,blocked=false,checking=false;
  function display(){
    notice.hidden=!offered||!navigator.onLine||Date.now()<deferUntil;
    if(notice.hidden)return;
    const lang=window.codexResolvedLanguage?.()||document.documentElement.lang;
    const [prompt,delay,refresh,unsaved]=(labels[lang]||labels.en).split('|');
    message.textContent=blocked?unsaved:prompt.replace('{v}',offered);
    later.textContent=delay;now.textContent=refresh;
  }
  function offer(version){
    if(!version||compareVersions(version,offered||currentVersion)<=0)return;
    offered=version;deferUntil=0;blocked=false;display();
  }
  function workerVersion(worker){
    if(!worker)return Promise.resolve(null);
    return new Promise(resolve=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>finish(null),1800);
      function finish(value){
        clearTimeout(timer);channel.port1.close();
        resolve(/^v?\d+(?:\.\d+)+$/.test(value)?value.replace(/^v/,''):null);
      }
      channel.port1.onmessage=({data})=>finish(data?.type==='RIVEN_SW_VERSION'?data.version:null);
      try{worker.postMessage({type:'GET_VERSION'},[channel.port2])}catch{finish(null)}
    });
  }
  // Launch-ready, pageshow and focus can all observe the same installed
  // worker. Give the last startup fetches time to finish, then request a
  // single handoff. Never promote a replacement that we haven't verified.
  let pendingActivation;
  function activateAfterLaunch(waiting,active){
    if(pendingActivation===waiting)return;
    pendingActivation=waiting;
    setTimeout(()=>{
      if(reg.waiting!==waiting||reg.active!==active||!window.codexLaunchReady){
        if(pendingActivation===waiting)pendingActivation=null;
        return;
      }
      try{waiting.postMessage({type:'SKIP_WAITING'})}
      catch{pendingActivation=null}
    },1200);
  }
  async function inspect(){
    if(!reg)return;
    const waiting=reg.waiting,active=reg.active;
    const [next,current]=await Promise.all([workerVersion(waiting),workerVersion(active)]);
    // A fresh navigation may have already loaded the new HTML. Activate its
    // verified worker for offline use without reloading any older clients.
    // Wait for startup scripts first: switching controllers during those
    // requests can cancel a tool download in Chromium.
    if(window.codexLaunchReady&&waiting&&waiting===reg.waiting&&active===reg.active&&next===currentVersion&&current&&compareVersions(next,current)>0){
      activateAfterLaunch(waiting,active);
    }
    if(waiting===reg.waiting)offer(next);
    if(active===reg.active)offer(current);
  }
  function watch(worker){
    worker?.addEventListener('statechange',()=>{
      if(worker.state==='installed'||worker.state==='activated')void inspect();
    });
  }
  // A tiny public version file is shared by foreground tabs in each five-minute
  // window. No requests to the account service, hidden timers or catalog refreshes.
  const period=5*minute;
  let lastCheck=0,lastWorkerCheck=Date.now();
  // A normal reload may open a verified shell without a round trip. Always
  // revalidate its first release check, even inside a five-minute window.
  let revalidate=window.performance?.getEntriesByType?.('navigation')[0]?.type==='reload';
  async function check(force=false){
    if(document.hidden||!navigator.onLine||checking)return;
    display();
    const time=Date.now();
    if(!force&&time-lastCheck<period)return;
    lastCheck=time;checking=true;
    try{
      const url=new URL('./version.js',location.href);
      url.searchParams.set('_release_check',Math.floor(time/period));
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        cache:revalidate?'no-cache':'default',signal:AbortSignal.timeout(8000)});
      if(!response.ok)return;
      const release=/\bCODEX_VERSION\s*=\s*"(\d+(?:\.\d+)+)"/.exec(await response.text())?.[1];
      if(!release)return;
      revalidate=false;
      const newer=compareVersions(release,currentVersion)>0;
      // Same-version catalog deployments still need an occasional worker check.
      if(reg&&!reg.installing&&!reg.waiting&&(newer||time-lastWorkerCheck>=30*minute)){
        lastWorkerCheck=time;
        await reg.update().catch(()=>{});
      }
      // Also handle browsers which block service workers or cannot finish installation.
      offer(release);
    }catch{/* Stay usable offline. Never prompt from an unconfirmed version. */}
    finally{checking=false}
  }
  function activate(worker){
    return new Promise(resolve=>{
      const timer=setTimeout(done,4000);
      function done(){
        clearTimeout(timer);
        navigator.serviceWorker.removeEventListener('controllerchange',done);
        resolve();
      }
      navigator.serviceWorker.addEventListener('controllerchange',done);
      try{worker.postMessage({type:'SKIP_WAITING'})}catch{done()}
    });
  }
  now.onclick=async()=>{
    now.disabled=later.disabled=true;
    try{
      const waiting=reg?.waiting;
      const version=await workerVersion(waiting);
      if(!navigator.onLine)return;
      if(prepare&&!await prepare()){blocked=true;return}
      if(version&&waiting===reg.waiting&&compareVersions(version,currentVersion)>0){
        await activate(waiting);
        if(prepare&&!await prepare()){blocked=true;return}
      }
      if(!navigator.onLine)return;
      // An installed worker has already checked the exact document. A warm
      // navigation avoids a second reload of every iframe resource as well.
      if(navigator.serviceWorker?.controller&&offered){
        const url=new URL(location.href);
        url.searchParams.set('_codex_update',offered);
        location.replace(url);
      }else location.reload();
    }finally{now.disabled=later.disabled=false;display()}
  };
  later.onclick=()=>{deferUntil=Date.now()+30*minute;blocked=false;display()};
  document.addEventListener('codex-language-changed',display);
  window.addEventListener('codex-launch-ready',()=>void inspect());
  window.addEventListener('offline',display);
  window.addEventListener('online',()=>void check(true));
  function resume(){
    if(document.hidden)return;
    void inspect();void check();
  }
  window.addEventListener('focus',resume);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',resume);
  setInterval(()=>void check(),minute);
  try{
    if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
    const existing=await navigator.serviceWorker.getRegistration('./');
    // A first install fetches the entire shell. Give both storage modes'
    // foreground scripts priority. Existing installations still update now.
    if(!existing&&!window.codexLaunchReady)await new Promise(resolve=>{
      // A stalled sign-in or tool must not prevent installing the offline app.
      function resumeInstall(){
        clearTimeout(timer);window.removeEventListener('codex-launch-ready',resumeInstall);resolve();
      }
      const timer=setTimeout(resumeInstall,3000);
      window.addEventListener('codex-launch-ready',resumeInstall);
    });
    // Don't race registration against activation of an already downloaded
    // update when a tab opens in the middle of a rollout.
    reg=existing?.waiting||existing?.installing?existing:
      await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
    navigator.serviceWorker.addEventListener('controllerchange',()=>void inspect());
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    watch(reg.installing);
    void inspect();
    function scheduleCatalogs(){
      if(!navigator.onLine)return;
      navigator.serviceWorker.ready.then(reg=>{
        const warm=()=>{if(navigator.onLine)reg.active?.postMessage({type:'CACHE_CATALOGS'})};
        if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:5000});
        else setTimeout(warm,1500);
      }).catch(()=>{});
    }
    if(document.readyState==='complete')scheduleCatalogs();
    else window.addEventListener('load',scheduleCatalogs,{once:true});
    window.addEventListener('online',scheduleCatalogs);
  }catch{/* A blocked worker must not disable refresh notices. */}
  finally{void check()}
};
