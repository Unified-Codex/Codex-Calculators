(() => {
  const open = document.getElementById('supportOpen');
  const dialog = document.getElementById('supportDialog');
  open.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  document.getElementById('supportClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  document.addEventListener('calculator-view-change', () => {
    if (dialog.open) dialog.close();
  });

  // The real button stays operable while the final guest tip points to it.
  if (!window.codexFirstVisit) return;
  const tip = document.getElementById('supportTip');
  const close = document.getElementById('supportTipClose');
  function position() {
    const button = open.getBoundingClientRect();
    tip.style.setProperty('--pointer', button.left + button.width / 2 - tip.getBoundingClientRect().left + 'px');
  }
  function show() {
    const resize = new ResizeObserver(position);
    const lifetime = new AbortController();
    const {signal} = lifetime;
    function dismiss(restore) {
      lifetime.abort();
      resize.disconnect();
      tip.hidden = true;
      open.removeAttribute('aria-describedby');
      if (restore) open.focus({preventScroll:true});
    }
    tip.hidden = false;
    open.setAttribute('aria-describedby', 'supportTipTitle');
    for (const item of [open, tip, open.parentElement]) resize.observe(item);
    position();
    tip.focus({preventScroll:true});
    open.scrollIntoView({block:'start',behavior:'instant'});
    close.addEventListener('click', () => dismiss(true), {signal});
    window.addEventListener('pagehide', () => dismiss(false), {signal,once:true});
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') dismiss(true);
    }, {signal});
    document.addEventListener('click', e => {
      if (!tip.contains(e.target)) dismiss(false);
    }, {capture:true,signal});
    document.addEventListener('calculator-view-change', () => dismiss(false), {signal});
  }
  document.addEventListener('codex-account-tip-closed', () => {
    // Clicking outside the account tip may open feedback or navigate away.
    // Finish that action before deciding whether the hub is available.
    const overlays = document.querySelectorAll('.version-overlay,#feedbackDialog,#pwaUpdateNotice');
    const watch = new MutationObserver(check);
    function check() {
      if (!window.codexFirstVisit || document.documentElement.dataset.calculatorView !== 'home' || dialog.open ||
          [...overlays].some(el => !el.hidden)) return;
      watch.disconnect();
      document.removeEventListener('calculator-view-change', check);
      show();
    }
    requestAnimationFrame(() => {
      for (const el of overlays) watch.observe(el,{attributes:true,attributeFilter:['hidden']});
      watch.observe(dialog,{attributes:true,attributeFilter:['open']});
      document.addEventListener('calculator-view-change', check);
      check();
    });
  }, {once:true});
})();
