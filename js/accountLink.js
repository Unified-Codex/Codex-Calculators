// Guest browsing never starts a session or sends preferences to the account site.
(()=>{
  const labels={
  "ko": "계정 없이도 이용 가능|로그인하면 기기 간에 설정, 즐겨찾기, 저장한 빌드가 동기화됩니다. 사용자 이름을 선택하면 친구를 추가하고 항목을 공유할 수 있습니다.|확인",
  "tr": "Hesap açmak isteğe bağlıdır|Ayarlarınızı, favorilerinizi ve kayıtlı dizilimlerinizi cihazlarınız arasında eşitlemek için giriş yapın. Arkadaş eklemek ve paylaşım yapmak için bir kullanıcı adı seçin.|Anladım",
  "uk": "Обліковий запис необов’язковий|Увійдіть, щоб синхронізувати налаштування, обране й збережені збірки на різних пристроях. Виберіть ім’я користувача, щоб додавати друзів і ділитися з ними.|Зрозуміло",
  "th": "ไม่จำเป็นต้องมีบัญชี|ลงชื่อเข้าใช้เพื่อซิงค์การตั้งค่า รายการโปรด และบิลด์ที่บันทึกไว้ระหว่างอุปกรณ์ เลือกชื่อผู้ใช้เพื่อเพิ่มเพื่อนและแชร์ให้กัน|เข้าใจแล้ว",
  "zh-Hant": "可自由選擇是否建立帳號|登入後即可在不同裝置同步設定、收藏和已儲存的配裝。設定使用者名稱後，就能加入好友並分享內容。|知道了",

    "en": "Accounts are optional|Sign in to sync settings, favorites and saved builds across devices. Choose a username to add friends and share with them.|Got it",
    "es": "La cuenta es opcional|Inicia sesión para sincronizar ajustes, favoritos y configuraciones guardadas entre dispositivos. Elige un nombre de usuario para añadir amigos y compartir con ellos.|Entendido",
    "pt": "A conta é opcional|Entre para sincronizar ajustes, favoritos e configurações salvas entre dispositivos. Escolha um nome de usuário para adicionar amigos e compartilhar itens com eles.|Entendi",
    "fr": "Le compte est facultatif|Connectez-vous pour synchroniser vos réglages, favoris et configurations enregistrées entre vos appareils. Choisissez un nom d’utilisateur pour ajouter des amis et partager vos configurations avec eux.|Compris",
    "de": "Ein Konto ist freiwillig|Melde dich an, um Einstellungen, Favoriten und gespeicherte Builds auf deinen Geräten zu synchronisieren. Wähle einen Benutzernamen, um Freunde hinzuzufügen und Inhalte mit ihnen zu teilen.|Verstanden",
    "it": "L’account è facoltativo|Accedi per sincronizzare impostazioni, preferiti e configurazioni salvate tra dispositivi. Scegli un nome utente per aggiungere amici e condividere contenuti con loro.|Ho capito",
    "pl": "Konto jest opcjonalne|Zaloguj się, aby synchronizować ustawienia, ulubione i zapisane konfiguracje między urządzeniami. Wybierz nazwę użytkownika, aby dodawać znajomych i udostępniać im konfiguracje.|Rozumiem",
    "ru": "Аккаунт необязателен|Войдите, чтобы синхронизировать настройки, избранное и сохранённые сборки между устройствами. Выберите имя пользователя, чтобы добавлять друзей и делиться с ними сборками.|Понятно",
    "zh": "账户完全可选|登录后即可跨设备同步设置、收藏和已保存的配装。选择用户名后，就能添加好友并与他们分享内容。|知道了",
    "ja": "アカウントは任意です|ログインすると設定、お気に入り、保存したビルドを端末間で同期できます。ユーザー名を決めると、フレンドを追加してビルドなどを共有できます。|了解",
    "ar": "الحساب اختياري|سجّل الدخول لمزامنة الإعدادات والمفضلة والتجهيزات المحفوظة بين أجهزتك. اختر اسم مستخدم لإضافة أصدقاء ومشاركة المحتوى معهم.|فهمت"
};
  const row=document.querySelector('#calculatorHome .calc-topline');
  if(!row)return;
  if(window.codexMemory){
    // Signed-in users open the same menu from the account shell.
    document.getElementById('disclaimersOpen').remove();
    document.getElementById('legalDialogs').remove();
    return;
  }
  const words=()=>(labels[window.codexResolvedLanguage?.()]||labels.en).split('|');
  const link=document.createElement('a');
  link.href='?account=1';
  link.rel='noreferrer noopener';
  link.dataset.localized='';
  link.id='accountLink';
  link.className='codex-sign-in';
  link.append(document.getElementById('accountControls').content.querySelector('#openInbox svg').cloneNode(true));
  const name=document.createElement('span');
  link.append(name);
  row.querySelector('.tm').after(link);
  const key='codex-account-tip-v1';
  const tip=document.createElement('aside');
  tip.id='accountTip';
  tip.dataset.localized='';
  tip.setAttribute('aria-labelledby','accountTipTitle');
  tip.innerHTML='<strong id="accountTipTitle"></strong><p></p><button type="button" id="accountTipClose"></button>';
  function render(){
    const text=words();
    name.textContent=window.rivenLongTranslate('Account & Friends');
    [...tip.children].forEach((el,i)=>{el.textContent=text[i]});
    if(tip.isConnected)position();
  }
  render();
  document.addEventListener('codex-language-changed',render);

  if(!window.codexFirstVisit)return;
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
    if(window.codexFirstVisit)document.dispatchEvent(new Event('codex-account-tip-closed'));
  }
  function escape(e){if(e.key==='Escape')dismiss(true)}
  function outside(e){if(!tip.contains(e.target))dismiss(false)}
  function onView(){
    if(document.documentElement.dataset.calculatorView==='home')show();
    else if(tip.isConnected)dismiss(false);
  }
  function show(){
    if(!window.codexFirstVisit||tip.isConnected||document.documentElement.dataset.calculatorView!=='home'||
       (welcome&&!welcome.hidden)||(feedback&&!feedback.hidden)||!link.getClientRects().length)return;
    watch.disconnect();
    window.codexPreferences.write(key,'seen');
    link.after(tip);
    tip.lastElementChild.onclick=()=>dismiss(true);
    tip.setAttribute('role','dialog');
    tip.setAttribute('aria-modal','false');
    link.setAttribute('aria-describedby','accountTipTitle');
    tip.tabIndex=-1;
    tip.focus({preventScroll:true});
    link.scrollIntoView({block:'start',behavior:'instant'});
    position();
    for(const elem of [row,tip,link])resize.observe(elem);
    document.addEventListener('keydown',escape);
    document.addEventListener('click',outside,true);
  }
  window.addEventListener('pagehide',()=>{
    watch.disconnect();
    if(tip.isConnected)dismiss(false);
  },{once:true});
  document.addEventListener('calculator-view-change',onView);
  show();
})();
