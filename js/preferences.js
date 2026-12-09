const $=id=>document.getElementById(id);
const versionPopup=$('versionPopup');
// Preference writes stay local. Read the current value even if several storage events queued.
window.codexPreferences=(()=>{
  const warnings={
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
  return {watch,write,warn,readJSON,writeJSON};
})();
