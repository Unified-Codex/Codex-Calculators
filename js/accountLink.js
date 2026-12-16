// Guest browsing never starts a session or sends preferences to the account site.
(()=>{
  const labels={
  "ko": "계정|개인정보 처리방침|서비스 이용약관|계정 없이도 이용 가능|로그인하면 기기 간에 설정, 즐겨찾기, 저장한 빌드가 동기화됩니다. 사용자 이름을 선택하면 친구를 추가하고 항목을 공유할 수 있습니다.|확인",
  "tr": "Hesap|Gizlilik Politikası|Hizmet Koşulları|Hesap açmak isteğe bağlıdır|Ayarlarınızı, favorilerinizi ve kayıtlı dizilimlerinizi cihazlarınız arasında eşitlemek için giriş yapın. Arkadaş eklemek ve paylaşım yapmak için bir kullanıcı adı seçin.|Anladım",
  "uk": "Обліковий запис|Політика конфіденційності|Умови надання послуг|Обліковий запис необов’язковий|Увійдіть, щоб синхронізувати налаштування, обране й збережені збірки на різних пристроях. Виберіть ім’я користувача, щоб додавати друзів і ділитися з ними.|Зрозуміло",
  "th": "บัญชี|นโยบายความเป็นส่วนตัว|ข้อกำหนดการให้บริการ|ไม่จำเป็นต้องมีบัญชี|ลงชื่อเข้าใช้เพื่อซิงค์การตั้งค่า รายการโปรด และบิลด์ที่บันทึกไว้ระหว่างอุปกรณ์ เลือกชื่อผู้ใช้เพื่อเพิ่มเพื่อนและแชร์ให้กัน|เข้าใจแล้ว",
  "zh-Hant": "帳號|隱私權政策|服務條款|可自由選擇是否建立帳號|登入後即可在不同裝置同步設定、收藏和已儲存的配裝。設定使用者名稱後，就能加入好友並分享內容。|知道了",

    "en": "Account|Privacy Policy|Terms of Service|Accounts are optional|Sign in to sync settings, favorites and saved builds across devices. Choose a username to add friends and share with them.|Got it",
    "es": "Cuenta|Política de privacidad|Términos de servicio|La cuenta es opcional|Inicia sesión para sincronizar ajustes, favoritos y configuraciones guardadas entre dispositivos. Elige un nombre de usuario para añadir amigos y compartir con ellos.|Entendido",
    "pt": "Conta|Política de privacidade|Termos de serviço|A conta é opcional|Entre para sincronizar ajustes, favoritos e configurações salvas entre dispositivos. Escolha um nome de usuário para adicionar amigos e compartilhar itens com eles.|Entendi",
    "fr": "Compte|Politique de confidentialité|Conditions d’utilisation|Le compte est facultatif|Connectez-vous pour synchroniser vos réglages, favoris et configurations enregistrées entre vos appareils. Choisissez un nom d’utilisateur pour ajouter des amis et partager vos configurations avec eux.|Compris",
    "de": "Konto|Datenschutz|Nutzungsbedingungen|Ein Konto ist freiwillig|Melde dich an, um Einstellungen, Favoriten und gespeicherte Builds auf deinen Geräten zu synchronisieren. Wähle einen Benutzernamen, um Freunde hinzuzufügen und Inhalte mit ihnen zu teilen.|Verstanden",
    "it": "Account|Informativa sulla privacy|Termini di servizio|L’account è facoltativo|Accedi per sincronizzare impostazioni, preferiti e configurazioni salvate tra dispositivi. Scegli un nome utente per aggiungere amici e condividere contenuti con loro.|Ho capito",
    "pl": "Konto|Polityka prywatności|Warunki korzystania|Konto jest opcjonalne|Zaloguj się, aby synchronizować ustawienia, ulubione i zapisane konfiguracje między urządzeniami. Wybierz nazwę użytkownika, aby dodawać znajomych i udostępniać im konfiguracje.|Rozumiem",
    "ru": "Аккаунт|Политика конфиденциальности|Условия использования|Аккаунт необязателен|Войдите, чтобы синхронизировать настройки, избранное и сохранённые сборки между устройствами. Выберите имя пользователя, чтобы добавлять друзей и делиться с ними сборками.|Понятно",
    "zh": "账户|隐私政策|服务条款|账户完全可选|登录后即可跨设备同步设置、收藏和已保存的配装。选择用户名后，就能添加好友并与他们分享内容。|知道了",
    "ja": "アカウント|プライバシーポリシー|利用規約|アカウントは任意です|ログインすると設定、お気に入り、保存したビルドを端末間で同期できます。ユーザー名を決めると、フレンドを追加してビルドなどを共有できます。|了解",
    "ar": "الحساب|سياسة الخصوصية|شروط الخدمة|الحساب اختياري|سجّل الدخول لمزامنة الإعدادات والمفضلة والتجهيزات المحفوظة بين أجهزتك. اختر اسم مستخدم لإضافة أصدقاء ومشاركة المحتوى معهم.|فهمت"
};
  const row=document.querySelector('#calculatorHome .calc-topline');
  if(!row)return;
  function anchor(href){
    const a=document.createElement('a');
    a.href=href?'./'+href:'?account=1';
    a.rel='noreferrer noopener';
    a.dataset.localized='';
    return a;
  }
  const words=()=>(labels[window.codexResolvedLanguage?.()]||labels.en).split('|');
  const privacy=anchor('privacy.html'),terms=anchor('terms.html');
  const legal=document.createElement('nav');
  legal.className='codex-policies';
  legal.append(privacy,terms);
  document.querySelector('#calculatorHome .ai-disclaimer-footer')?.after(legal);
  function renderPolicies(){
    const text=words();
    privacy.textContent=text[1];
    terms.textContent=text[2];
  }
  renderPolicies();
  document.addEventListener('codex-language-changed',renderPolicies);
  if(window.codexMemory){
    // Keep the signed-in calculator open. The policy pages need no frame URL or opener.
    for(const policy of [privacy,terms]){
      policy.target='_blank';
      policy.referrerPolicy='no-referrer';
    }
    return;
  }
  const link=anchor('');
  link.id='accountLink';
  link.className='codex-sign-in';
  link.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></svg>';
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
    name.textContent=text[0];
    [...tip.children].forEach((el,i)=>{el.textContent=text[i+3]});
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
