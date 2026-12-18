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
})();
