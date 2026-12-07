// Restore shared setup URLs both on initial page load and when the URL hash changes.
// This handles recipients who paste a build URL into an already-open calculator tab,
// where the browser may change the fragment without performing a full page reload.
function restoreSharedSetupFromURL(){
  try{
    if(!/(?:^|[#&])setup=/.test(location.hash))return false;
    const shared=decodeSharedSetupUrl(location.hash);
    const restored=applySnapshot(shared);
    if(restored)setStatus(rivenUi('Shared Riven configuration loaded from URL.'));
    return restored;
  }catch(e){setStatus(window.rivenLocalizeCodeError?.(e instanceof Error?e.message:'The shared setup could not be loaded.')||rivenUi('The shared setup could not be loaded.'));return false;}
}
restoreSharedSetupFromURL();
window.addEventListener('hashchange',restoreSharedSetupFromURL);
