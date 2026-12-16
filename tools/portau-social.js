// Private Portau controls live only in an active signed-in menu. The account
// parent owns authentication and the game relay receives any reserved seat.
window.portauSocial=function(root,conn){
  'use strict';
  if(typeof conn.social!=='function')return {show(){}};
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const toggle=node('button'),panel=node('div'),status=node('p'),body=node('div');
  const title=node('span'),badge=node('span');
  badge.id='ptSocialBadge';badge.setAttribute('aria-live','polite');badge.setAttribute('aria-atomic','true');
  toggle.append(title,badge);
  toggle.type='button';toggle.id='ptSocialToggle';
  panel.id='ptSocialPanel';panel.hidden=true;
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('aria-expanded','false');
  root.setAttribute('aria-labelledby',toggle.id);
  status.id='ptSocialStatus';status.tabIndex=-1;status.setAttribute('role','status');
  panel.append(status,body);root.append(toggle,panel);

  let words,profile,issue='',draft='',pending=false,visible=false,generation=0;
  let reading=false,dirty=false,live=false,stale=false,retry;
  const order=['wins','losses','draws','points','bestScore','streak','bestStreak'];
  const namePattern=/^[A-Za-z0-9_]{3,20}$/;
  function button(action,click,primary=false){
    const el=node('button',words[action],primary?'pt-primary':'');
    el.type='button';el.dataset.action=action;el.onclick=click;
    return el;
  }
  function message(key){
    issue=key;
    status.textContent=words[key]||'';
    status.classList.toggle('pt-problem',!!key&&key!=='loading');
  }
  function counts(){
    const notices=[];
    for(const key of ['invites','incoming']){
      const names=profile?.[key];
      if(names?.length)notices.push(words[key]+' · '+names.length+(names.length===1?' — '+names[0]:''));
    }
    const label=notices.join('  /  ');
    if(badge.textContent!==label)badge.textContent=label;
    toggle.classList.toggle('pt-attention',!!label);
  }
  // Patch only changed sections. An incoming invitation must never steal
  // focus, clear a partial name or dismiss an open erase confirmation.
  function apply(next){
    const previous=profile;profile=next;
    counts();
    if(panel.hidden)return;
    if(!profile&&!previous&&body.querySelector('[data-action="claim"]'))return;
    if(!profile||!previous||previous.name!==profile.name||!body.querySelector('.pt-record')){
      draw();return;
    }
    for(const [key,actions] of Object.entries(groups)){
      if(previous[key].join('|')!==profile[key].join('|'))contacts(key,actions);
    }
    body.querySelector('.pt-expiry').hidden=!profile.friends.length&&!profile.invites.length;
    for(const key of order){
      const el=body.querySelector('[data-stat="'+key+'"]');
      if(el.textContent!==String(profile.stats[key]))el.textContent=profile.stats[key];
    }
  }
  async function refresh(allowRetry=true){
    if(!visible||pending||reading||!dirty)return;
    clearTimeout(retry);
    const serial=generation;
    reading=true;dirty=false;
    try{
      let data;
      try{data=await conn.social('list')}catch{}
      if(!visible||serial!==generation)return;
      if(data&&!data.problem&&data.profile!==undefined){
        stale=false;
        if(issue==='unavailable'||issue==='loading')message('');
        apply(data.profile);
      }else{
        stale=true;
        if(!panel.hidden){
          message('unavailable');
          if(profile===undefined)draw();
        }
        // Retry only the missed snapshot. Never repeat a player action or poll an idle menu.
        if(allowRetry&&!dirty)retry=setTimeout(()=>{
          if(!visible||serial!==generation)return;
          dirty=true;void refresh(false);
        },1000);
      }
    }finally{
      reading=false;
      if(dirty)void refresh();
    }
  }
  function update(state){
    if(!visible)return;
    if(state==='empty'){
      live=false;
      if(!pending){generation++;dirty=false;stale=false;clearTimeout(retry);message('');apply(null)}
      else dirty=true;
      return;
    }
    live=state!=='offline';
    dirty=true;void refresh();
  }
  async function run(action,name){
    try{await perform(action,name)}finally{if(dirty)void refresh()}
  }
  async function perform(action,name){
    if(pending||!visible||panel.hidden)return;
    clearTimeout(retry);
    const serial=++generation;
    const origin=body.contains(document.activeElement)?document.activeElement:null;
    pending=true;body.inert=true;body.setAttribute('aria-busy','true');
    toggle.disabled=action==='invite'||action==='join';
    message('loading');
    let reply;
    try{reply=await conn.social(action,name)}catch{}
    // A result from an earlier menu must not replace a newer session.
    if(serial!==generation)return;
    pending=false;toggle.disabled=false;body.inert=false;body.removeAttribute('aria-busy');
    const problem=reply?.problem;
    if(problem||!reply||(!reply.started&&!Object.hasOwn(reply,'profile'))){
      message(['taken','missing','limit','invalid','expired'].includes(problem)?problem:'unavailable');
      if(reply?.profile&&['expired','missing'].includes(problem)){
        profile=reply.profile;draw();
      }else if(profile===undefined)draw();
      if(origin&&document.activeElement===document.body)status.focus();
      return;
    }
    message('');
    if(reply.started)return;
    profile=reply.profile;stale=false;
    if(['claim','request','erase'].includes(action))draft='';
    draw();
    if(origin&&document.activeElement===document.body){
      const target=action==='request'||action==='erase'?'input':'[data-action="list"]';
      body.querySelector(target)?.focus({preventScroll:true});
    }
  }

  function entry(){
    const action=profile?'request':'claim';
    const field=node('input'),row=node('div',null,'pt-social-row');
    const label=node('label',profile?words.friendName:words.username);
    field.id=label.htmlFor='ptSocialName';field.value=draft;
    field.dir='ltr';field.autocomplete='off';field.spellcheck=false;
    field.setAttribute('autocapitalize','none');
    const help=node('p',words.format,'pt-note');help.id='ptSocialFormat';
    field.setAttribute('aria-describedby',help.id);
    field.oninput=()=>{draft=field.value;message('')};
    function submit(){
      const name=field.value.trim();
      if(!namePattern.test(name)){message('invalid');field.focus();return}
      run(action,name);
    }
    // The signed-in sandbox does not allow form submissions.
    field.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();submit()}
    };
    row.append(field,button(action,submit,true));
    body.append(label,row,help);
  }

  function record(){
    const stats=node('dl',null,'pt-record');
    stats.setAttribute('aria-label',words.record);
    for(const key of order){
      const cell=node('div'),value=node('dd',String(profile.stats[key]));
      value.dataset.stat=key;
      cell.append(node('dt',words[key]),value);
      stats.append(cell);
    }
    body.append(stats);
  }
  const groups={
    invites:['join','dismiss'],incoming:['accept','decline','block'],
    friends:['invite','remove','block'],outgoing:['cancel'],blocked:['unblock']
  };
  function contacts(key,actions=groups[key]){
    const names=profile[key];
    const previous=body.querySelector('[data-group="'+key+'"]');
    const group=node('section');
    group.dataset.group=key;
    group.hidden=!names.length&&key!=='friends';
    group.append(node('h3',words[key]+' · '+names.length));
    if(!names.length)group.append(node('p',words.empty,'pt-note'));
    const list=node('ul');
    for(const name of names){
      const item=node('li',null,'pt-social-row'),controls=node('div',null,'pt-social-row');
      item.dataset.player=name;
      for(const action of actions){
        const control=button(action,()=>run(action,name),['invite','join','accept'].includes(action));
        control.setAttribute('aria-label',words[action]+' · '+name);
        controls.append(control);
      }
      item.append(node('bdi',name),controls);
      list.append(item);
    }
    if(names.length)group.append(list);
    if(previous)previous.replaceWith(group);else body.append(group);
  }

  function eraseControls(){
    const footer=node('div',null,'pt-erase'),ask=node('div');
    const erase=button('erase',()=>{
      erase.hidden=true;ask.hidden=false;cancel.focus();
    });
    const cancel=button('cancel',()=>{
      ask.hidden=true;erase.hidden=false;erase.focus();
    });
    cancel.dataset.action='keep';
    const confirm=button('confirm',()=>run('erase'));
    confirm.id='ptSocialEraseConfirm';
    const actions=node('div',null,'pt-social-row');
    actions.append(cancel,confirm);
    ask.hidden=true;
    ask.append(node('p',words.warning),actions);
    footer.append(erase,ask);body.append(footer);
  }

  function draw(){
    counts();
    body.replaceChildren();
    if(panel.hidden)return;
    if(profile===undefined&&!issue)return;
    const heading=node('div',null,'pt-social-row pt-social-head');
    if(profile)heading.append(node('bdi',profile.name));
    heading.append(button('list',()=>run('list')));
    body.append(heading);
    if(profile===undefined)return;
    if(!profile){
      body.append(node('p',words.disclosure));
      entry();return;
    }
    const expiry=node('p',words.expires,'pt-note pt-expiry');
    expiry.hidden=!profile.friends.length&&!profile.invites.length;body.append(expiry);
    contacts('invites');contacts('incoming');contacts('friends');
    entry();contacts('outgoing');contacts('blocked');
    body.append(node('h3',words.record));
    record();eraseControls();
  }
  function clear(){
    generation++;pending=false;toggle.disabled=false;profile=undefined;draft='';
    clearTimeout(retry);dirty=false;live=false;stale=false;counts();
    body.replaceChildren();body.inert=false;body.removeAttribute('aria-busy');message('');
  }
  // A name can also be chosen in Account while this menu is already open.
  window.addEventListener('codex-username-change',()=>{
    if(!visible||pending||(profile?.name||'')===window.codexShareUsername?.())return;
    clear();conn.listen(update);
    if(!panel.hidden){dirty=true;void refresh()}
  });
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden){body.replaceChildren();return}
    draw();
    if((!live||stale)&&profile!==undefined&&!pending){dirty=true;void refresh()}
    else if(profile===undefined&&!pending&&!reading)run('list');
  };
  return {show(show){
    const lang=window.codexResolvedLanguage?.();
    const next=window.portauSocialWords[lang]||window.portauSocialWords.en;
    if(words!==next){
      words=next;root.dir=lang==='ar'?'rtl':'ltr';
      title.textContent=words.title;counts();
      message(issue);
      if(!panel.hidden)draw();
    }
    if(visible===show)return;
    visible=show;root.hidden=!show;
    conn.listen(show?update:null);
    if(!show)clear();
    else if(!panel.hidden){message('loading');dirty=true;void refresh()}
  }};
};
