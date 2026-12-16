const $=id=>document.getElementById(id);
const versionPopup=$('versionPopup');
// Preference writes stay local. Read the current value even if several storage events queued.
window.codexPreferences=(()=>{
  const warnings={
  "ko": "이 기기에 변경 사항을 저장하지 못했습니다.",
  "tr": "Değişiklikler bu cihaza kaydedilemedi.",
  "uk": "Не вдалося зберегти зміни на цьому пристрої.",
  "th": "บันทึกการเปลี่ยนแปลงบนอุปกรณ์นี้ไม่ได้",
  "zh-Hant": "無法在此裝置上儲存變更。",

    en:'Changes could not be saved on this device.',es:'No se pudieron guardar los cambios en este dispositivo.',
    pt:'Não foi possível salvar as alterações neste dispositivo.',fr:'Impossible d’enregistrer les modifications sur cet appareil.',
    ru:'Не удалось сохранить изменения на этом устройстве.',de:'Änderungen konnten auf diesem Gerät nicht gespeichert werden.',
    it:'Impossibile salvare le modifiche su questo dispositivo.',pl:'Nie udało się zapisać zmian na tym urządzeniu.',
    zh:'无法在此设备上保存更改。',ja:'この端末に変更を保存できませんでした。',ar:'تعذر حفظ التغييرات على هذا الجهاز.'
  };
  let timer;
  function warn(){
    const box=document.getElementById('storageWarning');
    box.textContent=warnings[document.documentElement.lang]||warnings.en;
    box.hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,7000);
  }
  function write(key,value){
    try{
      if(value===null)localStorage.removeItem(key);
      else localStorage.setItem(key,value);
      return true;
    }catch{warn();return false}
  }
  function watch(key,restore){
    window.addEventListener('storage',event=>{
      if(event.key!==key&&event.key!==null)return;
      let value;
      try{
        if(event.storageArea!==localStorage)return;
        value=localStorage.getItem(key);
      }catch{return}
      restore(value);
    });
  }
  function readJSON(key,fallback=null){
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
  }
  function writeJSON(key,value){return write(key,JSON.stringify(value))}
  // Keep the entire read/modify/write in one turn under a cross-tab lock.
  // The account frame has private memory and uses server revision checks.
  let database;
  function edit(key,apply){
    if(window.codexMemory)return apply();
    function fallback(){
      let factory;
      try{factory=window.indexedDB}catch{}
      if(!factory)return apply();
      database??=new Promise((resolve,reject)=>{
        const request=factory.open('codex-preference-locks',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('writes');
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      // The request only schedules the edit. Its callers need the actual
      // result (e.g. whether to close a dialog) after the writer runs.
      return database.then(db=>new Promise((resolve,reject)=>{
        const tx=db.transaction('writes','readwrite');
        tx.objectStore('writes').get(key).onsuccess=()=>{
          try{resolve(apply())}catch(error){reject(error)}
        };
        tx.onabort=()=>reject(tx.error);
      }),()=>apply()).catch(()=>{warn();return false});
    }
    if(!navigator.locks)return fallback();
    let started=false;
    return navigator.locks.request(key,()=>{started=true;return apply()}).catch(error=>{
      if(!started&&error.name==='SecurityError')return fallback();
      warn();
      return false;
    });
  }
  return {watch,write,warn,readJSON,writeJSON,edit};
})();
