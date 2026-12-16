// Called directly from a user gesture in either storage mode. No clipboard reads.
window.codexCopyText=async function(text){
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      return;
    }
  }catch{} // Some browsers expose writeText but disallow it in embedded views.
  const focus=document.activeElement;
  const host=focus?.closest('dialog[open]')||document.querySelector('dialog[open]')||document.body;
  const field=document.createElement('textarea');
  field.readOnly=true;
  field.value=text;
  field.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px';
  host.append(field);
  try{
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0,text.length);
    if(!document.execCommand('copy'))throw Error('Clipboard unavailable');
  }finally{
    field.remove();
    focus?.focus({preventScroll:true});
  }
};

// Tools register their share handlers when their own scripts load.
window.codexShareTypes=Object.create(null);
// Present the entire ASCII run (including @ or /) in order in RTL UI.
// Apply only while rendering. Saved names and share payloads stay unchanged.
window.codexLtrText=text=>document.documentElement.dir==='rtl'?'\u2066'+text+'\u2069':text;
(()=>{
  const labels={
  "ko": {"send":"친구에게 보내기","accept":"수락","close":"닫기","signin":"친구와 공유하려면 로그인하세요"},
  "tr": {"send":"Arkadaşa gönder","accept":"Kabul et","close":"Kapat","signin":"Arkadaşlarınızla paylaşmak için giriş yapın"},
  "uk": {"send":"Надіслати другу","accept":"Прийняти","close":"Закрити","signin":"Увійдіть, щоб ділитися з друзями"},
  "th": {"send":"ส่งให้เพื่อน","accept":"ยอมรับ","close":"ปิด","signin":"ลงชื่อเข้าใช้เพื่อแชร์กับเพื่อน"},
  "zh-Hant": {"send":"傳送給好友","accept":"接受","close":"關閉","signin":"登入後與好友分享"},

    en:{send:"Send to friend",accept:"Accept",close:"Close",signin:"Sign in to share with friends"},
    es:{send:"Enviar a un amigo",accept:"Aceptar",close:"Cerrar",signin:"Inicia sesión para compartir con amigos"},
    fr:{send:"Envoyer à un ami",accept:"Accepter",close:"Fermer",signin:"Connectez-vous pour partager avec vos amis"},
    pt:{send:"Enviar a um amigo",accept:"Aceitar",close:"Fechar",signin:"Entre para compartilhar com amigos"},
    ru:{send:"Отправить другу",accept:"Принять",close:"Закрыть",signin:"Войдите, чтобы делиться с друзьями"},
    de:{send:"An Freund senden",accept:"Annehmen",close:"Schließen",signin:"Melde dich an, um Inhalte mit Freunden zu teilen"},
    it:{send:"Invia a un amico",accept:"Accetta",close:"Chiudi",signin:"Accedi per condividere con gli amici"},
    pl:{send:"Wyślij znajomemu",accept:"Zaakceptuj",close:"Zamknij",signin:"Zaloguj się, aby udostępniać elementy znajomym"},
    ja:{send:"フレンドに送る",accept:"承認",close:"閉じる",signin:"サインインしてフレンドと共有"},
    zh:{send:"发送给好友",accept:"接受",close:"关闭",signin:"登录后与好友分享"},
    ar:{send:"إرسال إلى صديق",accept:"قبول",close:"إغلاق",signin:"سجّل الدخول للمشاركة مع الأصدقاء"}
  };
  window.codexShareText=key=>{
    const lang=window.codexResolvedLanguage?.();
    return (Object.hasOwn(labels,lang)?labels[lang]:labels.en)[key];
  };
})();
