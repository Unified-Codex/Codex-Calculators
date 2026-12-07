
(() => {
  const dialog = document.getElementById('aiDisclaimerDialog');
  const open = document.getElementById('aiDisclaimerOpen');
  const close = document.getElementById('aiDisclaimerClose');
  if (!dialog || !open || !close) return;
  const hide = () => { dialog.hidden = true; open.focus(); };
  open.addEventListener('click', () => { dialog.hidden = false; close.focus(); });
  close.addEventListener('click', hide);
  dialog.addEventListener('click', e => { if (e.target === dialog) hide(); });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); hide(); }
    if (e.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el => !el.hidden);
    if (!focusable.length) { e.preventDefault(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
