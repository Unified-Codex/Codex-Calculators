// Guest browsing never starts a session or sends preferences to the account site.
(()=>{
  const labels={
    "en": "Account|Privacy Policy|Terms of Service|Accounts are optional|Every tool works as a guest. Sign in only if you want to sync settings, favorites and saved builds across devices.|For security, the synced site uses a different URL. Bookmark it after signing in. Your old bookmark opens the guest site, where changes stay in that browser.|On mobile, open the synced site and choose Add to Home Screen for a new web app shortcut.|Got it",
    "es": "Cuenta|Política de privacidad|Términos de servicio|La cuenta es opcional|Todas las herramientas funcionan como invitado. Inicia sesión solo si quieres sincronizar ajustes, favoritos y configuraciones guardadas entre dispositivos.|Por seguridad, el sitio sincronizado usa otra URL. Guárdala en favoritos al iniciar sesión. El marcador anterior abre el sitio de invitado, que solo guarda cambios en ese navegador.|En el móvil, abre el sitio sincronizado y elige Añadir a pantalla de inicio para crear un nuevo acceso directo a la aplicación web.|Entendido",
    "pt": "Conta|Política de privacidade|Termos de serviço|A conta é opcional|Todas as ferramentas funcionam como visitante. Entre apenas para sincronizar ajustes, favoritos e configurações salvas entre dispositivos.|Por segurança, o site sincronizado usa outra URL. Adicione-a aos favoritos após entrar. O favorito antigo abre o site de visitante, que salva alterações só nesse navegador.|No celular, abra o site sincronizado e escolha Adicionar à tela inicial para criar um novo atalho do aplicativo web.|Entendi",
    "fr": "Compte|Politique de confidentialité|Conditions d’utilisation|Le compte est facultatif|Tous les outils fonctionnent en mode invité. Connectez-vous uniquement pour synchroniser vos réglages, favoris et configurations entre appareils.|Pour votre sécurité, le site synchronisé utilise une autre URL. Ajoutez-la à vos favoris après la connexion. L’ancien favori ouvre le site invité, qui enregistre les changements dans ce navigateur uniquement.|Sur mobile, ouvrez le site synchronisé et choisissez Ajouter à l’écran d’accueil pour créer un nouveau raccourci vers l’application web.|Compris",
    "de": "Konto|Datenschutz|Nutzungsbedingungen|Ein Konto ist freiwillig|Alle Tools funktionieren als Gast. Melde dich nur an, wenn du Einstellungen, Favoriten und gespeicherte Builds auf deinen Geräten synchronisieren möchtest.|Zur Sicherheit hat die synchronisierte Seite eine eigene URL. Setze nach der Anmeldung ein neues Lesezeichen. Das alte öffnet die Gastseite, die Änderungen nur in diesem Browser speichert.|Öffne die synchronisierte Seite auf dem Handy und wähle „Zum Home-Bildschirm“, um eine neue Verknüpfung zur Web-App anzulegen.|Verstanden",
    "it": "Account|Informativa sulla privacy|Termini di servizio|L’account è facoltativo|Puoi usare ogni strumento come ospite. Accedi solo per sincronizzare impostazioni, preferiti e configurazioni salvate tra dispositivi.|Per sicurezza il sito sincronizzato ha un URL diverso. Aggiungilo ai preferiti dopo l’accesso. Il vecchio preferito apre il sito ospite, che salva le modifiche solo in quel browser.|Sul telefono apri il sito sincronizzato e scegli Aggiungi alla schermata Home per creare un nuovo collegamento all’app web.|Ho capito",
    "pl": "Konto|Polityka prywatności|Warunki korzystania|Konto jest opcjonalne|Wszystkie narzędzia działają w trybie gościa. Zaloguj się tylko po to, by synchronizować ustawienia, ulubione i zapisane konfiguracje między urządzeniami.|Dla bezpieczeństwa strona z synchronizacją ma inny adres URL. Po zalogowaniu dodaj ją do zakładek. Stara zakładka otwiera stronę gościa, która zapisuje zmiany tylko w tej przeglądarce.|Na telefonie otwórz stronę z synchronizacją i wybierz Dodaj do ekranu głównego, aby utworzyć nowy skrót do aplikacji internetowej.|Rozumiem",
    "ru": "Аккаунт|Политика конфиденциальности|Условия использования|Аккаунт необязателен|Все инструменты доступны гостям. Войдите только для синхронизации настроек, избранного и сохранённых сборок между устройствами.|В целях безопасности у сайта с синхронизацией другой URL. После входа сохраните его в закладках. Старая закладка открывает гостевой сайт, где изменения сохраняются только в этом браузере.|На телефоне откройте сайт с синхронизацией и выберите «На экран Домой», чтобы создать новый ярлык веб-приложения.|Понятно",
    "zh": "账户|隐私政策|服务条款|账户完全可选|访客可以使用所有工具。仅在需要跨设备同步设置、收藏和已保存的配装时登录。|为安全起见，同步版使用不同的网址。登录后请重新添加书签。旧书签会打开访客版，更改仅保存在当前浏览器中。|在手机上打开同步版，选择“添加到主屏幕”，创建新的网页应用快捷方式。|知道了",
    "ja": "アカウント|プライバシーポリシー|利用規約|アカウントは任意です|ゲストでも全機能を使えます。設定、お気に入り、保存したビルドを端末間で同期したい場合だけログインしてください。|セキュリティのため、同期版は別の URL を使います。ログイン後にブックマークし直してください。以前のブックマークはゲスト版を開き、変更はそのブラウザ内だけに保存されます。|スマホでも同期版を開き、「ホーム画面に追加」でウェブアプリの新しいショートカットを作成してください。|了解",
    "ar": "الحساب|سياسة الخصوصية|شروط الخدمة|الحساب اختياري|كل الأدوات متاحة للضيف. سجّل الدخول فقط لمزامنة الإعدادات والمفضلة والتجهيزات المحفوظة بين أجهزتك.|لأسباب أمنية تستخدم النسخة المتزامنة رابطًا مختلفًا. احفظه في المفضلة بعد تسجيل الدخول. الرابط القديم يفتح نسخة الضيف التي تحفظ التغييرات في هذا المتصفح فقط.|على الهاتف افتح النسخة المتزامنة واختر «إضافة إلى الشاشة الرئيسية» لإنشاء اختصار جديد لتطبيق الويب.|فهمت"
};
  const row=document.querySelector('#calculatorHome .calc-topline');
  if(!row)return;
  const base='https://codex-accounts.unified-codex.workers.dev/';
  function anchor(href){
    const a=document.createElement('a');
    a.href=base+href;
    a.rel='noreferrer noopener';
    a.dataset.localized='';
    return a;
  }
  const link=anchor(''),privacy=anchor('privacy.html'),terms=anchor('terms.html');
  link.id='accountLink';
  link.className='codex-sign-in';
  link.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></svg>';
  const name=document.createElement('span');
  link.append(name);
  row.querySelector('.tm').after(link);
  const legal=document.createElement('nav');
  legal.className='codex-policies';
  legal.append(privacy,terms);
  document.querySelector('#calculatorHome .ai-disclaimer-footer')?.after(legal);

  const key='codex-account-tip-v1';
  const tip=document.createElement('aside');
  tip.id='accountTip';
  tip.dataset.localized='';
  tip.setAttribute('aria-labelledby','accountTipTitle');
  tip.innerHTML='<strong id="accountTipTitle"></strong><p></p><p></p><p></p><button type="button" id="accountTipClose"></button>';
  function render(){
    const words=(labels[window.codexResolvedLanguage?.()]||labels.en).split('|');
    [name,privacy,terms,...tip.children].forEach((el,i)=>{el.textContent=words[i]});
    if(tip.isConnected)position();
  }
  render();
  document.addEventListener('codex-language-changed',render);

  try{if(localStorage.getItem(key))return}catch{return}
  const welcome=document.getElementById('shareWelcomeOverlay');
  const feedback=document.getElementById('feedbackDialog');
  const watch=new MutationObserver(show);
  for(const el of [welcome,feedback])if(el)watch.observe(el,{attributes:true,attributeFilter:['hidden']});
  function position(){
    const a=link.getBoundingClientRect();
    tip.style.setProperty('--pointer',(a.left+a.width/2-tip.getBoundingClientRect().left)+'px');
  }
  const resize=new ResizeObserver(position);
  function dismiss(restore){
    resize.disconnect();
    link.removeAttribute('aria-describedby');
    tip.remove();
    document.removeEventListener('keydown',escape);
    document.removeEventListener('click',outside,true);
    document.removeEventListener('calculator-view-change',onView);
    if(restore)link.focus({preventScroll:true});
  }
  function escape(e){if(e.key==='Escape')dismiss(true)}
  function outside(e){if(!tip.contains(e.target))dismiss(false)}
  function onView(){
    if(document.documentElement.dataset.calculatorView==='home')show();
    else if(tip.isConnected)dismiss(false);
  }
  function show(){
    if(tip.isConnected||document.documentElement.dataset.calculatorView!=='home'||
       (welcome&&!welcome.hidden)||(feedback&&!feedback.hidden)||!link.getClientRects().length)return;
    watch.disconnect();
    try{localStorage.setItem(key,'seen')}catch{return}
    link.after(tip);
    tip.lastElementChild.onclick=()=>dismiss(true);
    tip.setAttribute('role','dialog');
    tip.setAttribute('aria-modal','false');
    link.setAttribute('aria-describedby','accountTipTitle');
    position();
    for(const elem of [row,tip,link])resize.observe(elem);
    document.addEventListener('keydown',escape);
    document.addEventListener('click',outside,true);
  }
  document.addEventListener('calculator-view-change',onView);
  show();
})();
