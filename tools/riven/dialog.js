const setupOverlay=$('setupOverlay'),setupTitle=$('setupDialogTitle'),setupMessage=$('setupDialogMessage'),setupContent=$('setupDialogContent'),setupActions=$('setupDialogActions');
let setupDialogReturnFocus=null;
function closeSetupDialog(){
  setupOverlay.hidden=true;
  setupContent.replaceChildren();
  setupActions.replaceChildren();
  if(setupDialogReturnFocus?.isConnected)setupDialogReturnFocus.focus();
  setupDialogReturnFocus=null;
}
function showSetupDialog(title,message){
  if(setupOverlay.hidden)setupDialogReturnFocus=document.activeElement;
  setupTitle.textContent=rivenUi(title);
  setupMessage.textContent=message?rivenUi(message):'';
  setupContent.replaceChildren();
  setupActions.replaceChildren();
  setupOverlay.hidden=false;
  queueMicrotask(()=>{
    if(!setupOverlay.hidden)setupOverlay.querySelector('input,button')?.focus();
  });
}
function dialogButton(label,fn,primary=false){
  const button=document.createElement('button');
  button.type='button';button.textContent=rivenUi(label);
  if(primary)button.className='primary';
  button.addEventListener('click',fn);
  return button;
}
function saveNamedSetup(name,replace){
  const list=getSaved(),snap=setupSnapshot();
  if(!validateSnapshot(snap)){
    setupMessage.textContent=rivenUi('This setup cannot be saved. Choose a listed weapon name or clear the weapon name field, and check the selected stats.');
    return;
  }
  snap.name=name.trim();snap.savedAt=Date.now();
  const idx=list.findIndex(x=>typeof x.name==='string'&&x.name.toLowerCase()===snap.name.toLowerCase());
  if(idx>=0&&!replace){
    showSetupDialog('Replace saved setup?',rivenUi('A setup named')+' "'+snap.name+'" '+rivenUi('already exists. Replace it?'));
    setupActions.append(dialogButton('Cancel',()=>openSaveDialog(snap.name)),dialogButton('Replace',()=>saveNamedSetup(snap.name,true),true));
    return;
  }
  if(idx>=0)list.splice(idx,1);
  list.unshift(snap);
  try{
    localStorage.setItem(SAVED_KEY,JSON.stringify(list));
    closeSetupDialog();setStatus(rivenUi('Saved configuration:')+' '+snap.name);
  }catch{
    setupMessage.textContent=window.codexAccountText?.().failed||rivenUi('Could not save. Browser storage may be full or unavailable.');
    setupActions.append(dialogButton('Close',closeSetupDialog));
  }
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
  const current=getSaved();
  const target=current.findIndex(x=>x.savedAt===item.savedAt&&x.name===item.name);
  if(target<0){
    openLoadDialog();
    setupMessage.textContent=rivenUi('That saved configuration could not be found. Refresh the list and try again.');
    return;
  }
  current.splice(target,1);
  try{
    localStorage.setItem(SAVED_KEY,JSON.stringify(current));
    openLoadDialog();setStatus(rivenUi('Saved configuration deleted.'));
  }catch{
    setupMessage.textContent=window.codexAccountText?.().failed||rivenUi('Could not delete the configuration because browser storage is unavailable.');
    const close=dialogButton('Close',closeSetupDialog);
    setupActions.replaceChildren(close);close.focus();
  }
}
function savedRow(item,index){
  const row=document.createElement('div');row.className='saved-item';
  const load=dialogButton('',()=>{
    if(applySnapshot(item)){closeSetupDialog();setStatus(rivenUi('Loaded configuration:')+' '+item.name)}
    else setupMessage.textContent=rivenUi('That saved configuration could not be loaded.');
  });
  load.className='saved-load';
  const label=document.createElement('span'),meta=document.createElement('small');
  label.textContent=item.name||rivenUi('Saved setup')+' '+(index+1);
  meta.textContent=item.weaponName||rivenLabel(W[item.w]||'Riven setup');
  label.append(meta);load.append(label);
  const del=dialogButton('Delete',()=>{
    showSetupDialog('Delete saved configuration?',window.codexAccountText?.().remove||rivenUi('Delete')+' "'+(item.name||rivenUi('this setup'))+'" '+rivenUi('from this browser?'));
    setupActions.append(dialogButton('Cancel',openLoadDialog),dialogButton('Delete',()=>deleteSaved(item),true));
  });
  del.className='saved-delete';row.append(load,del);return row;
}
function openLoadDialog(){
  const list=getSaved();
  showSetupDialog('Load Saved Configuration',list.length?'Choose a saved setup to restore.':window.codexAccountText?.().empty||'No saved configurations in this browser yet.');
  if(list.length){
    const wrap=document.createElement('div');wrap.className='saved-list';
    wrap.append(...list.map(savedRow));setupContent.append(wrap);
  }
  setupActions.append(dialogButton('Close',closeSetupDialog));
}
document.addEventListener('calculator-view-change',e=>{
  if(e.detail.view!=='riven'&&!setupOverlay.hidden){setupDialogReturnFocus=null;closeSetupDialog()}
});
$('saveSetupBtn').addEventListener('click',()=>openSaveDialog());
$('loadSetupBtn').addEventListener('click',openLoadDialog);
$('saveSetupBtn').disabled=$('loadSetupBtn').disabled=false;
setupOverlay.addEventListener('click',e=>{if(e.target===setupOverlay)closeSetupDialog()});
document.addEventListener('keydown',e=>{
  if(setupOverlay.hidden)return;
  if(e.key==='Escape'){e.preventDefault();closeSetupDialog();return}
  if(e.key!=='Tab')return;
  const entries=[...setupOverlay.querySelectorAll('button:enabled,input:enabled')].filter(el=>el.getClientRects().length);
  const first=entries[0],last=entries.at(-1),active=document.activeElement;
  if(!setupOverlay.contains(active)||active===(e.shiftKey?first:last)){
    e.preventDefault();(e.shiftKey?last:first)?.focus();
  }
});
