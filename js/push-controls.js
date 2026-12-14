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
  const mobileLabels={
    en:'Mobile alert setup|iPhone or iPad: use Share → Add to Home Screen → Open as Web App (if offered). Launch Codex Calcs from that icon.|Android: use the browser menu to install the app or add it to your Home Screen, then open it.|Enable alerts and allow notifications. In phone settings, allow lock-screen alerts and Sounds if available. Check Focus, silent mode and volume. The phone chooses the background sound.|Lock-screen test (15 s)|Test queued. Lock your phone now; delivery is best effort after 15 seconds.',
    es:'Configurar alertas móviles|iPhone o iPad: Compartir → Añadir a pantalla de inicio → Abrir como app web (si aparece). Abre Codex Calcs desde el icono.|Android: instala la app o añádela a la pantalla de inicio desde el menú del navegador y ábrela.|Activa las alertas y permite las notificaciones. En Ajustes, permite avisos en pantalla bloqueada y sonidos si están disponibles. Comprueba Concentración, silencio y volumen. El teléfono elige el sonido.|Prueba con pantalla bloqueada (15 s)|Prueba programada. Bloquea el teléfono; se intentará entregar después de 15 segundos.',
    pt:'Configurar alertas móveis|iPhone ou iPad: Compartilhar → Adicionar à Tela de Início → Abrir como app web (se disponível). Abra Codex Calcs pelo ícone.|Android: instale o app ou adicione à tela inicial pelo menu do navegador e abra-o.|Ative os alertas e permita notificações. Nos ajustes, permita alertas na tela bloqueada e sons se disponíveis. Verifique Foco, modo silencioso e volume. O telefone escolhe o som.|Teste com tela bloqueada (15 s)|Teste agendado. Bloqueie o telefone; a entrega será tentada após 15 segundos.',
    fr:'Configurer les alertes mobiles|iPhone ou iPad : Partager → Sur l’écran d’accueil → Ouvrir comme app web (si proposé). Ouvrez Codex Calcs via l’icône.|Android : installez l’app ou ajoutez-la à l’écran d’accueil via le menu du navigateur, puis ouvrez-la.|Activez les alertes et autorisez les notifications. Dans Réglages, autorisez l’écran verrouillé et les sons si disponibles. Vérifiez Concentration, mode silencieux et volume. Le téléphone choisit le son.|Test écran verrouillé (15 s)|Test programmé. Verrouillez votre téléphone ; envoi prévu après 15 secondes.',
    ru:'Настройка мобильных оповещений|iPhone или iPad: Поделиться → На экран «Домой» → Открыть как веб-приложение (если доступно). Откройте Codex Calcs с иконки.|Android: установите приложение или добавьте его на главный экран через меню браузера, затем откройте.|Включите оповещения и разрешите уведомления. В настройках разрешите экран блокировки и звуки, если доступны. Проверьте фокусирование, беззвучный режим и громкость. Звук выбирает телефон.|Тест на экране блокировки (15 с)|Тест запланирован. Заблокируйте телефон; доставка ожидается после 15 секунд.',
    de:'Mobile Hinweise einrichten|iPhone oder iPad: Teilen → Zum Home-Bildschirm → Als Web-App öffnen (falls angeboten). Starte Codex Calcs über das Symbol.|Android: Installiere die App oder füge sie über das Browsermenü zum Startbildschirm hinzu und öffne sie.|Aktiviere Hinweise und erlaube Mitteilungen. Erlaube Sperrbildschirm und Töne, falls verfügbar. Prüfe Fokus, Lautlosmodus und Lautstärke. Das Telefon wählt den Ton.|Sperrbildschirm-Test (15 s)|Test eingeplant. Sperre dein Telefon; Zustellung nach 15 Sekunden ohne Garantie.',
    it:'Configura avvisi mobili|iPhone o iPad: Condividi → Aggiungi alla schermata Home → Apri come app web (se disponibile). Apri Codex Calcs dall’icona.|Android: installa l’app o aggiungila alla schermata Home dal menu del browser, poi aprila.|Attiva gli avvisi e consenti le notifiche. Nelle impostazioni consenti blocco schermo e suoni se disponibili. Verifica Full immersion, silenzioso e volume. Il telefono sceglie il suono.|Test schermo bloccato (15 s)|Test programmato. Blocca il telefono; consegna prevista dopo 15 secondi.',
    pl:'Skonfiguruj alerty mobilne|iPhone lub iPad: Udostępnij → Do ekranu początkowego → Otwórz jako aplikację webową (jeśli dostępne). Otwórz Codex Calcs z ikony.|Android: zainstaluj aplikację lub dodaj ją do ekranu głównego z menu przeglądarki i otwórz.|Włącz alerty i zezwól na powiadomienia. W ustawieniach włącz ekran blokady i dźwięki, jeśli dostępne. Sprawdź tryb skupienia, ciszę i głośność. Telefon wybiera dźwięk.|Test ekranu blokady (15 s)|Test zaplanowany. Zablokuj telefon; dostarczenie po 15 sekundach nie jest gwarantowane.',
    zh:'移动提醒设置|iPhone 或 iPad：共享 → 添加到主屏幕 → 作为网页 App 打开（如有）。从图标打开 Codex Calcs。|Android：从浏览器菜单安装应用或添加到主屏幕，然后打开。|启用提醒并允许通知。在手机设置中允许锁屏通知及声音（如有）。检查专注模式、静音和音量。后台声音由手机选择。|锁屏测试（15 秒）|测试已排队。请锁屏；将在 15 秒后尽力发送。',
    ja:'モバイル通知の設定|iPhone・iPad：共有 → ホーム画面に追加 → Webアプリとして開く（表示される場合）。アイコンから Codex Calcs を開きます。|Android：ブラウザのメニューからアプリをインストールするかホーム画面に追加して開きます。|通知を有効にして許可します。端末の設定でロック画面とサウンド（利用可能な場合）を許可し、集中モード・消音・音量を確認してください。バックグラウンドの音は端末が選びます。|ロック画面テスト（15秒）|テストを予約しました。端末をロックしてください。15秒後の配信はベストエフォートです。',
    ar:'إعداد تنبيهات الهاتف|على iPhone أو iPad: مشاركة ← إضافة إلى الشاشة الرئيسية ← فتح كتطبيق ويب (إن توفر). افتح Codex Calcs من الأيقونة.|على Android: ثبّت التطبيق أو أضفه إلى الشاشة الرئيسية من قائمة المتصفح ثم افتحه.|فعّل التنبيهات واسمح بالإشعارات. اسمح بإشعارات شاشة القفل والأصوات إن توفرت. تحقق من التركيز والصامت ومستوى الصوت. يختار الهاتف صوت الخلفية.|اختبار شاشة القفل (15 ث)|تم جدولة الاختبار. اقفل الهاتف؛ ستتم محاولة الإرسال بعد 15 ثانية.'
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
    const summary=make('summary'),hint=make('small'),guide=make('details'),guideTitle=make('summary',guide);
    guide.className='mobile-alert-guide';
    const steps=make('ol',guide),install=make('li',steps),permission=make('li',steps);
    const row=make('div'),toggle=make('button',row),test=make('button',row),delayed=make('button',row);
    const times=make('div'),caption=make('span',times),from=make('input',times),dash=make('span',times),to=make('input',times);
    const stop=make('button'),status=make('small');
    from.type=to.type='time';dash.textContent='–';status.setAttribute('role','status');
    panel.ontoggle=()=>{if(panel.open&&state.supported&&!state.enabled?.length&&!state.other)request(scope,'ready')};
    toggle.onclick=()=>request(scope,state.enabled?.includes(scope)?'disable':'enable');
    test.onclick=()=>request(scope,'test');
    delayed.onclick=()=>request(scope,'delayedTest');
    stop.onclick=()=>request(scope,'allOff');
    const setQuiet=()=>request(scope,'quiet',[from,to].map(el=>Math.floor(el.valueAsNumber/60000)||0));
    from.onchange=to.onchange=setQuiet;
    return (locale,words)=>{
      const t=(labels[locale]||labels.en).split('|'),m=(mobileLabels[locale]||mobileLabels.en).split('|'),on=state.enabled?.includes(scope);
      guide.hidden=!state.mobile;guideTitle.textContent=m[0];install.textContent=m[state.ios?1:2];permission.textContent=m[3];
      if(state.ios&&!state.supported&&state.mobile&&!guide.dataset.opened){guide.open=true;guide.dataset.opened='1'}
      delayed.textContent=m[4];delayed.hidden=!on;
      summary.textContent=t[0]+(on?' · '+t[12]:'');
      hint.textContent=state.pending?t[10]:state.other?t[9]:!state.supported?t[8]:t[1];
      toggle.textContent=on?t[3]:t[2];toggle.hidden=!state.supported||state.other||state.pending;
      test.textContent=words[1];test.hidden=times.hidden=!on;
      caption.textContent=t[4];stop.textContent=t[5];
      stop.hidden=!state.other&&!state.pending&&!state.enabled?.length;
      for(const el of [toggle,test,delayed,from,to,stop])el.disabled=!!state.working;
      for(const [i,el] of [from,to].entries()){
        el.setAttribute('aria-label',t[4]+' '+(i+1));
        if(document.activeElement!==el)el.value=clock(state.quiet?.[i]||0);
      }
      const message=state.noticeScope===scope&&({permission:words[2],sent:t[6],queued:m[5],limit:t[7],error:words[10]})[state.notice];
      status.textContent=message||(on&&!favorites(scope).length?t[11]:'');
      status.hidden=!status.textContent;
    };
  }
  window.codexPushControls={changed,receive,bind};
})();
