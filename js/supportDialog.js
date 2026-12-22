// Only the guest document or the authenticated outer shell owns the panel.
// The calculator can signal intent, never choose the URL or grant consent.
function codexSupportDialog(translate, onClose) {
  const dialog = document.getElementById('supportDialog');
  const closeButton = document.getElementById('supportClose');
  const embed = document.getElementById('supportEmbed');
  // The sign-in page must not contain any extra inputs. Attach this native
  // checkbox only on first use, outside the calculator and any form.
  let early;
  const labels = [...dialog.querySelectorAll('h2, a span, label span')].map(el => [el, el.textContent]);
  const panelTitle = () => 'Ko-fi · ' + translate('One Time Donation');
  let panel, expiry, enabled = false, localized = false;
  function localize() {
    if (localized) return;
    for (const [el, english] of labels) el.textContent = translate(english);
    closeButton.title = translate('Close');
    closeButton.setAttribute('aria-label', closeButton.title);
    if (panel) {
      panel.frame.title = panelTitle();
      panel.status.textContent = translate('Loading Ko-fi…');
    }
    localized = true;
  }
  function createPanel() {
    const frame = document.createElement('iframe');
    frame.id = 'kofiframe';
    frame.title = panelTitle();
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
    // An iframe load event cannot prove the provider allowed embedding.
    // The form stays above the hint and the direct link is always available.
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.textContent = translate('Loading Ko-fi…');
    frame.addEventListener('load', () => status.remove(), {once:true});
    return {frame, status};
  }
  function mount() {
    const {frame, status} = panel ||= createPanel();
    // Never move a live iframe. Reparenting it would restart the navigation.
    if (frame.parentNode) return;
    frame.src = 'https://ko-fi.com/unified_codex/?hidefeed=true&widget=true&embed=true&preview=true';
    embed.replaceChildren(status, frame);
  }
  function unload() {
    clearTimeout(expiry);
    expiry = null;
    panel = null;
    embed.replaceChildren();
    embed.hidden = true;
  }
  function cancel() {
    if (!dialog.open && panel) unload();
  }
  function prepare(start) {
    if (!start) return cancel();
    if (dialog.open || panel || document.hidden || navigator.onLine === false ||
        document.readyState !== 'complete' || document.querySelector('dialog[open]')) return;
    // By default prepare detached local elements only, without even a URL.
    localize();
    panel = createPanel();
    expiry = setTimeout(cancel, 4000);
    const network = navigator.connection;
    if (enabled && !network?.saveData && !['slow-2g','2g'].includes(network?.effectiveType) &&
        !matchMedia('(prefers-reduced-data: reduce)').matches) mount();
  }
  function show() {
    if (dialog.open || !dialog.isConnected) return;
    // Escape can hide the dialog before its queued close event runs. Never
    // reuse a previously visible form, even on an immediate reopening.
    if (panel && !expiry) unload();
    clearTimeout(expiry);
    expiry = null;
    // Start the authorized navigation before the synchronous modal layout.
    if (navigator.onLine === false) unload();
    else {
      mount();
      embed.hidden = false;
    }
    localize();
    if (!early) {
      early = document.createElement('input');
      early.type = 'checkbox';
      early.id = 'supportEarly';
      early.autocomplete = 'off';
      early.addEventListener('change', event => {
        if (event.isTrusted && dialog.open) enabled = early.checked;
      });
      dialog.querySelector('.support-early').prepend(early);
    }
    early.checked = enabled;
    try { dialog.showModal(); }
    finally { if (!dialog.open) unload(); }
    dialog.scrollTop = 0;
  }
  function close() {
    if (dialog.open) dialog.close();
    unload();
  }
  function reset() {
    enabled = false;
    if (early) early.checked = false;
    close();
  }
  closeButton.addEventListener('click', close);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    unload();
    onClose?.();
  });
  document.addEventListener('codex-language-changed', () => {
    localized = false;
    if (dialog.open || panel) localize();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  window.addEventListener('offline', cancel);
  window.addEventListener('pagehide', reset);
  return {show, close, prepare, reset};
}
