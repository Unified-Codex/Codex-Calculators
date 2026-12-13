// Notification permission belongs to the Pages window, never to its opaque tool frame.
// The only persisted switches are local to this browser and guest or login context.
(()=>{
  'use strict';
  const scopes=['fissures','bounties','arbitrations'];
  const labels={
    en:"Desktop notifications|Test notification|Allow notifications in your browser settings.|Desktop notifications are unavailable here.|Favorite fissure|Favorite bounty|Favorite arbitration|Keep Codex Calcs open for alerts.",
    es:"Notificaciones de escritorio|Probar notificación|Permite las notificaciones en tu navegador.|Notificaciones no disponibles aquí.|Fisura favorita|Contrato favorito|Arbitraje favorito|Mantén Codex Calcs abierto para recibir avisos.",
    pt:"Notificações na área de trabalho|Testar notificação|Permita notificações no navegador.|Notificações indisponíveis aqui.|Fissura favorita|Recompensa favorita|Arbitragem favorita|Mantenha o Codex Calcs aberto para receber alertas.",
    fr:"Notifications de bureau|Tester la notification|Autorisez les notifications dans le navigateur.|Notifications indisponibles ici.|Fissure favorite|Mise à prix favorite|Arbitrage favori|Gardez Codex Calcs ouvert pour recevoir les alertes.",
    ru:"Уведомления на рабочем столе|Проверить уведомление|Разрешите уведомления в браузере.|Здесь уведомления недоступны.|Избранный разрыв|Избранный заказ|Избранный арбитраж|Оставьте Codex Calcs открытым для оповещений.",
    de:"Desktop-Benachrichtigungen|Benachrichtigung testen|Erlaube Benachrichtigungen in deinem Browser.|Benachrichtigungen sind hier nicht verfügbar.|Favorisierter Riss|Favorisierter Auftrag|Favorisierte Schiedsgericht-Mission|Lass Codex Calcs für Benachrichtigungen geöffnet.",
    it:"Notifiche desktop|Prova notifica|Consenti le notifiche nel browser.|Notifiche non disponibili qui.|Frattura preferita|Taglia preferita|Arbitrato preferito|Tieni aperto Codex Calcs per ricevere gli avvisi.",
    pl:"Powiadomienia na pulpicie|Testuj powiadomienie|Zezwól na powiadomienia w przeglądarce.|Powiadomienia są tu niedostępne.|Ulubiona szczelina|Ulubione zlecenie|Ulubiony arbitraż|Pozostaw Codex Calcs otwarte, aby otrzymywać powiadomienia.",
    zh:"桌面通知|测试通知|请在浏览器设置中允许通知。|此处无法使用桌面通知。|收藏的裂缝|收藏的赏金任务|收藏的仲裁|请保持 Codex Calcs 打开以接收通知。",
    ja:"デスクトップ通知|通知をテスト|ブラウザーの設定で通知を許可してください。|ここでは通知を利用できません。|お気に入りの亀裂|お気に入りの依頼|お気に入りの仲裁|通知を受け取るには Codex Calcs を開いたままにしてください。",
    ar:"إشعارات سطح المكتب|اختبار الإشعار|اسمح بالإشعارات في إعدادات المتصفح.|الإشعارات غير متاحة هنا.|شق مفضل|مكافأة مفضلة|تحكيم مفضل|اترك Codex Calcs مفتوحًا لتلقي التنبيهات."
  };
  const words=lang=>(Object.hasOwn(labels,lang)?labels[lang]:labels.en).split('|');
  const lang=()=>window.codexResolvedLanguage?.()||document.documentElement.lang;
  const controls=new Map(),sent=new Map();
  let state={},send;
  function receive(next){
    const prev=state;
    state=next;
    for(const [scope,ui] of controls){
      ui.render();
      if(prev[scope]!==state[scope])ui.refresh();
    }
    if(scopes.some(k=>prev[k]!==state[k]))document.dispatchEvent(new Event('codex-desktop-change'));
  }
  const enabled=scope=>state[scope]===true;
  function bind(scope,refresh){
    const box=document.querySelector('[data-desktop="'+scope+'"]');
    if(!box)return;
    const label=document.createElement('label'),input=document.createElement('input');
    const caption=document.createElement('span'),test=document.createElement('button'),hint=document.createElement('small');
    input.type='checkbox';test.type='button';hint.setAttribute('role','status');
    label.append(input,caption);box.append(label,test,hint);
    function render(){
      const w=words(lang()),on=enabled(scope);
      input.checked=on;input.disabled=state.permission==='unsupported';
      test.hidden=!on;test.disabled=!on;
      caption.textContent=w[0];test.textContent=w[1];
      hint.textContent=state.error===scope||input.disabled?w[3]:state.permission==='denied'||state.blocked===scope?w[2]:on?w[7]:'';
      hint.hidden=!hint.textContent;
    }
    input.onchange=()=>{
      const on=input.checked;
      input.checked=enabled(scope);
      send({action:'set',scope,on});
    };
    test.onclick=()=>send({action:'test',scope,lang:lang()});
    controls.set(scope,{render,refresh});
    document.addEventListener('codex-language-changed',render);
    render();
  }
  function notify(scope,id,end,body){
    if(!enabled(scope))return;
    const time=Date.now(),key=scope+':'+id;
    if(end<=time||sent.get(key)>time)return;
    for(const [k,until] of sent)if(until<=time)sent.delete(k);
    sent.set(key,end);
    send({action:'notify',scope,id,end,body:body.slice(0,200),lang:lang()});
  }
  window.codexDesktop={enabled,bind,notify,receive,connect(post,initial){send=post;receive(initial)}};
  if(parent!==window)return;

  window.codexDesktopHost=(login,reply,alive)=>{
    const prefix='codex-desktop-v1-'+(login||'guest')+'-';
    function permission(){
      try{return window.isSecureContext&&typeof Notification?.requestPermission==='function'?Notification.permission:'unsupported'}
      catch{return 'unsupported'}
    }
    function snapshot(){
      const permissionState=permission(),result={permission:permissionState};
      for(const scope of scopes){
        try{result[scope]=permissionState==='granted'&&localStorage.getItem(prefix+scope)==='1'}catch{result[scope]=false}
      }
      return result;
    }
    const update=extra=>{if(alive())reply({...snapshot(),...extra})};
    const storage=e=>{if(!e.key||e.key.startsWith(prefix))update()};
    const focus=()=>update();
    window.addEventListener('storage',storage);
    window.addEventListener('focus',focus);
    window.addEventListener('pageshow',focus);
    function stop(clear=false){
      window.removeEventListener('storage',storage);
      window.removeEventListener('focus',focus);
      window.removeEventListener('pageshow',focus);
      if(clear)for(const scope of scopes)try{localStorage.removeItem(prefix+scope)}catch{}
    }
    async function display({scope,lang,body},test,tag){
      const w=words(lang);
      const title='Codex Calcs · '+w[test?1:4+scopes.indexOf(scope)];
      const data={tool:scope,guest:!login};
      const options={tag,data,silent:true,icon:new URL('./icon-192.png',location.href).href,
        body:test?w[7]:body.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
      const reg=await navigator.serviceWorker?.getRegistration().catch(()=>null);
      if(!alive()||!snapshot()[scope])return;
      if(reg?.active&&typeof reg.showNotification==='function'){
        await reg.showNotification(title,options);
      }else{
        const alert=new Notification(title,options);
        alert.onclick=()=>{alert.close();window.open('./?'+(login?'account':'guest')+'=1&tool='+scope,'_blank','noopener,noreferrer')};
      }
    }
    async function handle(request){
      const {scope,action,id,end,body,on}=request;
      if(!alive()||!scopes.includes(scope))return;
      try{
        if(action==='set'&&typeof on==='boolean'){
          if(on&&permission()==='default'&&navigator.userActivation?.isActive!==false)await Notification.requestPermission();
          if(!alive())return;
          if(on&&permission()!=='granted'){update({blocked:scope});return}
          if(on)localStorage.setItem(prefix+scope,'1');
          else localStorage.removeItem(prefix+scope);
          update();return;
        }
        if(!snapshot()[scope]){update();return}
        if(action==='test'){
          if(navigator.userActivation?.isActive!==false)await display(request,true,'codex-test-'+scope);
          return;
        }
        if(action!=='notify'||typeof id!=='string'||!id||id.length>600||typeof body!=='string'||body.length>200||
          !Number.isSafeInteger(end)||end<=Date.now()||end>Date.now()+26*3600000)return;
        // Only opaque, expiring occurrence hashes are shared across guest and account tabs.
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope+':'+id));
        const tag='codex-'+Array.from(new Uint8Array(hash,0,16),b=>b.toString(16).padStart(2,'0')).join('');
        const key='codex-desktop-events-v1';
        async function deliver(){
          if(!alive()||end<=Date.now()||!snapshot()[scope])return;
          let entries=[];
          try{entries=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
          const ledger=new Map(Array.isArray(entries)?entries.filter(p=>Array.isArray(p)&&p[1]>Date.now()):[]);
          if(ledger.has(tag))return;
          await display(request,false,tag);
          ledger.set(tag,end);
          try{localStorage.setItem(key,JSON.stringify([...ledger].slice(-512)))}catch{}
        }
        if(navigator.locks)await navigator.locks.request(key,deliver);
        else await deliver();
      }catch{update({error:scope})}
    }
    return {snapshot,handle,stop};
  };
  window.codexGuestDesktop=()=>{
    const host=window.codexDesktopHost('',receive,()=>true);
    window.codexDesktop.connect(host.handle,host.snapshot());
  };
})();
