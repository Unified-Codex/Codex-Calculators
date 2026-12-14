// Only the calculator renders controls. The same channel works in the isolated account frame.
(()=>{
  const labels={
    en:'Alerts while closed|Send favorite mission alerts to this device even when Codex Calcs is closed. This shares alert filters and a private push subscription with the alert service.|Enable on this device|Disable for this tracker|Quiet hours on this device|Stop all push alerts|Test sent. Check your notifications.|Try again in a minute. Delivery is limited.|Open from the Home Screen on iPhone or iPad. This browser may not support push.|Another profile uses push on this device. Stop it before switching.|Reconnect to finish turning off push.|Star a mission to receive alerts.|On',
    es:'Alertas con la web cerrada|Recibe avisos de misiones favoritas aunque cierres Codex Calcs. Se comparten filtros y una suscripción privada con el servicio.|Activar en este dispositivo|Desactivar para este rastreador|Horario de silencio del dispositivo|Detener todas las alertas push|Prueba enviada. Revisa tus notificaciones.|Límite alcanzado. Inténtalo en un minuto.|En iPhone o iPad abre desde la pantalla de inicio. Este navegador podría no admitir push.|Otro perfil usa push. Desactívalo para cambiar.|Reconéctate para desactivar push.|Marca una misión favorita para recibir avisos.|Activo',
    pt:'Alertas com o site fechado|Receba avisos das missões favoritas mesmo com o site fechado. Os filtros e uma assinatura privada são enviados ao serviço.|Ativar neste dispositivo|Desativar neste rastreador|Horário de silêncio do dispositivo|Parar todos os alertas push|Teste enviado. Confira as notificações.|Limite atingido. Tente em um minuto.|No iPhone ou iPad, abra pela tela inicial. O navegador pode não aceitar push.|Outro perfil usa push. Desative antes de trocar.|Reconecte para terminar de desativar.|Marque uma missão favorita para receber alertas.|Ativo',
    fr:'Alertes site fermé|Recevez les alertes des missions favorites même après fermeture. Le service reçoit vos filtres et un abonnement privé.|Activer sur cet appareil|Désactiver pour ce suivi|Heures silencieuses sur cet appareil|Arrêter toutes les alertes push|Test envoyé. Consultez vos notifications.|Limite atteinte. Réessayez dans une minute.|Sur iPhone ou iPad, ouvrez depuis l’écran d’accueil. Ce navigateur peut ne pas gérer les notifications push.|Un autre profil utilise le push. Désactivez-le avant de changer.|Reconnectez-vous pour terminer la désactivation.|Ajoutez une mission aux favoris pour recevoir des alertes.|Actif',
    ru:'Оповещения при закрытом сайте|Получайте уведомления об избранных миссиях даже при закрытом сайте. Сервис получит фильтры и приватную подписку.|Включить на этом устройстве|Отключить для этого трекера|Тихие часы устройства|Отключить все push-уведомления|Тест отправлен. Проверьте уведомления.|Достигнут лимит. Повторите через минуту.|На iPhone и iPad откройте с экрана «Домой». Браузер может не поддерживать push.|Push включён в другом профиле. Сначала отключите его.|Подключитесь к сети для отключения.|Добавьте миссию в избранное для оповещений.|Вкл.',
    de:'Hinweise bei geschlossener Seite|Erhalte Hinweise zu Favoriten auch bei geschlossener Seite. Der Dienst erhält deine Filter und ein privates Push-Abo.|Auf diesem Gerät aktivieren|Für diesen Tracker deaktivieren|Ruhezeit auf diesem Gerät|Alle Push-Hinweise beenden|Test gesendet. Prüfe die Mitteilungen.|Limit erreicht. Versuche es in einer Minute erneut.|Auf iPhone oder iPad vom Home-Bildschirm öffnen. Dieser Browser unterstützt Push eventuell nicht.|Ein anderes Profil nutzt Push. Vor dem Wechsel deaktivieren.|Zum Abschalten erneut verbinden.|Markiere eine Mission als Favorit, um Hinweise zu erhalten.|Aktiv',
    it:'Avvisi a sito chiuso|Ricevi avvisi per le missioni preferite anche a sito chiuso. Il servizio riceve i filtri e una sottoscrizione privata.|Attiva su questo dispositivo|Disattiva per questo tracker|Orario silenzioso del dispositivo|Ferma tutti gli avvisi push|Test inviato. Controlla le notifiche.|Limite raggiunto. Riprova tra un minuto.|Su iPhone o iPad apri dalla schermata Home. Il browser potrebbe non supportare il push.|Un altro profilo usa il push. Disattivalo prima di cambiare.|Riconnettiti per completare la disattivazione.|Aggiungi una missione ai preferiti per gli avvisi.|Attivo',
    pl:'Alerty po zamknięciu strony|Otrzymuj alerty ulubionych misji po zamknięciu strony. Usługa otrzyma filtry i prywatną subskrypcję.|Włącz na tym urządzeniu|Wyłącz dla tego narzędzia|Godziny ciszy na urządzeniu|Wyłącz wszystkie alerty push|Wysłano test. Sprawdź powiadomienia.|Osiągnięto limit. Spróbuj za minutę.|Na iPhonie i iPadzie otwórz z ekranu początkowego. Ta przeglądarka może nie obsługiwać push.|Inny profil używa push. Wyłącz je przed zmianą.|Połącz się z siecią, aby dokończyć wyłączanie.|Oznacz misję jako ulubioną, aby otrzymywać alerty.|Wł.',
    zh:'关闭网站后仍接收提醒|关闭网站后也能收到收藏任务提醒。提醒服务将收到筛选条件和专属推送订阅。|在此设备启用|对此工具停用|此设备免打扰时段|停止全部推送|测试已发送，请查看通知。|已达上限，请在一分钟后重试。|在 iPhone 或 iPad 上请从主屏幕打开。此浏览器可能不支持推送。|其他配置正在使用推送，请先停用。|重新联网以完成停用。|收藏任务即可收到提醒。|已启用',
    ja:'サイトを閉じた後も通知|サイトを閉じてもお気に入りのミッションを通知します。通知条件と専用の購読情報をサービスに送信します。|この端末で有効にする|このツールで無効にする|この端末の通知停止時間|すべてのプッシュ通知を停止|テストを送信しました。通知を確認してください。|上限に達しました。1分後に再試行してください。|iPhone・iPadではホーム画面から開いてください。このブラウザは非対応の可能性があります。|別のプロフィールが使用中です。切り替える前に停止してください。|接続後に停止を完了します。|ミッションをお気に入りに登録すると通知されます。|有効',
    ar:'تنبيهات بعد إغلاق الموقع|تلقّ تنبيهات المهام المفضلة حتى بعد إغلاق الموقع. ستتلقى الخدمة عوامل التصفية واشتراكًا خاصًا بالإشعارات.|تفعيل على هذا الجهاز|إيقاف لهذا المتتبع|ساعات الهدوء على هذا الجهاز|إيقاف كل الإشعارات الفورية|تم إرسال الاختبار. تحقق من الإشعارات.|بلغت الحد. أعد المحاولة بعد دقيقة.|على iPhone وiPad افتح من الشاشة الرئيسية. قد لا يدعم المتصفح الإشعارات الفورية.|ملف آخر يستخدم الإشعارات. أوقفها قبل التبديل.|أعد الاتصال لإكمال الإيقاف.|أضف مهمة إلى المفضلة لتلقي التنبيهات.|مفعّل'
  };
  const {names,sanitize}=window.codexPush;
  const keys=['codex-fissure-favorites-v1','codex-bounties-v1','codex-arbitrations-v1','codex-bounties-v1-hidden'];
  const lang=()=>window.codexResolvedLanguage?.()||document.documentElement.lang;
  const get=k=>window.codexPreferences.readJSON(keys[k]);
  function favorites(scope){
    return sanitize(scope,scope==='arbitrations'?get(2)?.favorites:scope==='fissures'?get(0)?.nodes:get(1));
  }
  let state={},send,timer,dirty=false;
  function request(scope,op,quiet){
    const filters={};
    if(['enable','disable','quiet','sync'].includes(op)){
      for(const s of names)if(state.enabled?.includes(s)||scope===s&&op==='enable')filters[s]=favorites(s);
    }
    send({action:'push',scope,op,filters,hidden:filters.bounties?get(3):[],lang:lang(),quiet});
  }
  function changed(){
    clearTimeout(timer);
    if(!state.enabled?.length)return;
    dirty=true;
    timer=setTimeout(flush,800);
  }
  function flush(){
    if(!dirty||!state.enabled?.length||state.working||!window.codexPreferences)return;
    dirty=false;request(state.enabled[0],'sync');
  }
  window.addEventListener('storage',e=>{if(keys.includes(e.key)||!e.key)changed()});
  window.addEventListener('online',changed);
  document.addEventListener('codex-language-changed',changed);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  function receive(next,post){
    const before=state;
    state=next||{};send=post;
    if(!before.enabled&&state.enabled?.length)changed();
    if(before.working&&!state.working&&dirty)changed();
  }
  const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  function bind(box,scope){
    const panel=document.createElement('details');
    panel.className='desktop-alert mission-push';panel.dataset.localized='';panel.dataset.push=scope;
    box.after(panel);
    const make=(tag,parent=panel)=>{
      const el=document.createElement(tag);parent.append(el);
      if(tag==='button')el.type='button';
      return el;
    };
    const summary=make('summary'),hint=make('small'),row=make('div'),toggle=make('button',row),test=make('button',row);
    const times=make('div'),caption=make('span',times),from=make('input',times),dash=make('span',times),to=make('input',times);
    const stop=make('button'),status=make('small');
    from.type=to.type='time';dash.textContent='–';status.setAttribute('role','status');
    panel.ontoggle=()=>{if(panel.open&&state.supported&&!state.enabled?.length&&!state.other)request(scope,'ready')};
    toggle.onclick=()=>request(scope,state.enabled?.includes(scope)?'disable':'enable');
    test.onclick=()=>request(scope,'test');
    stop.onclick=()=>request(scope,'allOff');
    const setQuiet=()=>request(scope,'quiet',[from,to].map(el=>Math.floor(el.valueAsNumber/60000)||0));
    from.onchange=to.onchange=setQuiet;
    return (locale,words)=>{
      const t=(labels[locale]||labels.en).split('|'),on=state.enabled?.includes(scope);
      summary.textContent=t[0]+(on?' · '+t[12]:'');
      hint.textContent=state.pending?t[10]:state.other?t[9]:!state.supported?t[8]:t[1];
      toggle.textContent=on?t[3]:t[2];toggle.hidden=!state.supported||state.other||state.pending;
      test.textContent=words[1];test.hidden=times.hidden=!on;
      caption.textContent=t[4];stop.textContent=t[5];
      stop.hidden=!state.other&&!state.pending&&!state.enabled?.length;
      for(const el of [toggle,test,from,to,stop])el.disabled=!!state.working;
      for(const [i,el] of [from,to].entries()){
        el.setAttribute('aria-label',t[4]+' '+(i+1));
        if(document.activeElement!==el)el.value=clock(state.quiet?.[i]||0);
      }
      const message=state.noticeScope===scope&&({permission:words[2],sent:t[6],limit:t[7],error:words[10]})[state.notice];
      status.textContent=message||(on&&!favorites(scope).length?t[11]:'');
      status.hidden=!status.textContent;
    };
  }
  window.codexPushControls={changed,receive,bind};
})();
