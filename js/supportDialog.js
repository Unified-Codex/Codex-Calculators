// Both the guest page and the signed-in shell host this dialog. No account
// data is used to construct the third-party URL or sent to the tip panel.
function codexSupportDialog(translate, onClose) {
  const dialog = document.getElementById('supportDialog');
  const closeButton = document.getElementById('supportClose');
  const embed = document.getElementById('supportEmbed');
  const labels = [...dialog.querySelectorAll('h2, a span')].map(el => [el, el.textContent]);
  const panelTitle = () => 'Ko-fi · ' + translate('One Time Donation');
  function localize() {
    for (const [el, english] of labels) el.textContent = translate(english);
    closeButton.title = translate('Close');
    closeButton.setAttribute('aria-label', closeButton.title);
    const frame = embed.querySelector('iframe');
    if (frame) frame.title = panelTitle();
    const status = embed.querySelector('[role="status"]');
    if (status) status.textContent = translate('Loading Ko-fi…');
  }
  function loadPanel() {
    // An iframe load event cannot confirm that the provider allowed an
    // embed. Keep the direct link available even when the frame is blocked.
    const frame = document.createElement('iframe');
    frame.id = 'kofiframe';
    frame.title = panelTitle();
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
    frame.src = 'https://ko-fi.com/unified_codex/?hidefeed=true&widget=true&embed=true&preview=true';
    // Keep the loading hint behind the frame. Its form can be usable long
    // before the last image loads. A late event only removes its own hint.
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.textContent = translate('Loading Ko-fi…');
    frame.addEventListener('load', () => status.remove(), {once:true});
    embed.replaceChildren(status, frame);
  }
  function show() {
    if (dialog.open) return;
    localize();
    embed.hidden = navigator.onLine === false;
    dialog.showModal();
    if (!embed.hidden) loadPanel();
    dialog.scrollTop = 0;
  }
  function unload() {
    embed.replaceChildren();
    embed.hidden = true;
  }
  function close() {
    if (dialog.open) dialog.close();
    unload();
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
    if (dialog.open) localize();
  });
  window.addEventListener('pagehide', close);
  return {show, close};
}
