// Read a single public number only when the user opens Patch Notes.
(()=>{
  const labels={
  "ko": "생성된 총 계정 수",
  "tr": "Açılan toplam hesap",
  "uk": "Усього створено облікових записів",
  "th": "จำนวนบัญชีที่สร้างทั้งหมด",
  "zh-Hant": "累計建立帳號數",

    "en": "Total Accounts Created",
    "es": "Total de cuentas creadas",
    "pt": "Total de contas criadas",
    "fr": "Total des comptes créés",
    "de": "Erstellte Konten insgesamt",
    "it": "Account creati in totale",
    "pl": "Liczba utworzonych kont",
    "ru": "Всего создано аккаунтов",
    "zh": "累计创建账户数",
    "ja": "作成されたアカウントの総数",
    "ar": "إجمالي الحسابات التي أُنشئت"
};
  const visits=document.getElementById('vc'),open=document.getElementById('versionBtn');
  if(!visits||!open)return;
  const total=document.createElement('span');
  total.className='vc';
  total.id='ac';
  total.dataset.localized='';
  total.hidden=true;
  total.setAttribute('role','group');
  total.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M1 21v-3c0-6 16-6 16 0v3zM15 4a4 4 0 0 1 0 8 6 6 0 0 0 0-8M17 14q6 0 6 4v3h-4v-3q0-2-2-4"/></svg><b aria-live="polite"></b>';
  visits.after(total);
  let count,stamp=0,busy=false;
  function render(){
    if(count===undefined)return;
    const lang=window.codexResolvedLanguage?.()||'en';
    total.title=labels[lang]||labels.en;
    total.setAttribute('aria-label',total.title);
    total.lastElementChild.textContent=count.toLocaleString(lang);
    total.hidden=false;
  }
  document.addEventListener('codex-language-changed',render);
  open.addEventListener('click',async()=>{
    if(busy||Date.now()-stamp<300000||!navigator.onLine)return;
    busy=true;
    try{
      const base=window.codexApiOrigin||'https://codex-accounts.unified-codex.workers.dev';
      const res=await fetch(base+'/api/total-accounts',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500)});
      if(!res.ok)return;
      const data=await res.json();
      if(!Number.isSafeInteger(data?.count)||data.count<0)return;
      count=data.count;
      stamp=Date.now();
      render();
    }catch{/* Keep the last good total, or leave the badge hidden. */}
    finally{busy=false}
  });
})();
