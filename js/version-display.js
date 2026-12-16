{
  const version=self.CODEX_DISPLAY_VERSION||self.CODEX_VERSION;
  const button=document.getElementById('versionBtn');
  button.querySelector('span').textContent='v'+version;
  const key='Version {version} — open patch notes';
  function labelVersion(){
    button.setAttribute('aria-label',(window.rivenLongTranslate?.(key)||key).replace('{version}',version));
  }
  labelVersion();
  document.addEventListener('codex-language-changed',labelVersion);
  document.getElementById('patchCurrentVersion').textContent='v'+version;
}
