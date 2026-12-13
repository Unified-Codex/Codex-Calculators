// Classic scripts share existing calculator globals. Load dependencies in registry order.
(() => {
  // The isolated frame cannot submit forms. Keep the same actions and Enter
  // behavior on both builds without permitting navigation or network submission.
  window.codexFormAction=(form,button,input,act)=>{
    form.addEventListener('submit',event=>event.preventDefault());
    button.addEventListener('click',act);
    input?.addEventListener('keydown',event=>{
      if(event.key!=='Enter'||event.isComposing)return;
      event.preventDefault();
      if(!event.repeat)button.click();
    });
  };
  const loaded = new Map();
  const ready = new Set();
  const hints = new Map();
  const url = path => './' + path + '?v=' + self.CODEX_VERSION;
  function preload(path) {
    if (loaded.has(path) || hints.has(path)) return;
    const hint = document.createElement('link');
    hint.rel = 'preload';
    hint.as = 'script';
    hint.href = url(path);
    hints.set(path, hint);
    document.head.append(hint);
  }
  function script(path,source) {
    if (loaded.has(path)) return loaded.get(path);
    const promise = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      if(source)el.text=source;
      else el.src = url(path);
      const onError = event => {
        if (event.filename !== el.src && document.currentScript !== el) return;
        const error = new Error('Unable to start ' + path);
        error.reload = true; // A script may already have registered listeners.
        reject(error);
      };
      window.addEventListener('error', onError);
      el.onload = () => { window.removeEventListener('error', onError); resolve(); };
      el.onerror = () => {
        window.removeEventListener('error', onError);
        loaded.delete(path);
        el.remove();
        reject(new Error('Unable to load ' + path));
      };
      document.head.append(el);
      if(source)el.onload();
    });
    loaded.set(path, promise);
    return promise;
  }
  async function stylesheet(path){
    if(loaded.has(path))return loaded.get(path);
    const source=await window.codexCachedAsset?.(path);
    if(source){
      const style=document.createElement('style');
      // Inline CSS resolves asset paths relative to the document, not css/.
      style.textContent=source.replaceAll('../assets/','./assets/');
      document.head.append(style);
      loaded.set(path,Promise.resolve());
      return;
    }
    const job=new Promise((resolve,reject)=>{
      const link=document.createElement('link');
      link.rel='stylesheet';link.href=url(path);
      link.onload=resolve;
      link.onerror=()=>{loaded.delete(path);link.remove();reject(Error('Unable to load '+path))};
      document.head.append(link);
    });
    loaded.set(path,job);
    return job;
  }
  const version=document.getElementById('versionBtn');
  async function showNotes(){
    if(version.disabled)return;
    version.disabled=true;
    try{
      const path='js/generated-notes.js';
      await script(path,await window.codexCachedAsset?.(path));
      version.removeEventListener('click',showNotes);
      versionPopup.hidden=false;
      document.getElementById('versionClose').focus();
    }catch{
      version.textContent='↻ v'+(self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION);
    }finally{version.disabled=false}
  }
  version.addEventListener('click',showNotes);
  window.loadCodexTool = async id => {
    const view = document.getElementById(id + 'App');
    const paths = window.codexTools[id].scripts;
    if (!paths.length || ready.has(id) || view.hasAttribute('aria-busy')) return;
    view.querySelector('[data-tool-retry]')?.remove();
    view.setAttribute('aria-busy', 'true');
    const sources=paths.map(path=>loaded.has(path)?null:window.codexCachedAsset?.(path));
    if(!window.codexCachedAsset)paths.slice(1).forEach(preload);
    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', window.codexTools[id].pageTitle);
    // Most warm loads finish in a frame or two. Avoid a flash and layout shift.
    const delay=setTimeout(()=>view.prepend(progress),180);
    try {
      await Promise.all([
        ...(window.codexTools[id].styles||[]).map(stylesheet),
        (async()=>{
          for(const [i,path] of paths.entries())await script(path,await sources[i]);
        })()
      ]);
      ready.add(id);
      if (document.documentElement.dataset.calculatorView === id)
        document.dispatchEvent(new CustomEvent('calculator-view-change', {detail: {view: id}}));
    } catch (error) {
      console.error(error);
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.dataset.toolRetry = id;
      retry.textContent = '↻ ' + document.getElementById('calcChoiceTitle-' + id).textContent;
      retry.onclick = () => {
        if (!error.reload) return window.loadCodexTool(id);
        if (window.codexRemount) return window.codexRemount(id);
        location.reload();
      };
      view.prepend(retry);
    } finally {
      clearTimeout(delay);
      progress.remove();
      for (const path of paths) { hints.get(path)?.remove(); hints.delete(path); }
      view.removeAttribute('aria-busy');
    }
  };
})();
