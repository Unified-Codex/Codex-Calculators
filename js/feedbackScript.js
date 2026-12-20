
function codexFeedbackDialog(onClose,translations,getPublicName){
  'use strict';
  const lifetime=new AbortController();
  const endpoint='https://codex-tools-feedback.unified-codex.workers.dev/';
  const open=document.getElementById('feedbackOpen'),dialog=document.getElementById('feedbackDialog');
  const close=document.getElementById('feedbackClose'),form=document.getElementById('feedbackForm');
  const message=document.getElementById('feedbackMessage'),category=document.getElementById('feedbackCategory');
  const send=document.getElementById('feedbackSend'),status=document.getElementById('feedbackStatus');
  const count=document.getElementById('feedbackCount'),website=document.getElementById('feedbackWebsite');
  if(!dialog||(!open&&!onClose))return;
  const identity=document.getElementById('feedbackIdentity'),anonymous=document.getElementById('feedbackAnonymous');
  const author=document.getElementById('feedbackAuthor');
  const translate=key=>translations?.[key]?.[document.documentElement.lang]||window.rivenLongTranslate?.(key)||key;
  // No sign-in credentials are sent to the feedback service. An optional
  // public signature is part of the message, never proof of identity.
  let username='';
  const signature=()=>username&&!anonymous.checked?'\n\n— `'+username+'`':'';
  function updateIdentity(){
    const limit=1500-signature().length;
    count.textContent=message.value.length+' / '+limit;
    count.classList.toggle('feedback-over',message.value.trim().length>limit);
    if(!getPublicName)return;
    document.getElementById('feedbackAnonymousLabel').textContent=translate('Submit anonymously');
    author.hidden=!signature();
    author.textContent=author.hidden?'':translate('Send as {name}').replace('{name}','\u2066'+username+'\u2069');
  }
  const labels={
  "ko": ["의견 보내기","건의 사항, 버그 또는 일반 의견을 보내 주세요.","분류","내용","여기에 의견을 입력하세요…","의견 보내기","전송 중…","감사합니다! 의견을 보냈습니다.","의견을 보내지 못했습니다. 다시 시도하세요.","5~1500자를 입력하세요.","다음 의견을 보내기 전에 잠시 기다려 주세요.","일반 의견","버그 신고","기능 제안","닫기","스팸 방지 인증"],
  "tr": ["Geri bildirim gönder","Öneriler, hata bildirimleri veya genel görüşler.","Kategori","Mesaj","Görüşlerinizi buraya yazın…","Geri bildirim gönder","Gönderiliyor…","Teşekkürler! Geri bildiriminiz gönderildi.","Geri bildirim gönderilemedi. Tekrar deneyin.","Lütfen 5–1500 karakter girin.","Yeni bir mesaj göndermeden önce lütfen bekleyin.","Genel geri bildirim","Hata bildirimi","Özellik önerisi","Kapat","Spam doğrulaması"],
  "uk": ["Надіслати відгук","Пропозиції, помилки й загальні відгуки.","Категорія","Повідомлення","Напишіть відгук тут…","Надіслати відгук","Надсилання…","Дякуємо! Відгук надіслано.","Не вдалося надіслати відгук. Повторіть спробу.","Уведіть від 5 до 1500 символів.","Зачекайте, перш ніж надсилати наступне повідомлення.","Загальний відгук","Повідомлення про помилку","Пропозиція нової функції","Закрити","Перевірка на спам"],
  "th": ["ส่งข้อเสนอแนะ","ข้อเสนอแนะ ปัญหาที่พบ หรือความคิดเห็นทั่วไป","หมวดหมู่","ข้อความ","เขียนความคิดเห็นของคุณที่นี่…","ส่งความคิดเห็น","กำลังส่ง…","ขอบคุณ! ส่งความคิดเห็นแล้ว","ส่งความคิดเห็นไม่ได้ ลองอีกครั้ง","กรอกข้อความ 5–1500 ตัวอักษร","โปรดรอสักครู่ก่อนส่งข้อความถัดไป","ความคิดเห็นทั่วไป","รายงานปัญหา","เสนอฟีเจอร์","ปิด","การตรวจสอบสแปม"],
  "zh-Hant": ["送出意見回饋","提供建議、回報錯誤或分享其他意見。","類別","訊息","在這裡輸入意見…","送出意見回饋","傳送中…","謝謝！已送出意見回饋。","無法送出意見回饋，請再試一次。","請輸入 5–1500 個字元。","請稍候再傳送下一則訊息。","一般意見","回報錯誤","功能建議","關閉","防垃圾訊息驗證"],

    en:['Submit Feedback','Suggestions, bugs, or general feedback.','Category','Message','Write your feedback here...','Send Feedback','Sending...','Thank you! Feedback sent.','Could not send feedback. Try again.','Please enter 5–1500 characters.','Please wait before sending another message.','General Feedback','Bug Report','Feature Suggestion','Close','Spam verification'],
    es:['Enviar comentarios','Sugerencias, errores o comentarios.','Categoría','Mensaje','Escribe tus comentarios aquí...','Enviar','Enviando...','¡Gracias! Enviado.','No se pudo enviar. Inténtalo de nuevo.','Escribe entre 5 y 1500 caracteres.','Espera antes de enviar otro mensaje.','Comentarios generales','Informar de un error','Sugerir función','Cerrar','Verificación antispam'],
    pt:['Enviar feedback','Sugestões, erros ou comentários.','Categoria','Mensagem','Escreva seu feedback aqui...','Enviar feedback','Enviando...','Obrigado! Enviado.','Não foi possível enviar. Tente novamente.','Escreva entre 5 e 1500 caracteres.','Aguarde antes de enviar outra mensagem.','Feedback geral','Relatar erro','Sugerir recurso','Fechar','Verificação antispam'],
    fr:['Envoyer un avis','Suggestions, bugs ou commentaires.','Catégorie','Message','Écrivez votre avis ici...','Envoyer','Envoi...','Merci ! Message envoyé.','Envoi impossible. Réessayez.','Saisissez entre 5 et 1 500 caractères.','Attendez avant un nouvel envoi.','Avis général','Signaler un bug','Suggérer une fonction','Fermer','Vérification antispam'],
    de:['Feedback senden','Vorschläge, Fehler oder allgemeines Feedback.','Kategorie','Nachricht','Feedback hier eingeben...','Feedback senden','Wird gesendet...','Danke! Gesendet.','Senden fehlgeschlagen. Erneut versuchen.','Bitte 5–1500 Zeichen eingeben.','Bitte vor dem nächsten Senden warten.','Allgemeines Feedback','Fehler melden','Funktion vorschlagen','Schließen','Spamprüfung'],
    it:['Invia feedback','Suggerimenti, bug o commenti.','Categoria','Messaggio','Scrivi qui il feedback...','Invia','Invio...','Grazie! Inviato.','Invio non riuscito. Riprova.','Inserisci da 5 a 1500 caratteri.','Attendi prima di inviare un altro messaggio.','Feedback generale','Segnala bug','Suggerisci funzione','Chiudi','Verifica antispam'],
    pl:['Wyślij opinię','Sugestie, błędy i uwagi.','Kategoria','Wiadomość','Wpisz opinię...','Wyślij','Wysyłanie...','Dziękujemy! Wysłano.','Nie udało się wysłać. Spróbuj ponownie.','Wpisz od 5 do 1500 znaków.','Poczekaj przed kolejną wiadomością.','Ogólna opinia','Zgłoszenie błędu','Propozycja funkcji','Zamknij','Weryfikacja antyspamowa'],
    ru:['Отправить отзыв','Предложения, ошибки или отзывы.','Категория','Сообщение','Напишите отзыв...','Отправить','Отправка...','Спасибо! Отправлено.','Не удалось отправить. Повторите попытку.','Введите от 5 до 1500 символов.','Подождите перед следующей отправкой.','Общий отзыв','Сообщить об ошибке','Предложить функцию','Закрыть','Проверка на спам'],
    zh:['提交反馈','建议、错误报告或其他反馈。','类别','内容','在这里输入反馈...','发送反馈','发送中...','谢谢！反馈已发送。','发送失败，请重试。','请输入 5–1500 个字符。','请稍后再发送。','一般反馈','报告错误','功能建议','关闭','防垃圾信息验证'],
    ja:['フィードバックを送信','提案・不具合・その他のご意見。','種類','内容','フィードバックを入力...','送信','送信中...','送信しました。ありがとうございます。','送信できませんでした。再度お試しください。','5～1500文字で入力してください。','次の送信までお待ちください。','一般的な意見','不具合報告','機能の提案','閉じる','スパム対策の認証'],
    ar:['إرسال ملاحظات','اقتراحات أو أخطاء أو ملاحظات عامة.','الفئة','الرسالة','اكتب ملاحظاتك هنا...','إرسال','جارٍ الإرسال...','شكرًا! تم الإرسال.','تعذر الإرسال. حاول مجددًا.','اكتب من 5 إلى 1500 حرف.','انتظر قبل إرسال رسالة أخرى.','ملاحظات عامة','الإبلاغ عن خطأ','اقتراح ميزة','إغلاق','التحقق من الرسائل المزعجة']
  };
  // Public Turnstile site key.
  // NEVER put the private Turnstile secret or Discord webhook in this HTML.
  const TURNSTILE_SITE_KEY='0x4AAAAAAFrQ4WlGDyUr2wgm';
  const COOLDOWN_MS=10*60*1000;
  const STORAGE_KEY='codex-feedback-next-allowed-v1';
  let activeRequest=null,sending=false,lastFocus=null,widgetId=null,challengeToken='',expiry=0;
  try{expiry=Number(localStorage.getItem(STORAGE_KEY))||0;}catch{}
  const verifySlot=document.getElementById('feedbackTurnstile');
  const language=()=>labels[window.codexResolvedLanguage?.()||document.documentElement.lang]||labels.en;
  const configured=()=>TURNSTILE_SITE_KEY!=='REPLACE_WITH_TURNSTILE_SITE_KEY';
  function timeLeft(){return Math.max(0,Math.ceil((expiry-Date.now())/1000));}
  function fmt(sec){return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;}
  function updateButton(){
    const sec=timeLeft();send.disabled=sending||sec>0||!configured();
    anonymous.disabled=sending||!username;
    if(sending){send.textContent=language()[6];return;}
    if(sec>0){send.textContent=`${language()[10]} (${fmt(sec)})`;return;}
    send.textContent=configured()?language()[5]:'Verification setup required';
  }
  function localize(){
    const L=language();
    updateIdentity();
    close.setAttribute('aria-label',L[14]);verifySlot.setAttribute('aria-label',L[15]);
    if(open)open.textContent=L[0];document.getElementById('feedbackTitle').textContent=L[0];document.getElementById('feedbackIntro').textContent=L[1];document.getElementById('feedbackCategoryLabel').textContent=L[2];document.getElementById('feedbackMessageLabel').textContent=L[3];message.placeholder=L[4];[...category.options].forEach((o,i)=>o.textContent=L[11+i]);updateButton();
    const retry=document.getElementById('feedbackRetry');
    if(retry)retry.textContent=retryWords()[1];
    if(statusKey)feedback(statusKey);
  }
  // Keep a message key so switching languages never resets the form or challenge.
  let statusKey='';
  function feedback(key){
    statusKey=key;
    let text=language()[key]||'';
    if(key===9)text=text.replace('1500',String(1500-signature().length));
    if(key===10)text=timeLeft()?text+' ('+fmt(timeLeft())+')':'';
    if(key==='retry')text=retryWords()[0];
    if(key==='verify'){
      const prompt='Complete spam verification before submitting.';
      text=translate(prompt);
    }
    status.textContent=text;status.className=key===7?'feedback-success':'feedback-error';
  }
  const retryText={
  "ko": ["스팸 방지 인증을 불러오지 못했습니다.","다시 시도"],
  "tr": ["Spam doğrulaması yüklenemedi.","Tekrar dene"],
  "uk": ["Не вдалося завантажити перевірку на спам.","Повторити"],
  "th": ["โหลดการตรวจสอบสแปมไม่ได้","ลองอีกครั้ง"],
  "zh-Hant": ["無法載入驗證。","重試"],

    en:['Could not load spam verification.','Retry'],es:['No se pudo cargar la verificación.','Reintentar'],
    pt:['Não foi possível carregar a verificação.','Tentar novamente'],fr:['Vérification indisponible.','Réessayer'],
    de:['Überprüfung konnte nicht geladen werden.','Erneut versuchen'],it:['Verifica non disponibile.','Riprova'],
    pl:['Nie udało się wczytać weryfikacji.','Ponów próbę'],ru:['Не удалось загрузить проверку.','Повторить'],
    zh:['无法加载验证。','重试'],ja:['認証を読み込めません。','再試行'],ar:['تعذّر تحميل التحقق.','إعادة المحاولة']
  };
  const retryWords=()=>retryText[window.codexResolvedLanguage?.()||document.documentElement.lang]||retryText.en;
  function retryChallenge(keepStatus=false){
    challengeToken='';
    if(!keepStatus)feedback('retry');
    const retry=document.createElement('button');
    retry.id='feedbackRetry';retry.type='button';retry.textContent=retryWords()[1];
    retry.onclick=()=>{feedback('');mountChallenge();message.focus()};
    verifySlot.replaceChildren(retry);
  }
  let challengeAttempt=0;
  function mountChallenge(){
    if(!configured()){verifySlot.textContent='Spam verification is not configured yet.';return;}
    if(widgetId!==null)return;
    document.getElementById('feedbackRetry')?.remove();
    const render=()=>{
      if(lifetime.signal.aborted||widgetId!==null||!window.turnstile)return;
      const attempt=++challengeAttempt;
      try{widgetId=window.turnstile.render(verifySlot,{
        sitekey:TURNSTILE_SITE_KEY,theme:'auto',
        callback(token){if(attempt===challengeAttempt)challengeToken=token;},
        'expired-callback'(){if(attempt===challengeAttempt)challengeToken='';},
        'error-callback'(){
          if(attempt!==challengeAttempt)return;
          challengeToken='';
          // Some providers report an error before render returns the widget ID.
          queueMicrotask(()=>{
            if(attempt!==challengeAttempt)return;
            challengeAttempt++;
            const failed=widgetId;widgetId=null;
            try{if(failed!==null)window.turnstile.remove?.(failed)}catch{}
            retryChallenge();
          });
          return true;
        }
      })}catch{widgetId=null;retryChallenge()}
    };
    if(window.turnstile){render();return;}
    if(!document.getElementById('codexTurnstileApi')){
      const el=document.createElement('script');el.id='codexTurnstileApi';
      el.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      const fail=()=>{clearTimeout(timer);el.onload=el.onerror=null;el.remove();retryChallenge()};
      const timer=setTimeout(fail,10000);
      lifetime.signal.addEventListener('abort',()=>{
        clearTimeout(timer);
        if(!window.turnstile){el.onload=el.onerror=null;el.remove()}
      },{once:true});
      el.async=true;
      el.onload=()=>{clearTimeout(timer);if(!window.turnstile)return fail();render()};
      el.onerror=fail;
      document.head.appendChild(el);
    }
  }
  let countdown;
  function show(){
    if(getPublicName){
      const publicName=getPublicName();
      const next=typeof publicName==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(publicName)?publicName:'';
      // Preserve anonymity when returning to a draft, including after a slow profile read.
      if(!next)anonymous.checked=true;
      else if(next!==username)anonymous.checked=!!message.value;
      username=next;
      identity.hidden=false;
    }
    lastFocus=document.activeElement;localize();dialog.hidden=false;feedback('');mountChallenge();updateButton();message.focus();
    clearInterval(countdown);
    countdown=setInterval(()=>{if(expiry)updateButton()},1000);
  }
  function hide(){
    clearInterval(countdown);activeRequest?.abort();dialog.hidden=true;
    if(onClose)onClose();else lastFocus?.focus?.();
  }
  open?.addEventListener('click',show);close.addEventListener('click',hide);
  dialog.addEventListener('click',event=>{if(event.target===dialog)hide();});
  document.addEventListener('keydown',event=>{if(dialog.hidden)return;if(event.key==='Escape'){hide();return;}if(event.key==='Tab'){const nodes=[...dialog.querySelectorAll('button,select,textarea,input[type=checkbox]')].filter(el=>!el.disabled);const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}},{signal:lifetime.signal});
  message.addEventListener('input',()=>{updateIdentity();feedback('')});
  anonymous.addEventListener('change',()=>{updateIdentity();feedback('')});
  document.addEventListener('codex-language-changed',localize,{signal:lifetime.signal});
  // Never substitute a new name into an existing draft or keep a removed one.
  if(getPublicName)document.addEventListener('codex-profile-changed',()=>{
    const next=getPublicName();
    if(username===next)return;
    // A late directory response can enable the signature checkbox. Signing
    // a draft opened anonymously still requires an explicit choice.
    username=!dialog.hidden&&typeof next==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(next)?next:'';
    anonymous.checked=true;updateIdentity();updateButton();
  },{signal:lifetime.signal});
  window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){expiry=Number(event.newValue)||0;updateButton();}},{signal:lifetime.signal});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(sending)return;
    const draft=message.value,selected=category.value,body=draft.trim();
    const signedBody=body+signature();
    if(body.length<5||signedBody.length>1500||!/[\p{L}\p{N}]/u.test(body)||/^(.)\1{4,}$/su.test(body)){feedback(9);return;}
    if(timeLeft()>0){feedback(10);updateButton();return;}
    if(!challengeToken){feedback('verify');return;}
    sending=true;updateButton();feedback('');
    const ctrl=activeRequest=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),15000);
    try{
      const result=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:selected,message:signedBody,website:website.value,turnstileToken:challengeToken}),signal:ctrl.signal});
      const answer=await result.json().catch(()=>({}));
      if(lifetime.signal.aborted)return;
      if(result.status===429){const retry=Number(result.headers.get('Retry-After'))||600;expiry=Date.now()+retry*1000;try{localStorage.setItem(STORAGE_KEY,String(expiry));}catch{};feedback(10);return;}
      if(!result.ok||answer.success!==true)throw new Error('Submission failed');
      expiry=Date.now()+COOLDOWN_MS;try{localStorage.setItem(STORAGE_KEY,String(expiry));}catch{}
      // The user may already be drafting a second message while awaiting the first.
      if(message.value===draft&&category.value===selected){
        form.reset();anonymous.checked=!username;updateIdentity();
      }
      feedback(7);
    }catch{feedback(8);}
    finally{
      clearTimeout(timeout);activeRequest=null;sending=false;challengeToken='';
      if(widgetId!==null&&window.turnstile)try{window.turnstile.reset(widgetId)}catch{
        challengeAttempt++;widgetId=null;retryChallenge(true);
      }
      updateButton();
    }
  });
  localize();
  return {show,dispose(){
    lifetime.abort();clearInterval(countdown);activeRequest?.abort();challengeAttempt++;
    if(widgetId!==null)try{window.turnstile?.remove(widgetId)}catch{}
    widgetId=null;challengeToken='';form.reset();dialog.remove();
  }};
}
if(!window.codexMemory&&document.getElementById('feedbackOpen'))codexFeedbackDialog();
