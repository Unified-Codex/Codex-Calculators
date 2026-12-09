{
  const version=self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION;
  const button=document.getElementById('versionBtn');
  button.querySelector('span').textContent='v'+version;
  button.setAttribute('aria-label','Version '+version+' — open patch notes');
  document.getElementById('patchCurrentVersion').textContent='v'+version;
}
