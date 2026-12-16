// The calculator can request push for a tracker. Only the trusted top-level page
// handles PushSubscription, the device secret and the cross-origin API.
(()=>{
  'use strict';
  const adapters=window.codexAlertAdapters;
  const names=Object.freeze(Object.keys(window.codexAlertTools).filter(scope=>
    typeof adapters[scope]?.sanitize==='function'&&typeof adapters[scope]?.monitor==='function'));
  const key='codex-mission-push-v1',api='https://codex-alerts.unified-codex.workers.dev/v1';
  const list=a=>Array.isArray(a)?a:[];
  function sanitize(scope,values){
    return names.includes(scope)?adapters[scope].sanitize(values):[];
  }
  const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const mobile=()=>ios||navigator.maxTouchPoints>0||window.matchMedia?.('(max-width:620px)').matches===true;
  function clearBadge(){try{void navigator.clearAppBadge?.().catch(()=>{})}catch{}}
  if(parent===window){
    const seen=()=>{if(!document.hidden)clearBadge()};
    window.addEventListener('pageshow',seen);
    window.addEventListener('focus',seen);
    document.addEventListener('visibilitychange',seen);
    queueMicrotask(seen);
  }
  const urlBytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('/','_').replaceAll('+','-').slice(0,43);
  const codes=new Set(['subscription','vapid','payload','provider','unavailable','limit']);
  const reasons=new Set(['BadTtl','BadUrgency','BadWebPushRequest','BadWebPushTopic','VapidPkHashMismatch',
    'IdleTimeout','BadAuthorizationHeader','BadJwtToken','BadVapidPublicKey','BadPath','MethodNotAllowed',
    'PayloadTooLarge','TooManyRequests','InternalServerError','ServiceUnavailable','Shutdown',
    'ClientNetwork','ClientResponse','ServicePaused','ApiLimiter','Dispatch','DispatchOverloaded','SenderPrepare','ProviderTransport']);
  const limitReasons=['api','cooldown','delivery','edits','devices'];
  const limitWords={
  "ko": "이 연결에서 요청이 너무 많이 발생했습니다.|이 기기에서 방금 테스트를 요청했습니다.|알림 서비스의 일일 전송 한도에 도달했습니다.|알림 서비스의 일일 설정 변경 한도에 도달했습니다.|알림 서비스의 기기 수 한도에 도달했습니다.|{time} 후 다시 시도하세요.",
  "tr": "Bu bağlantıdan çok fazla istek gönderildi.|Bu cihazda az önce bir test istendi.|Uyarı hizmeti günlük gönderim sınırına ulaştı.|Uyarı hizmeti günlük ayar değişikliği sınırına ulaştı.|Uyarı hizmeti cihaz sınırına ulaştı.|{time} sonrasında tekrar deneyin.",
  "uk": "Забагато запитів із цього з’єднання.|На цьому пристрої щойно надіслано запит на тест.|Служба сповіщень вичерпала денний ліміт доставки.|Служба сповіщень вичерпала денний ліміт зміни налаштувань.|Служба сповіщень досягла ліміту пристроїв.|Повторіть спробу після {time}.",
  "th": "มีคำขอจากการเชื่อมต่อนี้มากเกินไป|เพิ่งมีคำขอทดสอบบนอุปกรณ์นี้|บริการแจ้งเตือนส่งครบขีดจำกัดรายวันแล้ว|บริการแจ้งเตือนถึงขีดจำกัดการตั้งค่ารายวันแล้ว|บริการแจ้งเตือนรองรับอุปกรณ์ครบจำนวนสูงสุดแล้ว|ลองอีกครั้งหลัง {time}",
  "zh-Hant": "此連線的請求過多。|此裝置剛剛請求了測試。|提醒服務已達到每日傳送上限。|提醒服務已達到每日設定修改上限。|提醒服務已達到裝置數量上限。|請在 {time} 後重試。",

    en:'Too many requests from this connection.|A test was just requested on this device.|The alert service has reached its daily delivery limit.|The alert service has reached its daily settings limit.|The alert service has reached its device limit.|Try again after {time}.',
    es:'Demasiadas solicitudes desde esta conexión.|Se acaba de solicitar una prueba en este dispositivo.|El servicio de alertas alcanzó su límite diario de envíos.|El servicio de alertas alcanzó su límite diario de cambios de ajustes.|El servicio de alertas alcanzó su límite de dispositivos.|Inténtalo de nuevo después de las {time}.',
    pt:'Muitas solicitações desta conexão.|Um teste acabou de ser solicitado neste dispositivo.|O serviço de alertas atingiu o limite diário de envios.|O serviço de alertas atingiu o limite diário de alterações de configurações.|O serviço de alertas atingiu o limite de dispositivos.|Tente novamente após {time}.',
    fr:'Trop de demandes depuis cette connexion.|Un test vient d’être demandé sur cet appareil.|Le service d’alertes a atteint sa limite quotidienne d’envois.|Le service d’alertes a atteint sa limite quotidienne de modifications des réglages.|Le service d’alertes a atteint sa limite d’appareils.|Réessayez après {time}.',
    ru:'Слишком много запросов с этого подключения.|На этом устройстве только что запрошен тест.|Сервис оповещений достиг дневного лимита отправок.|Сервис оповещений достиг дневного лимита изменений настроек.|Сервис оповещений достиг лимита устройств.|Повторите после {time}.',
    de:'Zu viele Anfragen über diese Verbindung.|Auf diesem Gerät wurde gerade ein Test angefordert.|Der Hinweisdienst hat sein tägliches Sendelimit erreicht.|Der Hinweisdienst hat sein tägliches Limit für Einstellungsänderungen erreicht.|Der Hinweisdienst hat sein Gerätelimit erreicht.|Versuche es nach {time} erneut.',
    it:'Troppe richieste da questa connessione.|È appena stato richiesto un test su questo dispositivo.|Il servizio di avvisi ha raggiunto il limite giornaliero di invii.|Il servizio di avvisi ha raggiunto il limite giornaliero di modifiche alle impostazioni.|Il servizio di avvisi ha raggiunto il limite di dispositivi.|Riprova dopo le {time}.',
    pl:'Zbyt wiele żądań z tego połączenia.|Na tym urządzeniu właśnie zażądano testu.|Usługa alertów osiągnęła dzienny limit wysyłania.|Usługa alertów osiągnęła dzienny limit zmian ustawień.|Usługa alertów osiągnęła limit urządzeń.|Spróbuj ponownie po {time}.',
    zh:'此连接的请求过多。|此设备刚刚请求了测试。|提醒服务已达到每日发送上限。|提醒服务已达到每日设置修改上限。|提醒服务已达到设备数量上限。|请在 {time} 后重试。',
    ja:'この接続からのリクエストが多すぎます。|この端末ではテストをリクエストしたばかりです。|通知サービスの1日の送信上限に達しました。|通知サービスの1日の設定変更上限に達しました。|通知サービスの端末数の上限に達しました。|{time} 以降に再度お試しください。',
    ar:'طلبات كثيرة من هذا الاتصال.|طُلب اختبار للتو على هذا الجهاز.|بلغت خدمة التنبيهات حد الإرسال اليومي.|بلغت خدمة التنبيهات الحد اليومي لتغييرات الإعدادات.|بلغت خدمة التنبيهات الحد الأقصى للأجهزة.|حاول مجددًا بعد {time}.'
  };
  // Diagnostic identifiers are fixed public values, never a provider response,
  // subscription URL or device secret. Sanitize again before rendering them.
  const publicFailure=e=>{
    const internal=e?.code==='limit'&&limitReasons.includes(e.reason);
    return {
      ...(Number.isInteger(e?.status)&&e.status>=400&&e.status<=599?{status:e.status}:{}),
      ...(codes.has(e?.code)?{code:e.code}:{}),...((reasons.has(e?.reason)||internal)?{reason:e.reason}:{}),
      ...(internal&&Number.isInteger(e.retryAfter)&&e.retryAfter>0&&e.retryAfter<=86400?{retryAfter:e.retryAfter}:{}),
      ...(internal&&Number.isSafeInteger(e.retryAt)&&e.retryAt>0&&e.retryAt<=Date.now()+86400000?{retryAt:e.retryAt}:{})
    };
  };
  function errorDetail(error){
    const {status,code,reason}=publicFailure(error);
    if(code==='limit'&&limitReasons.includes(reason))return '';
    return [code,status&&'HTTP '+status,reason].filter(Boolean).join(' · ');
  }
  function limitMessage(error,locale){
    const {code,reason,retryAt}=publicFailure(error),index=limitReasons.indexOf(reason);
    if(code!=='limit'||index<0)return '';
    const words=(limitWords[locale]||limitWords.en).split('|');
    const lang=Object.hasOwn(limitWords,locale)?locale:'en';
    const time=retryAt?(window.codexTime?.format(retryAt,{timeStyle:'medium'},lang)
      ??new Intl.DateTimeFormat(lang,{timeStyle:'medium'}).format(retryAt)):'';
    return words[index]+(time?' '+words[5].replace('{time}',time):'');
  }
  const unavailable=(status,body)=>{
    const detail=publicFailure({...body,status});
    if(detail.retryAfter)detail.retryAt=Date.now()+detail.retryAfter*1000;
    return Object.assign(Error('Push unavailable'),{service:true,...detail});
  };
  async function call(data){
    const init={cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)};
    if(data){
      const body=JSON.stringify(data);
      // Accepted saves fit the service's 48 KiB request bound. Keep them alive
      // through page closure without resending a request whose outcome is unknown.
      const keepalive=data.op==='off'||data.op==='save'&&new TextEncoder().encode(body).byteLength<=49152;
      Object.assign(init,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive});
    }
    let res;
    try{res=await fetch(api,init)}catch{throw unavailable(undefined,{code:'unavailable',reason:'ClientNetwork'})}
    if(!res.ok){
      let body;try{body=await res.json()}catch{}
      throw unavailable(res.status,body);
    }
    let result;
    try{result=await res.json()}catch{}
    // During a rolling deploy, the previous Worker can accept a mixed save
    // while skipping unknown scopes. Require explicit confirmation for Honors.
    const missingHonors=data?.op==='save'&&Array.isArray(data.filters?.teshin)&&result?.teshin!==true;
    if(missingHonors||(data?result?.ok!==true:typeof result?.publicKey!=='string'))
      throw unavailable(undefined,{code:'unavailable',reason:'ClientResponse'});
    return result;
  }
  function serial(fn){return navigator.locks?navigator.locks.request(key,fn):fn()}
  const same=(a,b)=>a?.token===b?.token&&a?.endpoint===b?.endpoint&&a?.owner===b?.owner;
  function markRemoval(s,expired=s.expired===true){
    const pending={token:s.token,endpoint:s.endpoint,owner:s.owner,pending:true,...(expired?{expired:true}:{})};
    localStorage.setItem(key,JSON.stringify(pending));
    return pending;
  }
  // Bound individual browser calls. A late permission or subscription result
  // cannot advance this attempt to a save. Never race the critical section.
  async function nativeStep(promise,ms=20000){
    let timer;
    try{
      return await Promise.race([promise,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Object.assign(Error('No reply'),{name:'TimeoutError'})),ms);
      })]);
    }finally{clearTimeout(timer)}
  }
  async function turnOff(s,expired=s?.expired===true){
    if(!s||!same(read(),s))return false;
    const pending=markRemoval(s,expired);
    const results=await Promise.allSettled([expired?Promise.resolve():call({op:'off',token:s.token,endpoint:s.endpoint}),
      (async()=>{
        const sw=await nativeStep(navigator.serviceWorker?.getRegistration());
        const sub=await nativeStep(sw?.pushManager?.getSubscription());
        if(same(read(),pending)&&sub?.endpoint===s.endpoint&&!await nativeStep(sub.unsubscribe())){
          const remaining=await nativeStep(sw.pushManager.getSubscription());
          if(same(read(),pending)&&remaining?.endpoint===s.endpoint)throw Error('unsubscribe');
        }
      })()]);
    if(!same(read(),pending))return false;
    if(results.every(r=>r.status==='fulfilled')){localStorage.removeItem(key);clearBadge();return true}
    else throw results.find(r=>r.status==='rejected').reason;
  }
  function host(login,update,alive){
    const owner=login||'guest';
    let enabling='',asking=false;
    let prepared,working=false,notice='',noticeScope='',failure,failedOp='',stopped=false,checking=false,testTimer,syncResult;
    let noticeTestTag='',initiatedTag='',previewedTag='',inFlightTest;
    const supported=()=>!!(window.isSecureContext&&navigator.serviceWorker&&window.PushManager&&window.Notification);
    const mine=s=>s?.owner===owner&&!s.pending;
    const testStates=new Set(['queued','sent','received','displayFailed','service','limit','testExpired','unconfirmed']);
    const validTag=tag=>typeof tag==='string'&&/^push-test-\d{1,16}$/.test(tag);
    function testOf(s){
      const t=s?.test;
      return mine(s)&&names.includes(t?.scope)&&validTag(t.tag)&&testStates.has(t.state)&&
        Number.isSafeInteger(t.created)&&t.created<=Date.now()&&Date.now()-t.created<600000&&
        Number.isInteger(t.checks)&&t.checks>=0&&t.checks<=3?t:null;
    }
    const snapshot=()=>{
      const s=read(),own=mine(s),test=testOf(s),showTest=test&&(!notice||noticeTestTag);
      return {supported:supported(),mobile:mobile(),ios,enabled:own?s.enabled:[],other:!!s&&!own&&!s.pending,
        working,enabling,asking,notice:showTest?test.state:notice,noticeScope:showTest?test.scope:noticeScope,
        failure:showTest?test.failure:failure,pending:!!s?.pending&&!(enabling&&s.enrolling),syncResult};
    };
    function saveTest(s,test){
      const current=read();
      if(stopped||!alive()||!mine(current)||!same(current,s))return false;
      // A response from an older test must not overwrite a newer explicit test.
      if(s.test?.tag&&current.test?.tag!==s.test.tag)return false;
      const next={...current};
      if(test)next.test=test;else delete next.test;
      localStorage.setItem(key,JSON.stringify(next));
      return true;
    }
    const pendingTest=t=>t&&(t.state==='queued'||t.state==='sent')&&t.checks<3;
    const checkAt=t=>t.created+(t.delayed?[20000,40000,85000]:[8000,25000,60000])[t.checks];
    function scheduleTest(){
      clearTimeout(testTimer);
      const t=testOf(read());
      if(stopped||!alive()||working||checking||document.hidden||!supported()||!pendingTest(t))return;
      testTimer=setTimeout(()=>void checkTest(),Math.max(0,checkAt(t)-Date.now()));
    }
    function finishTest(s,t,state,detail){
      const latest=testOf(read());
      if(latest?.tag===t.tag&&latest.state==='received'&&state!=='received')return false;
      const next={...t,state,...(detail?{failure:publicFailure(detail)}:{})};
      if(!detail)delete next.failure;
      if(!saveTest(s,next))return false;
      notice=state;noticeScope=t.scope;noticeTestTag=t.tag;failure=next.failure;update();return true;
    }
    function receipt(data){
      const s=read(),t=testOf(s);
      if(stopped||!alive()||!validTag(data?.tag)||data.guest!==!login||!['submitted','failed'].includes(data.display))return false;
      if(!t||data.tag!==t.tag){
        // A fast provider can beat the HTTP response carrying the exact tag.
        // Hold a bounded set of already-validated receipts for this request;
        // an older test arriving late must not displace the new test's receipt.
        const pending=inFlightTest;
        if(!pending||pending.scope!==data.tool||pending.receipts.has(data.tag)||pending.receipts.size>=3)return false;
        pending.receipts.add(data.tag);
        return pending.done.then(()=>receipt(data));
      }
      if(data.tool!==t.scope)return false;
      const submitted=data.display==='submitted';
      const saved=t.state==='received'||finishTest(s,t,submitted?'received':'displayFailed');
      scheduleTest();
      // Other windows may record receipt first, but only the initiating host
      // owns its one selected-sound preview. Never replay it after a reload.
      if(!saved||!submitted||initiatedTag!==t.tag||previewedTag===t.tag)return false;
      previewedTag=t.tag;return true;
    }
    async function checkTest(){
      if(stopped||!alive()||working||checking||document.hidden)return;
      checking=true;let reschedule=true;
      try{await serial(async()=>{
        const s=read(),t=testOf(s);
        if(stopped||!alive()||working||document.hidden||!pendingTest(t)||checkAt(t)>Date.now())return;
        const current=()=>{
          const value=read(),test=testOf(value);
          return !stopped&&alive()&&same(value,s)&&test?.tag===t.tag&&pendingTest(test)&&!working&&
            test.checks===t.checks&&test.state===t.state;
        };
        try{
        // Positive-only evidence: a missing entry can simply have been dismissed.
        // Read only this explicit test, never the user's notification history.
        const reg=await navigator.serviceWorker.getRegistration();
        const notifications=await reg?.getNotifications?.({tag:t.tag}).catch(()=>[]);
        if(!current())return;
        if(notifications?.some(n=>n.tag===t.tag&&n.data?.tool===t.scope&&n.data?.guest===!login)){
          finishTest(s,t,'received');return;
        }
        let state=t.state,detail;
        if(state==='queued'){
          const result=await call({op:'testStatus',scope:t.scope,token:s.token,endpoint:s.endpoint,tag:t.tag});
          if(!current())return;
          if(result.tag!==t.tag||!['queued','sent','failed','expired','unknown'].includes(result.state))
            throw unavailable(undefined,{code:'unavailable'});
          if(result.state==='failed'){
            state=result.code==='limit'?'limit':'service';detail=publicFailure(result);
          }else state=({expired:'testExpired',unknown:'unconfirmed'})[result.state]||result.state;
        }
        const next={...t,checks:t.checks+1};
        if(next.checks===3&&(state==='queued'||state==='sent'))state='unconfirmed';
        finishTest(s,next,state,detail);
        }catch(e){
          if(!current())return;
          if(e.status===404||e.status===410){
            if(await turnOff(s,true)&&!stopped&&alive()){
              notice='expired';noticeScope=t.scope;noticeTestTag='';failure=publicFailure(e);update();
            }
          }else finishTest(s,{...t,checks:t.checks+1},e.status===429?'limit':'service',e);
        }
      })}catch{
        // Do not spin a due timer if the lock/storage API itself is unavailable.
        reschedule=false;
        const s=read(),t=testOf(s);
        if(pendingTest(t))try{finishTest(s,t,'unconfirmed')}catch{}
      }finally{checking=false;if(reschedule)scheduleTest()}
    }
    const visible=()=>{if(!document.hidden)scheduleTest();else clearTimeout(testTimer)};
    async function registration(){
      const reg=await nativeStep(navigator.serviceWorker.getRegistration());
      // An unavailable worker during startup or repair is not evidence that
      // the device lost its subscription. Leave it intact for the next sync.
      if(!reg?.active||!reg.pushManager)throw Error('worker');
      return reg;
    }
    async function prepare(){
      const reg=await registration();
      const {publicKey}=await call();
      return {reg,applicationServerKey:urlBytes(publicKey)};
    }
    function ready(){
      if(!prepared)prepared=prepare().catch(e=>{prepared=null;throw e});
      return prepared;
    }
    const gesture=()=>navigator.userActivation?.isActive!==false;
    function failed(error){
      notice=error.status===429?'limit':error.name==='NotAllowedError'?'permission':error.service?'service':'error';
      failure=error.service?publicFailure(error):undefined;
    }
    async function handle(req){
      const {scope,op}=req;
      if(!names.includes(scope)||!['ready','enable','disable','allOff','retire','sync','test','delayedTest'].includes(op)||!alive()||stopped)return;
      const syncId=op==='sync'&&Number.isInteger(req.syncId)&&req.syncId>0&&req.syncId<=1e9?req.syncId:0;
      const rejected=()=>{if(syncId){syncResult={id:syncId,ok:false};update()}};
      if(op==='ready'){
        if(!supported()||!gesture())return;
        // Opening a panel only warms the public key. A late response must
        // never replace feedback from the actual opt-in.
        await ready().catch(()=>{});return;
      }
      const retry=()=>{notice='retry';noticeScope=scope;noticeTestTag='';failure=undefined;update()};
      if(working||op!=='sync'&&!gesture()){
        if(op==='enable'&&!enabling)retry();else rejected();
        return;
      }
      const initial=read();
      if(op!=='allOff'&&initial&&!mine(initial)){if(op==='enable')update();else rejected();return}
      if(!initial&&op!=='enable'){rejected();return}
      let syncOk=false,syncFailure;
      working=true;
      if(op==='enable'){
        enabling=scope;
        asking=supported()&&Notification.permission==='default';
      }
      // A foreground reconciliation must not erase the result of an explicit
      // test, particularly a limit or provider failure the user needs to read.
      if(op!=='sync'){notice='';noticeScope=scope;noticeTestTag='';failure=undefined;failedOp=''}
      update();
      try{
        // Ask for permission in the original tap, before awaiting a cross-tab lock.
        if(op==='enable'){
          if(!supported()){notice='error';return}
          if(Notification.permission==='denied'){notice='permission';return}
          if(asking){
            const decision=await nativeStep(Notification.requestPermission(),60000);
            if(!alive()||stopped)return;
            if(decision!=='granted'){notice=decision==='denied'?'permission':'dismissed';return}
            asking=false;update();
          }
        }
        await serial(async()=>{
          const s=read();
          if(!alive()||stopped||!same(s,initial))return;
          // Unlike explicit device-wide recovery, migration can only remove
          // the active profile's own subscription, including under the lock.
          if(op==='retire'&&!mine(s))return;
          if(op==='allOff'||op==='retire'||op==='disable'&&s.enabled.length===1&&s.enabled.includes(scope)){
            await turnOff(s);return;
          }
          if(op==='test'||op==='delayedTest'){
            if(Notification.permission!=='granted'){if(await turnOff(s))notice='permission';return}
            const reg=await registration();
            const sub=await nativeStep(reg.pushManager.getSubscription());
            if(!alive()||stopped||!same(read(),s))return;
            if(!sub||sub.endpoint!==s.endpoint){if(await turnOff(s))notice='expired';return}
            clearTimeout(testTimer);
            saveTest(s,null);
            const pending={scope,receipts:new Set()};
            pending.done=new Promise(resolve=>{pending.resolve=resolve});
            inFlightTest=pending;initiatedTag='';previewedTag='';
            try{
              const result=await call({op:'test',scope,token:s.token,endpoint:s.endpoint,...(op==='delayedTest'?{delay:15}:{})});
              if(alive()&&!stopped&&same(read(),s)){
                notice=result.delayed===true?'queued':'sent';
                if(validTag(result.tag)){
                  const current=read();
                  saveTest(current,{scope,tag:result.tag,state:notice,created:Date.now(),checks:0,delayed:result.delayed===true});
                  noticeTestTag=initiatedTag=result.tag;
                }
              }
            }catch(e){
              if(!alive()||stopped||!same(read(),s))return;
              if(e.status!==404&&e.status!==410)throw e;
              // The service confirmed this registration is gone. Retire it,
              // then require a new explicit opt-in; never resend the test.
              if(!await turnOff(s,true)||!alive()||stopped)return;
              prepared=null;
              notice='expired';failure=publicFailure(e);
            }finally{if(inFlightTest===pending)inFlightTest=null;pending.resolve()}
            return;
          }
          if(Notification.permission!=='granted'){await turnOff(s);notice='permission';return}
          const enabled=new Set(s?.enabled||[]);
          if(op==='enable')enabled.add(scope);
          if(op==='disable')enabled.delete(scope);
          const settings={guest:!login,lang:typeof req.lang==='string'&&Object.hasOwn(window.codexAlertWords,req.lang)?req.lang:'en',
            hidden:enabled.has('bounties')?list(req.hidden).filter(id=>/^[zchevdnt]$/.test(id)):[],filters:{}};
          for(const name of enabled){
            if(!Array.isArray(req.filters?.[name]))return;
            settings.filters[name]=sanitize(name,req.filters[name]);
          }
          const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(settings)));
          const signature=btoa(String.fromCharCode(...new Uint8Array(digest)));
          const reg=await registration();
          let sub=await nativeStep(reg.pushManager.getSubscription());
          if(op==='sync'&&!sub){await turnOff(s);notice='expired';return}
          // Refresh legacy registrations once, even if their filter digest matches.
          if(op==='sync'&&!Object.hasOwn(s,'quiet')&&!s.unconfirmed&&s.signature===signature&&s.endpoint===sub.endpoint&&Date.now()-s.updated<7*86400000){syncOk=true;return}
          if(!sub){
            const p=await ready();
            if(stopped||!alive()||!same(read(),s))return;
            sub=await nativeStep(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:p.applicationServerKey}));
          }
          const record={owner,token:s?.token||token(),endpoint:sub.endpoint,enabled:[...enabled],signature,updated:Date.now(),
            ...(testOf(s)&&s.endpoint===sub.endpoint?{test:s.test}:{})};
          const before=read();
          if(!alive()||stopped||!same(before,s)||before?.pending)return;
          // A keepalive write can land after this page closes or its reply is
          // lost. Until the server confirms, even a return to the last saved
          // selection must reconcile instead of trusting the old signature.
          // Persist the current native endpoint before sending so a concurrent
          // logout can retire a renewal even if this page never gets a reply.
          const saving=s?{...before,endpoint:record.endpoint,unconfirmed:true}:{...record,pending:true,enrolling:true};
          if(s&&s.endpoint!==record.endpoint)delete saving.test;
          localStorage.setItem(key,JSON.stringify(saving));
          try{
            // Older Workers require these fields. Never send the device's time zone.
            await call({op:'save',token:record.token,endpoint:sub.endpoint,keys:sub.toJSON().keys,...settings,zone:'UTC',quiet:[0,0]});
            // Abandon an interrupted first opt-in. A frame remount, pagehide
            // or canceled sign-out can also end the host of an existing save.
            // Keep that acknowledgement only for the same active enrollment.
            if(!s&&(stopped||!alive())){await turnOff(record);return}
            // A real receipt can arrive while this settings save is in flight.
            // Keep the newest local result belonging to the same enrollment.
            const current=read();
            if(!same(current,record))return;
            if(s?current.pending||!current.unconfirmed:!current.enrolling)return;
            delete record.test;
            if(testOf(current)&&enabled.has(current.test.scope))record.test=current.test;
            localStorage.setItem(key,JSON.stringify(record));
            syncOk=true;
          }catch(e){
            if(!s)await turnOff(record).catch(()=>{});
            throw e;
          }
        });
      }catch(e){
        // Filter acknowledgements are independent of explicit test outcomes.
        // Only fixed diagnostics cross to the calculator, never raw errors.
        if(op==='sync'&&syncId)syncFailure=publicFailure(e);
        else{
          failedOp=op;noticeScope=scope;noticeTestTag='';failed(e);
          if(op==='enable'&&(e.name==='TimeoutError'||e.name==='NotAllowedError'&&Notification.permission==='granted'))notice='retry';
        }
      }
      finally{
        if(op==='enable'){
          enabling='';asking=false;
          if(!syncOk&&!notice)notice='retry';
        }
        working=false;
        if(syncId)syncResult={id:syncId,ok:syncOk,...(syncFailure?{failure:syncFailure}:{})};
        if(op==='sync'&&syncOk&&failedOp==='sync'){notice='';failure=undefined;failedOp=''}
        update();scheduleTest();
      }
    }
    const needsCleanup=s=>s?.pending||mine(s)&&supported()&&Notification.permission==='denied';
    function cleanup(){
      if(stopped||!alive())return;
      const s=read();
      if(needsCleanup(s))void serial(()=>{
        // A new enrollment temporarily shares the opt-out recovery marker.
        // It can finish while an online event waits for the same device lock.
        const current=read();
        if(!stopped&&alive()&&same(current,s)&&needsCleanup(current))return turnOff(current);
      }).catch(()=>{}).finally(()=>update());
    }
    window.addEventListener('online',cleanup);
    window.addEventListener('pageshow',visible);
    window.addEventListener('focus',visible);
    document.addEventListener('visibilitychange',visible);
    queueMicrotask(cleanup);
    queueMicrotask(scheduleTest);
    return {handle,snapshot,receipt,storageKey:key,stop(){
      stopped=true;clearTimeout(testTimer);window.removeEventListener('online',cleanup);
      window.removeEventListener('pageshow',visible);window.removeEventListener('focus',visible);
      document.removeEventListener('visibilitychange',visible);
    }};
  }
  async function logout(login){
    const s=read();
    if(!s||!login||login==='guest'||s.owner!==login)return;
    // The signed-in shell may navigate away after 1.5 seconds while another
    // tab still holds the device lock. Let the next visit finish removal.
    try{markRemoval(s)}catch{} // Retry storage inside turnOff under the lock.
    await serial(()=>{
      // A save ahead of logout can renew the endpoint. Only follow a renewal
      // of the same session's device token, never a replacement enrollment.
      const current=read();
      if(current?.owner===login&&current.token===s.token)return turnOff(current);
    }).catch(()=>{});
  }
  window.codexPush={host,logout,sanitize,names,errorDetail,limitMessage};
})();
