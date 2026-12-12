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
  function script(path) {
    if (loaded.has(path)) return loaded.get(path);
    const promise = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = url(path);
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
    });
    loaded.set(path, promise);
    return promise;
  }
  function stylesheet(path){
    if(loaded.has(path))return loaded.get(path);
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
      await script('js/generated-notes.js');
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
    paths.slice(1).forEach(preload);
    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', window.codexTools[id].pageTitle);
    view.prepend(progress);
    try {
      await Promise.all([
        ...(window.codexTools[id].styles||[]).map(stylesheet),
        (async()=>{for(const path of paths)await script(path)})()
      ]);
      ready.add(id);
      progress.remove();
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
      progress.replaceWith(retry);
    } finally {
      for (const path of paths) { hints.get(path)?.remove(); hints.delete(path); }
      view.removeAttribute('aria-busy');
    }
  };
})();
