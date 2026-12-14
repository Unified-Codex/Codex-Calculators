// Guest browsing never starts a session or sends preferences to the account site.
(()=>{
  if(window.codexMemory)return;
  const labels={
    "en": "Account|Privacy Policy|Terms of Service|Accounts are optional|Every tool works as a guest. Sign in only if you want to sync settings, favorites and saved builds across devices.|Guest saves stay separate on this device.|Got it",
    "es": "Cuenta|Política de privacidad|Términos de servicio|La cuenta es opcional|Todas las herramientas funcionan como invitado. Inicia sesión solo si quieres sincronizar ajustes, favoritos y configuraciones guardadas entre dispositivos.|Los datos de invitado se guardan por separado en este dispositivo.|Entendido",
    "pt": "Conta|Política de privacidade|Termos de serviço|A conta é opcional|Todas as ferramentas funcionam como visitante. Entre apenas para sincronizar ajustes, favoritos e configurações salvas entre dispositivos.|Os dados de visitante ficam separados neste dispositivo.|Entendi",
    "fr": "Compte|Politique de confidentialité|Conditions d’utilisation|Le compte est facultatif|Tous les outils fonctionnent en mode invité. Connectez-vous uniquement pour synchroniser vos réglages, favoris et configurations entre appareils.|Les données invité restent séparées sur cet appareil.|Compris",
    "de": "Konto|Datenschutz|Nutzungsbedingungen|Ein Konto ist freiwillig|Alle Tools funktionieren als Gast. Melde dich nur an, wenn du Einstellungen, Favoriten und gespeicherte Builds auf deinen Geräten synchronisieren möchtest.|Gastdaten bleiben auf diesem Gerät getrennt gespeichert.|Verstanden",
    "it": "Account|Informativa sulla privacy|Termini di servizio|L’account è facoltativo|Puoi usare ogni strumento come ospite. Accedi solo per sincronizzare impostazioni, preferiti e configurazioni salvate tra dispositivi.|I dati degli ospiti restano separati su questo dispositivo.|Ho capito",
    "pl": "Konto|Polityka prywatności|Warunki korzystania|Konto jest opcjonalne|Wszystkie narzędzia działają w trybie gościa. Zaloguj się tylko po to, by synchronizować ustawienia, ulubione i zapisane konfiguracje między urządzeniami.|Dane gościa są przechowywane oddzielnie na tym urządzeniu.|Rozumiem",
    "ru": "Аккаунт|Политика конфиденциальности|Условия использования|Аккаунт необязателен|Все инструменты доступны гостям. Войдите только для синхронизации настроек, избранного и сохранённых сборок между устройствами.|Данные гостя хранятся отдельно на этом устройстве.|Понятно",
    "zh": "账户|隐私政策|服务条款|账户完全可选|访客可以使用所有工具。仅在需要跨设备同步设置、收藏和已保存的配装时登录。|访客数据单独保存在此设备上。|知道了",
    "ja": "アカウント|プライバシーポリシー|利用規約|アカウントは任意です|ゲストでも全機能を使えます。設定、お気に入り、保存したビルドを端末間で同期したい場合だけログインしてください。|ゲストのデータはこの端末に別に保存されます。|了解",
    "ar": "الحساب|سياسة الخصوصية|شروط الخدمة|الحساب اختياري|كل الأدوات متاحة للضيف. سجّل الدخول فقط لمزامنة الإعدادات والمفضلة والتجهيزات المحفوظة بين أجهزتك.|تُحفظ بيانات الضيف بشكل منفصل على هذا الجهاز.|فهمت"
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

  // Only the guest hub can open local saves. The signed-in shell handles its own move.
  const destination=new URL('./',location.href).href===document.documentElement.dataset.newSite;
  const move=anchor('move.html');
  move.id='moveToUnified';
  move.className='codex-sign-in';
  const moveLabels={
    en:['Move to Unified Tools','Restore guest saves'],
    es:['Pasar a Unified Tools','Restaurar datos de invitado'],
    pt:['Migrar para Unified Tools','Restaurar dados de visitante'],
    fr:['Passer à Unified Tools','Restaurer les données invité'],
    de:['Zu Unified Tools wechseln','Gastdaten wiederherstellen'],
    it:['Passa a Unified Tools','Ripristina i dati ospite'],
    pl:['Przejdź do Unified Tools','Przywróć dane gościa'],
    ru:['Перейти в Unified Tools','Восстановить данные гостя'],
    zh:['迁移到 Unified Tools','恢复访客存档'],
    ja:['Unified Tools に移行','ゲストの保存データを復元'],
    ar:['الانتقال إلى Unified Tools','استعادة بيانات الضيف']
  };
  document.querySelector('#calculatorHome .home-description')?.after(move);

  const key='codex-account-tip-v1';
  const tip=document.createElement('aside');
  tip.id='accountTip';
  tip.dataset.localized='';
  tip.setAttribute('aria-labelledby','accountTipTitle');
  tip.innerHTML='<strong id="accountTipTitle"></strong><p></p><p></p><button type="button" id="accountTipClose"></button>';
  function render(){
    move.textContent=(moveLabels[window.codexResolvedLanguage?.()]||moveLabels.en)[Number(destination)];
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
