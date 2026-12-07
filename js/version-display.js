{
  const button=document.getElementById('versionBtn');
  button.querySelector('span').textContent='v.'+self.CODEX_VERSION;
  button.setAttribute('aria-label','Version '+self.CODEX_VERSION+' — open patch notes');
  document.getElementById('patchCurrentVersion').textContent='v'+self.CODEX_VERSION;
}
