// A hash-pinned production hint, run as the head is parsed. Only fetch public
// files that the normal launcher will request. It still decides what executes.
(()=>{
  const version=document.querySelector('meta[name="riven-version"]').content;
  const params=new URLSearchParams(location.search);
  function hint(path,as){
    const link=document.createElement('link');
    link.rel='preload';link.as=as;link.href='./'+path+'?v='+version;
    document.head.append(link);
  }
  if(parent!==window){
    if(params.get('_codex_frame')===version&&/^#[a-f0-9-]{36}$/.test(location.hash))
      hint('js/generated-bridge.js','script');
    return;
  }
  if(params.has('guest')||location.hash.startsWith('#setup='))return;
  if(!params.has('account')&&!location.hash.startsWith('#finish=')){
    try{if(!navigator.onLine||localStorage.getItem('codex-account-enabled-v1')!=='1')return}
    catch{return}
  }
  hint('js/generated-profile.js','script');
  hint('css/generated-profile.css','style');
})();
