
(function(){
  try {
    const dataNode=document.getElementById('patchNotesData');
    const parsed=JSON.parse(dataNode.textContent);
    if(!Array.isArray(parsed)||!parsed.every(n=>n&&typeof n.version==='string'&&typeof n.content==='string')) throw new Error('Invalid patch notes data');
    const PATCH_NOTES=parsed;

// Classify every historical release automatically, including legacy "4.15"-style
// micro versions, which belong beneath their 4.1 chapter.
function patchLevel(version){
  if(/^\d+\.0$/.test(version))return 'major';
  if(/^\d+\.[1-9]$/.test(version))return 'chapter';
  return 'micro';
}
function patchParent(version){
  const pieces=version.split('.');
  if(pieces.length>=3)return pieces[0]+'.'+pieces[1];
  if(pieces.length===2&&pieces[1].length>=2)return pieces[0]+'.'+pieces[1][0];
  return null;
}
function comparePatchVersions(a,b){
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<Math.max(x.length,y.length);i++){
    const difference=(x[i]||0)-(y[i]||0);
    if(difference)return difference;
  }
  return 0;
}
function comparePatchNotes(a,b){
  return comparePatchVersions(a.releaseOrder||a.version,b.releaseOrder||b.version);
}
function patchCard(note,showParent=false){
  const tier=patchLevel(note.version);
  const typeName=tier==='major'?'Major Updates':tier==='chapter'?'Chapter Update':'Micro Update';
  const tierBadge=tier==='major'?'':`<span class="patch-level">${rivenLabel(typeName)}</span>`;
  const parent=showParent&&tier==='micro'?patchParent(note.version):null;
  const translatedSummary=note.translations?.[rivenLang()]||translatedPatchSummary(note.version);const localized=rivenLang()!=='en'&&translatedSummary;const patchBody=localized?`<p>${translatedSummary}</p><details class="patch-original"><summary>${rivenUi("English details")}</summary><p>${note.content}</p></details>`:`<p>${note.content}</p>`;
  return `<section class="patch-note ${tier}" aria-label="${rivenUi('Version')} ${note.version}, ${rivenLabel(typeName)}"><h3>${rivenUi('Version')} ${note.version}${tierBadge}</h3>${parent?`<small class="patch-context">${rivenUi("Part of Chapter")} ${parent}</small>`:''}${patchBody}</section>`;
}
function patchGroups(){
  const groups=[];
  const parentMap=new Map();
  for(const note of PATCH_NOTES){
    if(patchLevel(note.version)==='micro')continue;
    const group={note,micros:[]};
    groups.push(group);
    parentMap.set(note.version,group);
  }
  for(const note of PATCH_NOTES){
    if(patchLevel(note.version)!=='micro')continue;
    const parent=parentMap.get(patchParent(note.version));
    if(parent)parent.micros.push(note);
    else groups.push({note,micros:[]}); // Keep historical notes even if no parent entry exists.
  }
  groups.sort((a,b)=>comparePatchNotes(b.note,a.note));
  for(const group of groups)group.micros.sort((a,b)=>comparePatchNotes(b,a));
  return groups;
}
function patchGroupHTML(group){
  const children=group.micros;
  const newest=PATCH_NOTES[0]?.version;
  const showNewest=children.some(note=>note.version===newest);
  const subnotes=children.length?`<details class="patch-micro-group" ${showNewest?'open':''}><summary>${rivenUi("Micro Updates")} <span class="micro-count">${children.length}</span></summary>${children.map(note=>patchCard(note)).join('')}</details>`:'';
  return `<div class="patch-group">${patchCard(group.note)}${subnotes}</div>`;
}
// Text extraction once for full-text keyword and version searching. HTML in notes
// is trusted, authored content; search results reuse the unchanged original markup.
const PATCH_SEARCH_INDEX=PATCH_NOTES.map(note=>{
  const scratch=document.createElement('div');
  scratch.innerHTML=note.content;
  const level=patchLevel(note.version);
  return {note,haystack:[note.version,...Object.values(note.translations||{}),scratch.textContent,level,level==='major'?'generational':level==='chapter'?'chapter':'micro',patchParent(note.version)||'',...Object.values(RIVEN_PATCH_SUMMARIES).map(a=>a[RIVEN_PATCH_VERSION_ORDER.indexOf(note.version)]||''),note.version==='5.0'?Object.values(RIVEN_PATCH_50).join(' '):'',note.version==='4.5'?Object.values(RIVEN_PATCH_45).join(' '):'',note.version==='4.4'?Object.values(RIVEN_PATCH_44).join(' '):''].join(' ').toLocaleLowerCase()};
});
function renderPatchNotes(){
  const groups=patchGroups();
  $('patchNotesList').innerHTML=groups.length?patchGroupHTML(groups[0]):'<p>'+rivenUi('No patch notes available.')+'</p>';
  $('olderPatchNotes').innerHTML=groups.slice(1).map(patchGroupHTML).join('');
  const toggle=$('olderNotesToggle');
  toggle.hidden=groups.length<=1;
  $('olderPatchNotes').hidden=true;
  toggle.setAttribute('aria-expanded','false');
  toggle.textContent=rivenUi('Read Older Patchnotes');
}
function filterPatchNotes(){
  const terms=$('patchSearch').value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const searching=terms.length>0;
  $('patchNotesBrowse').hidden=searching;
  $('patchSearchResults').hidden=!searching;
  $('patchSearchStatus').hidden=!searching;
  if(!searching){$('patchSearchResults').innerHTML='';return;}
  const found=PATCH_SEARCH_INDEX.filter(item=>terms.every(term=>item.haystack.includes(term)))
    .sort((a,b)=>comparePatchVersions(b.note.version,a.note.version));
  $('patchSearchResults').innerHTML=found.length?found.map(item=>patchCard(item.note,true)).join(''):'<p class="patch-search-empty">'+rivenUi('No matching patch notes. Try a different version or keyword.')+'</p>';
  $('patchSearchStatus').textContent=found.length+rivenUi(found.length===1?' matching update':' matching updates');
}
renderPatchNotes();
window.renderPatchNotes=renderPatchNotes;
window.filterPatchNotes=filterPatchNotes;
$('patchSearch').addEventListener('input',filterPatchNotes);
$('olderNotesToggle').addEventListener('click',()=>{
  const older=$('olderPatchNotes'),toggle=$('olderNotesToggle');
  const opening=older.hidden;
  older.hidden=!opening;
  toggle.setAttribute('aria-expanded',String(opening));
  toggle.textContent=rivenUi(opening?'Hide Older Patchnotes':'Read Older Patchnotes');
});
$('versionBtn').addEventListener('click',()=>{versionPopup.hidden=false;$('versionClose').focus()});
$('versionClose').addEventListener('click',()=>{versionPopup.hidden=true;$('versionBtn').focus()});
versionPopup.addEventListener('click',e=>{if(e.target===versionPopup){versionPopup.hidden=true;$('versionBtn').focus()}});
document.addEventListener('keydown',e=>{if(versionPopup.hidden)return;if(e.key==='Escape'){e.preventDefault();versionPopup.hidden=true;$('versionBtn').focus();return;}if(e.key==='Tab'){const focusable=[...versionPopup.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&el.getClientRects().length);if(!focusable.length){e.preventDefault();return;}const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&(document.activeElement===first||!versionPopup.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!versionPopup.contains(document.activeElement))){e.preventDefault();first.focus();}}});

  } catch(error) {
    console.error('Patch notes unavailable:',error);
    const btn=document.getElementById('versionBtn');
    const popup=document.getElementById('versionPopup');
    const list=document.getElementById('patchNotesList');
    if(list)list.textContent='Patch notes are temporarily unavailable.';
    if(btn&&popup)btn.addEventListener('click',()=>{popup.hidden=false});
    const close=document.getElementById('versionClose');
    if(close&&popup)close.addEventListener('click',()=>popup.hidden=true);
  }
})();
