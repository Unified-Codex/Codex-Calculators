// Account-owned invitations. Tool data enters a preview only after the
// recipient explicitly opens a message. The frame cannot select a recipient.
const shareBox=$('shareDialog'),shareTrigger=$('openInbox');
const inboxText=()=>inboxWords(document.documentElement.lang);
let inboxPage='friends',shareDraft=null,shareSerial=0,shareBusy=false,shareTimer,shareRefresh=false;
let inboxCount=0,incomingCount=0,shareView=tool;
const isHandle=name=>typeof name==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(name);
const contactsOf=(profile,key)=>Array.isArray(profile?.[key])?profile[key].filter(isHandle):[];
const sharingReady=()=>onNew&&active&&!signingOut;
function inboxLabelsUpdate(){
  const w=inboxText();
  for(const el of document.querySelectorAll('[data-inbox]'))el.textContent=w[el.dataset.inbox];
  $('friendSearch').placeholder=w.searchFriends;
  $('friendSearch').setAttribute('aria-label',w.searchFriends);
  const draft=inboxPage==='compose'?shareDraft:null;
  const type=draft?w[draft.kind]:inboxPage==='account'?words[19]:inboxPage==='inbox'?w.inbox:w.friends;
  $('inboxTitle').textContent=draft?.title||type;
  $('shareKind').hidden=!draft?.title||draft.title===type;
  $('shareKind').textContent=$('shareKind').hidden?'':type;
  $('shareAuthor').textContent=publicName?w.as.replace('{name}',publicName):'';
  const total=inboxCount+incomingCount;
  $('inboxBadge').hidden=!total;$('inboxBadge').textContent=total?String(total):'';
  $('friendsTab').textContent=w.friends+(incomingCount?' ('+incomingCount+')':'');
  $('inboxTab').textContent=w.inbox+(inboxCount?' ('+inboxCount+')':'');
  shareTrigger.toggleAttribute('data-waiting',total>0);
  const label=accountFriends[document.documentElement.lang]||'Account & Friends';
  $('accountFriendsLabel').textContent=label;
  shareTrigger.title=[label,incomingCount&&w.incoming+' ('+incomingCount+')',
    inboxCount&&w.inbox+' ('+inboxCount+')'].filter(Boolean).join(' · ');
  shareTrigger.setAttribute('aria-label',shareTrigger.title);
}
function inboxMessage(text){$('inboxStatus').textContent=text||''}
function inboxToast(text){
  clearTimeout(shareTimer);
  const el=$('shareToast');
  el.textContent=text;el.hidden=false;
  shareTimer=setTimeout(()=>{el.hidden=true;el.textContent=''},5000);
}
function refreshInboxCount(profile){
  if(!sharingReady())return;
  inboxCount=Number.isInteger(profile?.inboxCount)?Math.max(0,Math.min(32,profile.inboxCount)):0;
  incomingCount=contactsOf(profile,'incoming').length;
  inboxLabelsUpdate();queueMicrotask(syncInboxFeed);
}
function shareSaveResult(ok){
  inboxToast(inboxText()[ok?'saved':'failed']);
  if(ok)void readProfile();
}
function cancelShareTask(){
  ++shareSerial;shareBusy=false;shareRefresh=false;
  for(const el of shareBox.querySelectorAll('[inert]'))el.inert=false;
  shareBox.removeAttribute('aria-busy');
}
function closeShares(){
  cancelShareTask();
  shareDraft=null;
  for(const dialog of [...$('legalDialogs').querySelectorAll('dialog[open]')].reverse())dialog.close();
  resetDelete();
  $('accountPane').hidden=true;
  $('closeInbox').disabled=$('disclaimersOpen').disabled=false;
  $('friendField').value='';$('shareRecipient').replaceChildren();
  $('friendSearch').value='';$('friendCount').textContent='';
  $('friendContacts').hidden=$('friendNone').hidden=$('friendNoMatch').hidden=true;
  $('friendResults').scrollTop=0;
  for(const id of ['friendIncoming','friendRows','friendOther','inboxList'])$(id).replaceChildren();
  $('inboxTitle').textContent='';$('shareKind').textContent='';
  $('shareAuthor').textContent='';inboxMessage('');
  if(shareBox.open)shareBox.close();
}
function resetSharing(){
  closeShares();clearTimeout(shareTimer);
  $('shareToast').hidden=true;$('shareToast').textContent='';
  inboxCount=incomingCount=0;inboxLabelsUpdate();stopInboxFeed();
}
function shareElement(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function inboxButton(label,click,primary=false){
  const node=shareElement('button',inboxText()[label],primary?'inbox-primary':'');
  node.type='button';node.onclick=click;node.dataset.action=label;node.dataset.inbox=label;
  return node;
}
function inboxRow(name,type,subtitle,title){
  const row=shareElement('div',undefined,'inbox-item'),main=shareElement('div'),actions=shareElement('div',undefined,'actions');
  const by=shareElement('bdi',name);by.dir='ltr';
  if(type){
    const heading=shareElement('strong',title||type);
    heading.dir='auto';
    main.append(heading);
    if(title){
      heading.title=name;
      by.className='inbox-sender';
      if(title!==type)main.append(shareElement('span',type,'inbox-kind'));
    }
  }
  main.append(by);
  if(subtitle)main.append(shareElement('small',subtitle));
  row.append(main,actions);return {row,actions,main};
}
function displayInbox(entries){
  const list=$('inboxList'),w=inboxText();
  list.replaceChildren();
  const date=new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'medium',timeStyle:'short'});
  for(const entry of entries){
    if(!validShareReview({...entry,payload:'x'})||entry.created>8640000000000000)continue;
    const {id,kind,from,created,title}=entry;
    const {row,actions,main}=inboxRow(from,w[kind],date.format(created),title);
    const type=main.querySelector(title?'.inbox-kind':'strong');
    if(type)type.dataset.inbox=kind;
    main.id='share-info-'+id;
    const review=inboxButton('review',()=>void shareTask(async(run,call)=>{
      const data=await call('reviewShare',{id});
      if(!data)return;
      if(data.share?.id!==id||data.share.from!==from||data.share.kind!==kind||data.share.title!==title||!validShareReview(data.share)){
        inboxMessage(w.missing);return;
      }
      if(await sendReview(data.share)){if(run())closeShares()}
      else if(run())inboxMessage(w.unavailable);
    }),true);
    const decline=inboxButton('decline',()=>void shareTask(async(run,call)=>{
      const data=await call('finishShare',{id});
      if(data?.ok){row.remove();shareRefresh=true}
    }));
    review.dataset.review=id;decline.dataset.decline=id;
    for(const action of [review,decline])action.setAttribute('aria-describedby',main.id);
    actions.append(review,decline);list.append(row);
  }
  if(!list.children.length)list.append(shareElement('p',w.empty));
}
function filterFriends(){
  const rows=$('friendRows').children,query=$('friendSearch').value.trim().toLowerCase();
  let matches=0;
  for(const row of rows){
    row.hidden=!row.querySelector('bdi').textContent.toLowerCase().includes(query);
    if(!row.hidden)matches++;
  }
  $('friendCount').textContent=query?matches+' / '+rows.length:String(rows.length);
  $('friendNoMatch').hidden=!query||matches>0;
}
function displayFriends(profile){
  const scroll=$('friendResults').scrollTop;
  for(const id of ['friendIncoming','friendRows','friendOther'])$(id).replaceChildren();
  const groups=[
    ['incoming','friendIncoming',['accept','decline','block']],
    ['friends','friendRows',['remove','block']],
    ['outgoing','friendOther',['cancel']],
    ['blocked','friendOther',['unblock']]
  ];
  let empty=true;
  for(const [key,target,buttons] of groups){
    const names=contactsOf(profile,key);
    if(!names.length)continue;
    empty=false;
    const list=$(target);
    if(key!=='friends'){
      const group=shareElement('h2',inboxText()[key]);group.dataset.inbox=key;list.append(group);
    }
    for(const name of names){
      const {row,actions,main}=inboxRow(name);
      main.id='contact-'+key+'-'+list.childElementCount;
      for(const action of buttons){
        const control=inboxButton(action,()=>{
          const w=inboxText();
          if((action==='remove'||action==='block')&&!window.confirm(name+' · '+w[action]+'?\n'+w.removeHint))return;
          friendAction(action,name);
        },action==='accept');
        control.setAttribute('aria-describedby',main.id);
        actions.append(control);
      }
      list.append(row);
    }
  }
  $('friendNone').hidden=!empty;
  $('friendContacts').hidden=!$('friendRows').childElementCount;
  if($('friendContacts').hidden)$('friendSearch').value='';
  filterFriends();
  $('friendResults').scrollTop=scroll;
}
function friendAction(action,name){
  if(!isHandle(name)){inboxMessage(inboxText().invalid);return}
  void shareTask(async(run,call)=>{
    const result=await call(action,{name});
    if(!result)return;
    if(action==='request')$('friendField').value='';
    if(acceptProfile(result,true))displayFriends(result.profile);
  });
}
function showRecipients(profile){
  const list=$('shareRecipient'),names=contactsOf(profile,'friends');
  const previous=list.value;
  list.replaceChildren(new Option(inboxText().choose,''));
  for(const name of names)list.add(new Option(name,name));
  if(names.includes(previous))list.value=previous;
  list.disabled=!names.length;
  $('shareSend').disabled=!list.value;
  if(!names.length)inboxMessage(inboxText().none);
}
async function shareTask(work,{reading=false}={}){
  if(!sharingReady()||!shareBox.open||shareBusy)return;
  const id=++shareSerial,session=binding;
  const current=()=>shareSerial===id&&shareBox.open&&session===binding&&sharingReady();
  shareBusy=true;inboxMessage('');
  const panels=[$('inboxList'),$('friendPane'),$('shareCompose'),$('friendsTab'),$('inboxTab'),$('inboxRefresh'),$('backToShare')];
  if(!reading)panels.push($('accountTab'));
  const disable=value=>{for(const el of panels)el.inert=value};
  disable(true);shareBox.setAttribute('aria-busy','true');
  const call=async(action,fields={})=>{
    if(!current())return;
    const reply=await (action==='list'?profileList():request('portau',{binding,action,...fields}));
    if(!current())return;
    if(!reply||reply.problem||reply.error){
      const issue=['limit','invalid','missing'].includes(reply?.problem)?reply.problem:'unavailable';
      inboxMessage(inboxText()[issue]);return;
    }
    return reply;
  };
  try{await work(current,call)}
  catch{if(current())inboxMessage(inboxText().unavailable)}
  finally{
    if(current()){
      shareBusy=false;disable(false);shareBox.removeAttribute('aria-busy');
      if(shareRefresh){shareRefresh=false;void loadShares(inboxPage)}
    }
  }
}
function selectSharePage(next){
  inboxPage=next;
  inboxLabelsUpdate();
  $('shareTabs').hidden=next==='compose'||!onNew;
  $('inboxRefresh').hidden=next==='account';
  $('accountTab').setAttribute('aria-pressed',String(next==='account'));
  $('backToShare').hidden=next==='compose'||!shareDraft;
  $('inboxTab').setAttribute('aria-pressed',String(next==='inbox'));
  $('friendsTab').setAttribute('aria-pressed',String(next==='friends'));
}
function loadShares(next){
  if(!active||signingOut||!shareBox.open)return;
  if(shareBusy&&next!=='account')return;
  // The account pane remains available even if the friends directory is slow or offline.
  if(shareBusy)cancelShareTask();
  if(inboxPage==='account'&&next!=='account')resetDelete();
  // Use the last known count immediately, then check the latest profile on
  // this click. A request alone belongs in Friends. Never switch a manual tab.
  const automatic=next==='auto';
  const choose=()=>automatic?(inboxCount?'inbox':'friends'):next;
  selectSharePage(choose());
  $('nameNeeded').hidden=true;
  for(const id of ['inboxPane','friendPane','shareCompose'])$(id).hidden=true;
  $('accountPane').hidden=next!=='account';
  if(next==='account'){
    inboxMessage('');
    renderHandle();
    if(publicName===null)void readProfile();
    return;
  }
  return shareTask(async(run,call)=>{
    const data=await call('list');
    if(!data||!acceptProfile(data))return;
    if(inboxPage!==choose())selectSharePage(choose());
    if(!publicName){$('nameNeeded').hidden=false;return}
    if(inboxPage==='compose'){
      showRecipients(data.profile);$('shareCompose').hidden=false;
    }else if(inboxPage==='friends'){
      displayFriends(data.profile);$('friendPane').hidden=false;
    }else{
      const result=await call('inbox');
      if(!Array.isArray(result?.inbox)){if(run()&&result)inboxMessage(inboxText().unavailable);return}
      // A share may expire or be accepted elsewhere between the two reads.
      if(automatic&&!result.inbox.length){
        inboxCount=0;selectSharePage('friends');displayFriends(data.profile);$('friendPane').hidden=false;return;
      }
      displayInbox(result.inbox);$('inboxPane').hidden=false;
      inboxCount=result.inbox.length;inboxLabelsUpdate();
    }
  },{reading:true});
}
function showShares(draft=null){
  if(!active||signingOut||(draft&&!onNew)||shareBox.open||document.querySelector('dialog[open]'))return;
  shareDraft=draft;
  shareBox.showModal();
  void loadShares(!onNew?'account':draft?'compose':'auto');
}
function openSend(kind,payload,title){
  if(validShareBody(kind,payload,title))showShares({kind,payload,title});
}
shareTrigger.onclick=()=>showShares();
$('closeInbox').onclick=()=>{if(!signingOut)closeShares()};
shareBox.oncancel=event=>{event.preventDefault();if(!signingOut)closeShares()};
$('accountTab').onclick=()=>loadShares('account');
$('inboxTab').onclick=()=>loadShares('inbox');
$('friendsTab').onclick=$('shareContacts').onclick=()=>loadShares('friends');
$('backToShare').onclick=()=>loadShares('compose');
$('inboxRefresh').onclick=()=>loadShares(inboxPage);
$('shareClaim').onclick=()=>showHandle();
handleDialog.addEventListener('close',()=>{if(shareBox.open&&publicName)void loadShares(inboxPage)});
$('friendAdd').onclick=()=>friendAction('request',$('friendField').value.trim());
$('friendField').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();$('friendAdd').click()}};
$('friendSearch').oninput=()=>{filterFriends();$('friendResults').scrollTop=0};
$('friendSearch').onkeydown=e=>{
  if(e.key==='Escape'&&!e.isComposing&&e.currentTarget.value){
    e.preventDefault();e.stopPropagation();
    e.currentTarget.value='';filterFriends();$('friendResults').scrollTop=0;
  }
};
$('shareRecipient').onchange=()=>{$('shareSend').disabled=!$('shareRecipient').value};
$('shareSend').onclick=()=>{
  const name=$('shareRecipient').value;
  if(!shareDraft||!isHandle(name))return;
  void shareTask(async(run,call)=>{
    const result=await call('sendShare',{name,...shareDraft});
    if(result?.ok){closeShares();inboxToast(inboxText().sent.replace('{name}',name))}
    else if(run()&&result)inboxMessage(inboxText().unavailable);
  });
};
$('logout').before(shareTrigger);shareTrigger.hidden=false;
inboxLabelsUpdate();
document.addEventListener('codex-language-changed',inboxLabelsUpdate);

