// Packaged only on the old site. No account lookup, new
// subscription, or notification permission request is needed to opt out.
(()=>{
  'use strict';
  const root=document.documentElement;
  if(window!==top||location.href!==new URL('stop-alerts.html',root.dataset.oldSite).href)return;
  const key='codex-mission-push-v1';
  const desktop=/^codex-desktop-v1-(?:guest|codex-alerts-[0-9a-f]{64})-(?:arbitrations|fissures|bounties)$/;
  function switches(){
    const enabled=[];
    for(let i=0;i<localStorage.length;i++){
      const name=localStorage.key(i);
      if(desktop.test(name)&&localStorage.getItem(name)==='1')enabled.push(name);
    }
    return enabled;
  }
  const page={
  "ko": "이전 사이트 알림|이 브라우저에 활성화된 이전 사이트 알림이 없습니다.|이전 사이트 알림을 확인하려면 이 브라우저에서 사이트 저장 공간을 허용하세요.",
  "tr": "Eski site uyarıları|Bu tarayıcıda etkin eski uyarı yok.|Eski uyarıları kontrol etmek için bu tarayıcıda site verilerinin depolanmasına izin verin.",
  "uk": "Сповіщення старого сайту|У цьому браузері старі сповіщення не ввімкнено.|Дозвольте зберігання даних сайту в цьому браузері, щоб перевірити старі сповіщення.",
  "th": "การแจ้งเตือนจากเว็บเดิม|เบราว์เซอร์นี้ไม่ได้เปิดการแจ้งเตือนจากเว็บเดิมไว้|อนุญาตให้เว็บไซต์จัดเก็บข้อมูลในเบราว์เซอร์นี้เพื่อตรวจสอบการแจ้งเตือนจากเว็บเดิม",
  "zh-Hant": "舊站通知|此瀏覽器未啟用舊站通知。|請允許這個瀏覽器儲存網站資料，才能檢查舊網站的通知。",

    en:'Old site alerts|No old alerts are enabled in this browser.|Allow site storage in this browser to check for old alerts.',
    es:'Alertas del sitio anterior|No hay alertas del sitio anterior activadas en este navegador.|Permite el almacenamiento del sitio en este navegador para comprobar las alertas anteriores.',
    pt:'Alertas do site antigo|Nenhum alerta do site antigo está ativo neste navegador.|Permita o armazenamento de dados do site neste navegador para verificar os alertas antigos.',
    fr:'Alertes de l’ancien site|Aucune alerte de l’ancien site n’est activée dans ce navigateur.|Autorisez le stockage des données du site dans ce navigateur pour vérifier les anciennes alertes.',
    ru:'Уведомления старого сайта|В этом браузере нет активных уведомлений старого сайта.|Разрешите браузеру сохранять данные сайта для проверки старых уведомлений.',
    de:'Hinweise der alten Website|In diesem Browser sind keine Hinweise der alten Website aktiviert.|Erlaube das Speichern von Websitedaten im Browser, um alte Hinweise zu prüfen.',
    it:'Avvisi del vecchio sito|Non ci sono avvisi del vecchio sito attivi in questo browser.|Consenti al sito di memorizzare dati nel browser per verificare i vecchi avvisi.',
    pl:'Alerty starej strony|W tej przeglądarce nie włączono alertów starej strony.|Zezwól witrynie na zapisywanie danych w przeglądarce, aby sprawdzić stare alerty.',
    zh:'旧站通知|此浏览器未启用旧站通知。|请允许此浏览器存储网站数据，以检查旧站通知。',
    ja:'旧サイトの通知|このブラウザでは旧サイトの通知は有効になっていません。|通知の設定を確認するには、ブラウザでサイトデータの保存を許可してください。',
    ar:'تنبيهات الموقع القديم|لا توجد تنبيهات مفعّلة للموقع القديم في هذا المتصفح.|اسمح بتخزين بيانات الموقع في هذا المتصفح للتحقق من التنبيهات القديمة.'
  };
  let preference;
  try{preference=localStorage.getItem('riven-language-preference')}catch{}
  root.lang=[preference,...(navigator.languages||[]),navigator.language,'en'].filter(Boolean)
    .map(value=>{
      const [base,variant]=String(value).toLowerCase().split(/[-_]/);
      return base==='zh'&&['hant','tw','hk','mo'].includes(variant)?'zh-Hant':base;
    }).find(code=>Object.hasOwn(page,code));
  root.dir=root.lang==='ar'?'rtl':'ltr';
  const [title,none,blocked]=page[root.lang].split('|');
  document.title=document.querySelector('h1').textContent=title;
  const status=document.getElementById('legacy-status');
  try{
    if(!localStorage.getItem(key)&&!switches().length){
      status.dataset.state='none';status.textContent=none;return;
    }
  }catch{status.dataset.state='blocked';status.textContent=blocked;return}
  const labels={
  "ko": "이 브라우저에서 이전 사이트의 모든 프로필에 대한 데스크톱 및 푸시 알림을 끕니다. 저장 데이터와 Unified Tools 알림은 그대로 유지됩니다.|이전 알림 끄기|이전 알림 끄는 중…|이 기기에서 이전 알림을 껐습니다.|해제 여부를 확인하지 못했습니다. 이전 사이트의 다른 탭을 닫고 다시 연결한 뒤 시도하세요.",
  "tr": "Bu işlem, bu tarayıcıda eski siteye ait tüm profillerin masaüstü ve anlık bildirimlerini kapatır. Kayıtlarınız ve Unified Tools uyarılarınız değişmez.|Eski uyarıları durdur|Eski uyarılar durduruluyor…|Eski uyarılar bu cihazda kapalı.|Kaldırma doğrulanamadı. Eski sitenin diğer sekmelerini kapatın, yeniden bağlanıp tekrar deneyin.",
  "uk": "Це вимкне сповіщення на робочому столі та пуш-сповіщення всіх профілів старого сайту в цьому браузері. Ваші збережені дані та сповіщення Unified Tools не зміняться.|Вимкнути старі сповіщення|Вимкнення старих сповіщень…|Старі сповіщення на цьому пристрої вимкнено.|Не вдалося підтвердити видалення. Закрийте інші вкладки старого сайту, відновіть з’єднання й повторіть спробу.",
  "th": "ปิดการแจ้งเตือนทั้งบนเดสก์ท็อปและแบบพุชของทุกโปรไฟล์บนเว็บเดิมในเบราว์เซอร์นี้ ข้อมูลบันทึกและการแจ้งเตือนของ Unified Tools จะคงเดิม|หยุดการแจ้งเตือนเก่า|กำลังหยุดการแจ้งเตือนเก่า…|ปิดการแจ้งเตือนเก่าบนอุปกรณ์นี้แล้ว|ยืนยันการนำออกไม่ได้ ปิดแท็บอื่นของเว็บเดิม เชื่อมต่อใหม่แล้วลองอีกครั้ง",
  "zh-Hant": "關閉這個瀏覽器中舊網站所有設定檔的桌面通知和推播通知。你的存檔與 Unified Tools 的通知不受影響。|關閉舊站通知|正在關閉舊站通知…|此裝置已關閉舊站通知。|無法確認是否已關閉。請關閉舊站的其他分頁，重新連網後再試。",

    en:'This turns off desktop and push notifications for all profiles on the old site in this browser. Your saves and Unified Tools alerts stay unchanged.|Stop old alerts|Stopping old alerts…|Old alerts are off on this device.|Could not confirm removal. Close other tabs of the old site, reconnect and try again.',
    es:'Esto desactiva las notificaciones de escritorio y push de todos los perfiles del sitio anterior en este navegador. Tus datos y alertas de Unified Tools no cambian.|Desactivar alertas anteriores|Desactivando alertas…|Las alertas del sitio anterior están desactivadas en este dispositivo.|No se pudo confirmar la desactivación. Cierra las demás pestañas del sitio anterior, vuelve a conectarte e inténtalo de nuevo.',
    pt:'Isso desativa as notificações na área de trabalho e push de todos os perfis do site antigo neste navegador. Seus dados e alertas do Unified Tools não mudam.|Desativar alertas antigos|Desativando alertas…|Os alertas do site antigo estão desativados neste dispositivo.|Não foi possível confirmar a desativação. Feche as outras abas do site antigo, reconecte-se e tente novamente.',
    fr:'Cette action désactive les notifications de bureau et push de tous les profils de l’ancien site dans ce navigateur. Vos sauvegardes et vos alertes Unified Tools restent intactes.|Désactiver les anciennes alertes|Désactivation en cours…|Les alertes de l’ancien site sont désactivées sur cet appareil.|Désactivation non confirmée. Fermez les autres onglets de l’ancien site, reconnectez-vous et réessayez.',
    ru:'Отключает уведомления на рабочем столе и push-уведомления для всех профилей старого сайта в этом браузере. Сохранения и уведомления Unified Tools не изменятся.|Отключить старые уведомления|Отключаем уведомления…|Уведомления старого сайта отключены на этом устройстве.|Не удалось подтвердить отключение. Закройте другие вкладки старого сайта, подключитесь к сети и повторите попытку.',
    de:'Deaktiviert Desktop- und Push-Benachrichtigungen für alle Profile der alten Website in diesem Browser. Deine Spielstände und Hinweise von Unified Tools bleiben erhalten.|Alte Hinweise deaktivieren|Hinweise werden deaktiviert…|Hinweise der alten Website sind auf diesem Gerät deaktiviert.|Die Deaktivierung konnte nicht bestätigt werden. Schließe andere Tabs der alten Website, stelle die Verbindung wieder her und versuche es erneut.',
    it:'Disattiva le notifiche desktop e push per tutti i profili del vecchio sito in questo browser. I salvataggi e gli avvisi di Unified Tools rimangono invariati.|Disattiva i vecchi avvisi|Disattivazione in corso…|Gli avvisi del vecchio sito sono disattivati su questo dispositivo.|Disattivazione non confermata. Chiudi le altre schede del vecchio sito, riconnettiti e riprova.',
    pl:'Wyłącza powiadomienia na pulpicie i push dla wszystkich profili starej strony w tej przeglądarce. Zapisy i alerty Unified Tools pozostaną bez zmian.|Wyłącz stare alerty|Wyłączanie alertów…|Alerty starej strony są wyłączone na tym urządzeniu.|Nie udało się potwierdzić wyłączenia. Zamknij pozostałe karty starej strony, połącz się ponownie i spróbuj jeszcze raz.',
    zh:'关闭此浏览器中旧站所有个人资料的桌面通知和推送通知。存档和 Unified Tools 的通知不受影响。|关闭旧站通知|正在关闭旧站通知…|此设备已关闭旧站通知。|无法确认是否已关闭。请关闭旧站的其他标签页，重新联网后再试。',
    ja:'このブラウザで旧サイトの全プロフィールのデスクトップ通知とプッシュ通知を無効にします。セーブデータと Unified Tools の通知には影響しません。|旧サイトの通知を停止|通知を停止しています…|この端末で旧サイトの通知を停止しました。|停止を確認できませんでした。旧サイトの他のタブを閉じ、ネットワークに再接続してからもう一度お試しください。',
    ar:'سيتم إيقاف إشعارات سطح المكتب والإشعارات الفورية لكل ملفات الموقع القديم في هذا المتصفح. ستبقى بياناتك المحفوظة وتنبيهات Unified Tools كما هي.|إيقاف تنبيهات الموقع القديم|جارٍ إيقاف التنبيهات…|توقفت تنبيهات الموقع القديم على هذا الجهاز.|تعذر تأكيد الإيقاف. أغلق علامات التبويب الأخرى للموقع القديم وأعد الاتصال ثم حاول مجدداً.'
  };
  const [hint,label,working,stopped,failed]=(labels[root.lang]||labels.en).split('|');
  const text=document.getElementById('legacy-hint'),button=document.getElementById('legacy-stop');
  text.textContent=hint;button.textContent=label;
  text.hidden=button.hidden=false;
  async function retire(saved){
    if(localStorage.getItem(key)!==saved)throw Error();
    for(const name of switches())localStorage.removeItem(name);
    if(!saved)return;
    const {token,endpoint,owner,expired}=JSON.parse(saved);
    if(typeof token!=='string'||!/^[\w-]{43}$/.test(token)||typeof endpoint!=='string'||
      endpoint.length>2048||!endpoint.startsWith('https://')||typeof owner!=='string')throw Error();
    // Use the same pending marker and device lock as the last calculator.
    // Old open tabs must not resync a subscription while removal is pending.
    const pending=JSON.stringify({token,endpoint,owner,pending:true,...(expired===true?{expired:true}:{})});
    localStorage.setItem(key,pending);
    const current=()=>localStorage.getItem(key)===pending;
    const deadline=AbortSignal.timeout(12000);
    async function unsubscribe(){
      const reg=await navigator.serviceWorker?.getRegistration();
      if(!reg||reg.scope!==new URL('./',location.href).href)return;
      const sub=await reg.pushManager?.getSubscription();
      if(deadline.aborted||!current()||sub?.endpoint!==endpoint)return;
      if(!await sub.unsubscribe()&&(await reg.pushManager.getSubscription())?.endpoint===endpoint)throw Error();
    }
    async function remove(){
      if(expired===true)return;
      const response=await fetch('https://codex-alerts.unified-codex.workers.dev/v1',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'off',token,endpoint}),
        cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',keepalive:true,signal:deadline
      });
      if(!response.ok||(await response.json())?.ok!==true)throw Error();
    }
    const results=await Promise.race([Promise.allSettled([unsubscribe(),remove()]),
      new Promise((_,reject)=>deadline.addEventListener('abort',()=>reject(Error()),{once:true}))]);
    if(!current()||results.some(r=>r.status==='rejected'))throw Error();
    localStorage.removeItem(key);
  }
  button.onclick=async event=>{
    if(!event.isTrusted||button.disabled)return;
    button.disabled=true;button.textContent=working;
    status.dataset.state='working';status.textContent='';
    try{
      const saved=localStorage.getItem(key);
      if(navigator.locks)await navigator.locks.request(key,{ifAvailable:true},lock=>{
        if(!lock)throw Error();
        return retire(saved);
      });
      else await retire(saved);
      if(localStorage.getItem(key)||switches().length)throw Error();
      text.hidden=button.hidden=true;
      status.textContent=stopped;status.dataset.state='stopped';
    }catch{
      button.textContent=label;button.disabled=false;
      status.textContent=failed;status.dataset.state='failed';
    }
  };
})();
