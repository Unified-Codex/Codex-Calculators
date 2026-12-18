// Shared by guest patch notes and the signed-in account panel.
(() => {
  const byId = id => document.getElementById(id);
  const dialogs = byId('legalDialogs');
  if (!dialogs || !byId('disclaimersOpen')) return;

  function localize() {
    const lang = window.codexResolvedLanguage?.() || document.documentElement.lang;
    const [title, privacy, terms, close] = legalLabels[lang] || legalLabels.en;
    for (const [key, label] of Object.entries({disclaimers:title, privacy, terms})) {
      byId(key+'Title').textContent = byId(key+'Open').textContent = label;
    }
    for (const button of dialogs.querySelectorAll('.legal-close')) button.setAttribute('aria-label', close);
  }
  function show(dialog) {
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const dialog of dialogs.querySelectorAll('dialog')) {
    byId(dialog.id.replace(/Dialog$/, 'Open')).addEventListener('click', () => show(dialog));
    dialog.querySelector('.legal-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const {left, right, top, bottom} = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
    });
    // Native dialogs handle focus and Escape. Leave the underlying popup in place.
    dialog.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'Tab') e.stopPropagation();
    });
  }
  // The Terms page links to the privacy policy. Keep that link inside the same flow.
  byId('termsDialog').querySelector('a[href="./privacy.html"]')?.addEventListener('click', e => {
    e.preventDefault();
    show(byId('privacyDialog'));
  });
  localize();
  document.addEventListener('codex-language-changed', localize);
})();
