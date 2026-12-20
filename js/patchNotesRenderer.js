
(function(){
  try {
    const dataNode=document.getElementById('patchNotesData');
    const parsed=JSON.parse(dataNode.textContent);
    if(!Array.isArray(parsed)||!parsed.every(n=>n&&typeof n.version==='string'&&typeof n.content==='string')) throw new Error('Invalid patch notes data');
    const PATCH_NOTES=parsed;

// Classify every historical release automatically, including legacy "4.15"-style
// micro versions, which belong beneath their 4.1 minor release.
function patchLevel(version){
  if(/^\d+\.0(?:\.0)?$/.test(version))return 'major';
  if(/^\d+\.(?:[1-9]|[1-9]\d*\.0)$/.test(version))return 'minor';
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
  const label=rivenUi(tier==='major'?'Major':tier==='minor'?'Minor':'Micro');
  const tierBadge=`<span class="patch-level">${label}</span>`;
  const parent=showParent&&tier==='micro'?patchParent(note.version):null;
  const launch=note.version==='10.0.0';
  const crest=launch?`<svg class="launch-star" viewBox="0 0 88 72" fill="none" stroke="currentColor" aria-hidden="true">
    <ellipse cx="44" cy="36" rx="40" ry="11" transform="rotate(-30 44 36)" opacity=".64"/>
    <circle cx="44" cy="36" r="23" opacity=".54" stroke-dasharray="45 7 13 7"/>
    <path d="M44 4 49 27 62 18 53 31 74 36 53 41 62 54 49 45 44 68 39 45 26 54 35 41 14 36 35 31 26 18 39 27Z" fill="#382914"/>
    <path fill="currentColor" stroke="none" d="M44 9 47 33 68 36 47 39 44 63 41 39 20 36 41 33Z"/>
    <circle cx="13" cy="55" r="2" fill="currentColor"/><path d="M73 11v10m-5-5h10M12 19v6m-3-3h6"/>
  </svg>`:'';
  const translatedSummary=note.translations?.[rivenLang()]||translatedPatchSummary(note.version);const localized=rivenLang()!=='en'&&translatedSummary;const patchBody=localized?`<p>${translatedSummary}</p><details class="patch-original"><summary>${rivenUi("English details")}</summary><p>${note.content}</p></details>`:`<p>${note.content}</p>`;
  return `<section class="patch-note ${tier}${tier==='minor'?' chapter':''}${launch?' launch':''}" aria-label="${rivenUi('Version')} ${note.version}, ${label}">${crest}<h3>${rivenUi('Version')} ${note.version}${tierBadge}</h3>${parent&&patchLevel(parent)!=='major'?`<small class="patch-context">${rivenUi("Part of Minor")} ${parent}</small>`:''}${patchBody}</section>`;
}
function patchGroups(){
  const groups=[];
  const parentMap=new Map();
  for(const note of PATCH_NOTES){
    if(patchLevel(note.version)==='micro')continue;
    const group={note,micros:[]};
    groups.push(group);
    // Accept both 9.0 and 9.6.0 as parents without changing their displayed versions.
    parentMap.set(note.version.replace(/^(\d+\.\d+)\.0$/,'$1'),group);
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
  return {note,haystack:[note.version,...Object.values(note.translations||{}),scratch.textContent,level,patchParent(note.version)||'',...Object.values(RIVEN_PATCH_SUMMARIES).map(a=>a[RIVEN_PATCH_VERSION_ORDER.indexOf(note.version)]||''),note.version==='5.0'?Object.values(RIVEN_PATCH_50).join(' '):'',note.version==='4.5'?Object.values(RIVEN_PATCH_45).join(' '):'',note.version==='4.4'?Object.values(RIVEN_PATCH_44).join(' '):''].join(' ').toLocaleLowerCase()};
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
function patchMatchCount(total){
  const lang=rivenLang();
  // The plural entry covers Polish "few" and Russian/Ukrainian "many".
  if(lang==='pl'||lang==='ru'||lang==='uk'){
    const form=new Intl.PluralRules(lang).select(total);
    if(lang==='pl'&&form==='many')return total+' pasujących aktualizacji';
    if(lang==='ru'&&form==='few')return total+' найденных обновления';
    if(lang==='uk'&&form==='few')return total+' відповідні оновлення';
    return total+rivenUi(form==='one'?' matching update':' matching updates');
  }
  return total+rivenUi(total===1?' matching update':' matching updates');
}
function filterPatchNotes(){
  const terms=$('patchSearch').value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const searching=terms.length>0;
  const results=$('patchSearchResults');
  $('patchNotesBrowse').hidden=searching;
  results.hidden=!searching;
  $('patchSearchStatus').hidden=!searching;
  if(!searching){results.innerHTML='';return;}
  const found=PATCH_SEARCH_INDEX.filter(item=>terms.every(term=>item.haystack.includes(term)))
    .sort((a,b)=>comparePatchNotes(b.note,a.note));
  results.innerHTML=found.length?found.map(item=>patchCard(item.note,true)).join(''):'<p class="patch-search-empty">'+rivenUi('No matching patch notes. Try a different version or keyword.')+'</p>';
  results.scrollTop=0;
  $('patchSearchStatus').textContent=patchMatchCount(found.length);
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
