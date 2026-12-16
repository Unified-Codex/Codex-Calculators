const setupOverlay=$('setupOverlay'),setupTitle=$('setupDialogTitle'),setupMessage=$('setupDialogMessage'),setupContent=$('setupDialogContent'),setupActions=$('setupDialogActions');
let setupDialogReturnFocus=null,setupDialogRevision=0;
function closeSetupDialog(){
  setupDialogRevision++;
  setupOverlay.hidden=true;
  setupContent.replaceChildren();
  setupActions.replaceChildren();
  if(setupDialogReturnFocus?.isConnected)setupDialogReturnFocus.focus();
  setupDialogReturnFocus=null;
}
function showSetupDialog(title,message){
  setupDialogRevision++;
  if(setupOverlay.hidden)setupDialogReturnFocus=document.activeElement;
  setupTitle.removeAttribute('data-localized');
  setupTitle.removeAttribute('title');
  setupTitle.removeAttribute('dir');
  setupTitle.textContent=rivenUi(title);
  setupMessage.textContent=message?rivenUi(message):'';
  setupContent.replaceChildren();
  setupActions.replaceChildren();
  setupOverlay.hidden=false;
  queueMicrotask(()=>{
    if(!setupOverlay.hidden)setupOverlay.querySelector('input,textarea,button')?.focus();
  });
}
function dialogButton(label,fn,primary=false){
  const button=document.createElement('button');
  button.type='button';button.textContent=rivenUi(label);
  if(primary)button.className='primary';
  button.addEventListener('click',fn);
  return button;
}
function editSavedSetups(change,done,failure){
  const revision=setupDialogRevision;
  window.codexPreferences.edit(SAVED_KEY,()=>{
    // The player may have cancelled while another tab held the lock.
    if(setupOverlay.hidden||revision!==setupDialogRevision)return;
    try{
      const list=readSavedSetups();
      if(!change(list))return;
      localStorage.setItem(SAVED_KEY,JSON.stringify(list));
    }catch{
      setupMessage.textContent=window.codexAccountText?.().failed||rivenUi(failure);
      return;
    }
    done();
  });
}
function saveNamedSetup(name,replace,snap=setupSnapshot()){
  if(!validateSnapshot(snap)){
    setupMessage.textContent=rivenUi('This setup cannot be saved. Choose a listed weapon name or clear the weapon name field, and check the selected stats.');
    return;
  }
  snap.name=name.trim();
  editSavedSetups(list=>{
    const idx=list.findIndex(x=>typeof x?.name==='string'&&x.name.toLowerCase()===snap.name.toLowerCase());
    if(replace&&JSON.stringify(list[idx])!==JSON.stringify(replace)){
      openSaveDialog(snap.name);
      setupMessage.textContent=rivenUi('That saved configuration could not be found. Refresh the list and try again.');
      return false;
    }
    if(idx>=0&&!replace){
      const original=list[idx];
      showSetupDialog('Replace saved setup?',rivenUi('A setup named "{name}" already exists. Replace it?').replace('{name}',()=>snap.name));
      setupActions.append(dialogButton('Cancel',()=>openSaveDialog(snap.name)),dialogButton('Replace',()=>saveNamedSetup(snap.name,original,snap),true));
      return false;
    }
    if(idx>=0)list.splice(idx,1);
    snap.savedAt=Date.now();
    list.unshift(snap);
    return true;
  },()=>{
    selectedRivenSave=snap;
    closeSetupDialog();setStatus(rivenUi('Saved configuration:')+' '+snap.name);
  },'Could not save. Browser storage may be full or unavailable.');
}
function openSaveDialog(prefill=''){
  showSetupDialog('Save Riven Configuration',window.codexAccountText?.().name||'Give this setup a name so you can find it again on this device.');
  const label=document.createElement('label'),input=document.createElement('input');
  label.htmlFor='setupNameInput';label.textContent=rivenUi('Configuration name');
  input.id='setupNameInput';input.type='text';input.maxLength=80;input.autocomplete='off';
  input.placeholder='Torid · '+rivenLabel('Critical Chance')+' / '+rivenLabel('Multishot');
  input.value=prefill;setupContent.append(label,input);
  function submit(){
    const name=input.value.trim();
    if(name){saveNamedSetup(name,false);return}
    setupMessage.textContent=rivenUi('Enter a name for this configuration.');input.focus();
  }
  setupActions.append(dialogButton('Cancel',closeSetupDialog),dialogButton('Save Setup',submit,true));
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit()}});
}
function deleteSaved(item){
  editSavedSetups(current=>{
    const original=JSON.stringify(item);
    const target=current.findIndex(x=>JSON.stringify(x)===original);
    if(target<0){
      openLoadDialog();
      setupMessage.textContent=rivenUi('That saved configuration could not be found. Refresh the list and try again.');
      return false;
    }
    current.splice(target,1);
    return true;
  },()=>{
    openLoadDialog();setStatus(rivenUi('Saved configuration deleted.'));
  },'Could not delete the configuration because browser storage is unavailable.');
}
function rivenSenderText(name){
  return rivenUi('Riven from {name}').replace('{name}',(window.codexLtrText||String)(name));
}
function savedRow(item,index){
  const row=document.createElement('div');row.className='saved-item';
  const load=dialogButton('',()=>{
    if(applySnapshot(item)){selectedRivenSave=item;closeSetupDialog();setStatus(rivenUi('Loaded configuration:')+' '+item.name)}
    else setupMessage.textContent=rivenUi('That saved configuration could not be loaded.');
  });
  load.className='saved-load';
  const label=document.createElement('span'),meta=document.createElement('small');
  label.textContent=item.name||rivenUi('Saved setup')+' '+(index+1);
  meta.textContent=item.weaponName||rivenLabel(W[item.w]||'Riven setup');
  label.dir='auto';
  if(typeof item.sharedBy==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(item.sharedBy)){
    const sender=document.createElement('small');
    sender.className='saved-sender';
    sender.textContent=rivenSenderText(item.sharedBy);
    load.title=sender.textContent;
    load.setAttribute('aria-label',[label.textContent,meta.textContent,sender.textContent].join(' · '));
    meta.className='saved-weapon';
    label.append(meta,sender);
  }else label.append(meta);
  load.append(label);row.append(load);
  if(typeof window.codexSendShare==='function'){
    const send=dialogButton(window.codexShareText('send'),()=>sendRivenSetup(item));
    send.className='saved-send';
    send.setAttribute('aria-label',send.textContent+' · '+item.name);
    row.append(send);
  }
  const del=dialogButton('Delete',()=>{
    showSetupDialog('Delete saved configuration?',window.codexAccountText?.().remove||rivenUi('Delete "{name}" from this browser?').replace('{name}',()=>item.name||rivenUi('this setup')));
    setupActions.append(dialogButton('Cancel',openLoadDialog),dialogButton('Delete',()=>deleteSaved(item),true));
  });
  del.className='saved-delete';row.append(del);return row;
}
function openLoadDialog(){
  const list=getSaved();
  const empty=list?(window.codexAccountText?.().empty||'No saved configurations in this browser yet.'):'That saved configuration could not be loaded.';
  showSetupDialog('Load Saved Configuration',list?.length?'Choose a saved setup to restore.':empty);
  if(list?.length){
    const wrap=document.createElement('div');wrap.className='saved-list';
    wrap.append(...list.map(savedRow));setupContent.append(wrap);
  }
  setupActions.append(dialogButton('Close',closeSetupDialog));
}
document.addEventListener('calculator-view-change',e=>{
  if(e.detail.view==='riven')return;
  if(!setupOverlay.hidden){setupDialogReturnFocus=null;closeSetupDialog()}
  else setupDialogRevision++; // Discard a pending clipboard fallback on navigation.
});
$('saveSetupBtn').addEventListener('click',()=>openSaveDialog());
$('loadSetupBtn').addEventListener('click',openLoadDialog);
$('saveSetupBtn').disabled=$('loadSetupBtn').disabled=false;
setupOverlay.addEventListener('click',e=>{if(e.target===setupOverlay)closeSetupDialog()});
document.addEventListener('keydown',e=>{
  if(setupOverlay.hidden)return;
  if(e.key==='Escape'){e.preventDefault();closeSetupDialog();return}
  if(e.key!=='Tab')return;
  const entries=[...setupOverlay.querySelectorAll('button:enabled,input:enabled,textarea:enabled')].filter(el=>el.getClientRects().length);
  const first=entries[0],last=entries.at(-1),active=document.activeElement;
  if(!setupOverlay.contains(active)||active===(e.shiftKey?first:last)){
    e.preventDefault();(e.shiftKey?last:first)?.focus();
  }
});
