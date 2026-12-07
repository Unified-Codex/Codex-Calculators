// Classic scripts share existing calculator globals. Load dependencies in registry order.
(() => {
  const loaded = new Map();
  const ready = new Set();
  function script(path) {
    if (loaded.has(path)) return loaded.get(path);
    const promise = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = './' + path + '?v=' + self.CODEX_VERSION;
      el.onload = resolve;
      el.onerror = () => {
        loaded.delete(path);
        el.remove();
        reject(new Error('Unable to load ' + path));
      };
      document.head.append(el);
    });
    loaded.set(path, promise);
    return promise;
  }
  window.loadCodexTool = async id => {
    const view = document.getElementById(id + 'App');
    const paths = window.codexTools[id].scripts;
    if (!paths.length || ready.has(id) || view.hasAttribute('aria-busy')) return;
    view.setAttribute('aria-busy', 'true');
    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', window.codexTools[id].pageTitle);
    view.prepend(progress);
    try {
      for (const path of paths) await script(path);
      ready.add(id);
      progress.remove();
      if (document.documentElement.dataset.calculatorView === id)
        document.dispatchEvent(new CustomEvent('calculator-view-change', {detail: {view: id}}));
    } catch (error) {
      console.error(error);
      const retry = document.createElement('button');
      retry.textContent = '↻ ' + document.getElementById('calcChoiceTitle-' + id).textContent;
      retry.onclick = () => { retry.remove(); window.loadCodexTool(id); };
      progress.replaceWith(retry);
    } finally {
      view.removeAttribute('aria-busy');
    }
  };
})();
