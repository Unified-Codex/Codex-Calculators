// Guest browsing never starts an account session or sends any preferences.
(()=>{
  const labels={
    en:'Sign in to sync',es:'Inicia sesión para sincronizar',pt:'Entrar para sincronizar',
    fr:'Se connecter pour synchroniser',de:'Anmelden und synchronisieren',
    it:'Accedi per sincronizzare',pl:'Zaloguj się, aby synchronizować',
    ru:'Войти для синхронизации',zh:'登录并同步',ja:'ログインして同期',ar:'سجّل الدخول للمزامنة'
  };
  const counter=document.querySelector('#versionPopup .patch-header-actions #vc');
  if(!counter)return;
  const link=document.createElement('a');
  link.className='codex-sign-in';
  link.href='https://codex-accounts.unified-codex.workers.dev/';
  link.rel='noreferrer noopener';
  link.dataset.localized='';
  link.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></svg>';
  function render(){
    link.title=labels[window.codexResolvedLanguage?.()]||labels.en;
    link.setAttribute('aria-label',link.title);
  }
  render();
  counter.after(link);
  document.addEventListener('codex-language-changed',render);
})();