// Reuse PortAu's one-use private event stream. Only a change signal travels
// on the socket. Fetch the actual inbox through the authenticated parent.
let shareSocket,shareConnecting=false,feedEpoch=0,feedRetry,feedFailures=0,feedReading=false,feedDirty=false;
function stopInboxFeed(){
  feedEpoch++;clearTimeout(feedRetry);shareConnecting=false;feedReading=false;feedDirty=false;
  if(shareSocket){shareSocket.onmessage=shareSocket.onclose=null;shareSocket.close();shareSocket=null}
}
function wantsInboxFeed(){
  return sharingReady()&&publicName&&shareView!=='portau'&&!document.hidden&&navigator.onLine!==false;
}
function inboxViewChanged(view){
  shareView=view;syncInboxFeed();
}
async function inboxChanged(){
  if(!wantsInboxFeed())return;
  if(feedReading){feedDirty=true;return}
  const epoch=feedEpoch;
  feedReading=true;
  try{
    if(!shareBox.open){await readProfile();return}
    if(shareBusy){shareRefresh=true;return}
    if(inboxPage==='inbox'){await loadShares('inbox');return}
    // Don't steal focus from a player typing a name or choosing a recipient.
    const result=await request('portau',{binding,action:'list'});
    if(epoch!==feedEpoch||!shareBox.open||shareBusy||!result.profile)return;
    if(acceptProfile(result)){
      if(inboxPage==='friends')displayFriends(result.profile);
      else if(inboxPage==='compose')showRecipients(result.profile);
    }
  }finally{
    if(epoch===feedEpoch){
      feedReading=false;
      if(feedDirty){feedDirty=false;void inboxChanged()}
    }
  }
}
function retryInboxFeed(){
  stopInboxFeed();
  if(wantsInboxFeed()&&feedFailures<5){
    const delay=900*2**feedFailures++;
    feedRetry=setTimeout(syncInboxFeed,delay);
  }
}
async function syncInboxFeed(){
  if(!wantsInboxFeed()){stopInboxFeed();return}
  if(shareSocket||shareConnecting)return;
  const epoch=++feedEpoch;shareConnecting=true;
  const grant=await request('portau',{binding,action:'watch'});
  if(epoch!==feedEpoch)return;
  shareConnecting=false;
  if(!wantsInboxFeed())return;
  if(!/^[0-9a-f]{32}$/.test(grant.ticket||'')){
    if(grant.error||grant.problem)retryInboxFeed();
    return;
  }
  try{
    const base=document.querySelector('meta[name="portau-endpoint"]').content;
    const ws=shareSocket=new WebSocket(base.replace(/^http/,'ws')+'/events',['portau-events',grant.ticket]);
    feedRetry=setTimeout(retryInboxFeed,12000);
    ws.onmessage=event=>{
      if(epoch!==feedEpoch)return;
      if(event.data==='ready'){clearTimeout(feedRetry);feedFailures=0}
      if(event.data==='changed'||event.data==='ready')void inboxChanged();
    };
    ws.onclose=event=>{
      if(epoch!==feedEpoch)return;
      if(event.code===4003){stopInboxFeed();void readProfile()}
      else retryInboxFeed();
    };
  }catch{retryInboxFeed()}
}
function resumeInboxFeed(){feedFailures=0;void syncInboxFeed()}
document.addEventListener('visibilitychange',resumeInboxFeed);
window.addEventListener('online',resumeInboxFeed);
window.addEventListener('offline',stopInboxFeed);
window.addEventListener('pagehide',stopInboxFeed);
window.addEventListener('pageshow',resumeInboxFeed);
