// A personal alert never leaves the browser.
window.fissureClips=(()=>{
  function storage(action){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('codex-fissure-audio',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('clips');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('clips','readwrite');
        const op=action(tx.objectStore('clips'));
        tx.oncomplete=()=>{db.close();resolve(op.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
  }
  return {
    load:()=>storage(s=>s.get('custom')),
    save:file=>storage(s=>s.put(file,'custom')),
    remove:()=>storage(s=>s.delete('custom'))
  };
})();
