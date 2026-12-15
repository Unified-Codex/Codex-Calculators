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
  toggle.type='button';toggle.id='ptSocialToggle';
  panel.id='ptSocialPanel';panel.hidden=true;
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('aria-expanded','false');
  root.setAttribute('aria-labelledby',toggle.id);
  status.id='ptSocialStatus';status.tabIndex=-1;status.setAttribute('role','status');
  panel.append(status,body);root.append(toggle,panel);

  let words,profile,issue='',draft='',pending=false,visible=false,generation=0;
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
  async function run(action,name){
    if(pending||!visible||panel.hidden)return;
    const serial=++generation;
    const origin=body.contains(document.activeElement)?document.activeElement:null;
    pending=true;body.inert=true;body.setAttribute('aria-busy','true');
    toggle.disabled=action==='invite'||action==='join';
    message('loading');
    let reply;
    try{reply=await conn.social(action,name)}catch{}
    // Leaving the menu or closing the panel invalidates an outstanding read.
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
    profile=reply.profile;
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
  function contacts(key,actions){
    const names=profile[key];
    if(!names.length&&key!=='friends')return;
    const group=node('section');
    group.dataset.group=key;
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
    body.append(group);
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
    body.replaceChildren();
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
    if(profile.friends.length||profile.invites.length)body.append(node('p',words.expires,'pt-note'));
    contacts('invites',['join','dismiss']);
    contacts('incoming',['accept','decline','block']);
    contacts('friends',['invite','remove','block']);
    entry();
    contacts('outgoing',['cancel']);
    contacts('blocked',['unblock']);
    body.append(node('h3',words.record));
    record();eraseControls();
  }
  function clear(){
    generation++;pending=false;toggle.disabled=false;profile=undefined;draft='';
    body.replaceChildren();body.inert=false;body.removeAttribute('aria-busy');message('');
  }
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden)clear();else run('list');
  };
  return {show(show){
    const lang=window.codexResolvedLanguage?.();
    const next=window.portauSocialWords[lang]||window.portauSocialWords.en;
    if(words!==next){
      words=next;root.dir=lang==='ar'?'rtl':'ltr';
      toggle.textContent=words.title;
      message(issue);
      if(!panel.hidden)draw();
    }
    if(visible===show)return;
    visible=show;root.hidden=!show;
    if(!show)clear();
    else if(!panel.hidden)run('list');
  }};
};
