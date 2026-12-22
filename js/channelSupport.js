// Use the same gestures inside the opaque calculator and on the guest page.
// Only the document hosting the dialog knows whether early loading is on.
function codexWatchSupport(open, prepare) {
  let pending, hovering = false;
  function finish(activate = false) {
    if (!pending) return;
    const {events, timer, started} = pending;
    pending = null;
    events.abort();
    clearTimeout(timer);
    if (started && !activate) prepare(false);
  }
  function begin(event) {
    const hover = event.type === 'pointermove';
    if (!event.isTrusted || !event.isPrimary || document.hidden || open.disabled ||
        open.hasAttribute('aria-describedby') || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (hover) {
      // Layout changes, touch scrolling and focus restoration aren't intent.
      if (hovering || pending || event.pointerType !== 'mouse' || event.buttons ||
          !(event.movementX || event.movementY) || !matchMedia('(any-hover: hover)').matches) return;
      hovering = true;
    } else if (event.button !== 0) return;
    if (!pending) {
      const events = new AbortController();
      const options = {signal:events.signal, capture:true};
      const cancel = () => finish();
      pending = {events};
      for (const name of ['scroll','pointercancel','contextmenu','pagehide'])
        window.addEventListener(name, cancel, options);
      window.addEventListener('blur', cancel, {signal:events.signal});
      window.addEventListener('keydown', e => {
        if (e.key === 'Escape' || e.key === 'Tab') cancel();
      }, options);
      document.addEventListener('visibilitychange', cancel, options);
      document.addEventListener('calculator-view-change', cancel, options);
      window.addEventListener('click', e => finish(open.contains(e.target)), options);
    }
    const start = () => {
      if (!pending || pending.started) return;
      pending.started = true;
      prepare(true);
    };
    clearTimeout(pending.timer);
    if (hover) pending.timer = setTimeout(start, 220);
    else start();
  }
  open.addEventListener('pointermove', begin);
  open.addEventListener('pointerdown', begin);
  open.addEventListener('pointerleave', event => {
    hovering = false;
    // Touch pointers leave on lift, before the trusted click is delivered.
    if (event.pointerType === 'mouse' || event.buttons) finish();
  });
}

(() => {
  if (window.codexMemory) return;
  const open = document.getElementById('supportOpen');
  const dialog = document.getElementById('supportDialog');
  const support = codexSupportDialog(window.rivenLongTranslate);
  codexWatchSupport(open, support.prepare);
  open.addEventListener('click', () => {
    // WebKit doesn't focus clicked buttons. Give the native dialog a return target.
    open.focus({preventScroll:true});
    support.show();
  });
  document.addEventListener('calculator-view-change', support.close);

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
