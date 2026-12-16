(()=>{
  'use strict';
  const app=$('invigorationsApp'),form=$('invForm'),name=$('invName'),mode=$('invMode'),remember=$('invRemember');
  const model=window.invigorationsModel,{frames,values,codex}=window.invigorationsData;
  const platform=$('invPlatform'),check=$('invCheck'),match=$('invMatch');
  for(const [id,label] of Object.entries(model.platforms))platform.add(new Option(label,id));
  const store='codex-invigorations-v1',prefs=window.codexPreferences;
  const week=()=>model.start(Date.now());
  const el=(tag,text,cls)=>{
    const item=document.createElement(tag);
    if(text!=null)item.textContent=text;
    if(cls)item.className=cls;
    return item;
  };
  const slots=[1,2,3].map(i=>{
    const label=el('label'),text=el('span'),select=el('select');
    select.id='invSlot'+i;
    select.add(new Option('—',''));
    for(const frame of Object.keys(frames).sort())select.add(new Option(frame,frame));
    label.append(text,select);$('invSlots').append(label);
    return select;
  });
  const setSlots=frames=>slots.forEach((s,i)=>s.value=frames?.[i]||'');
  let lang,w,rotation=week(),publicView=false,running,result,notice='',personal=null;
  let format='plain',comparison,feedback='',pairs;
  const saved=prefs.readJSON(store);
  // An older tab must not restore an opted-out name or overwrite another
  // player's history when a prediction finishes after a storage change.
  let remembered=JSON.stringify(saved);
  prefs.watch(store,()=>{
    const current=JSON.stringify(prefs.readJSON(store));
    if(remembered!==current)remember.checked=false;
    remembered=current;
  });
  if(typeof saved?.name==='string'&&saved.name.length<=64&&
      (saved.platform===undefined||Object.hasOwn(model.platforms,saved.platform))){
    platform.value=saved.platform??model.detect(saved.name)??'pc';
    name.value=model.clean(saved.name);remember.checked=true;
    if(saved.platform&&['tag','profile'].includes(saved.format))format=saved.format;
    const prior=model.history(saved,rotation);
    if(prior){mode.value=prior.mode;setSlots(prior.slots)}
  }
  const time=ms=>window.codexTime.format(ms,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'},lang);
  function status(id=''){
    notice=id;
    $('invStatus').textContent=id?w[id]:'';
    $('invStatus').classList.toggle('iv-error',!!id&&id!=='loading'&&id!=='resetNotice');
    $('invRun').disabled=!!running;
    $('invPlain').disabled=!!running;
  }
  function inputs(){
    $('invSlots').hidden=mode.value==='auto';
    $('invHelp').textContent=w[mode.value+'Help'];
    $('invCodex').textContent=publicView?w.mine:w.codex;
    $('invCodex').setAttribute('aria-pressed',String(publicView));
    form.hidden=publicView;
    $('invPlain').hidden=publicView||!!running||format==='plain';
  }
  function render(){
    inputs();
    $('invResults').hidden=!result;
    if(!result)return;
    $('invUser').textContent=result.name;
    const tag=model.aliases(result.name,result.platform).tag;
    $('invTag').textContent=model.platforms[result.platform]+' · '+tag.slice(-4);
    check.hidden=publicView||result.source==='verified';
    $('invFeedback').textContent=feedback?w[feedback]:'';
    check.classList.toggle('iv-adjusted',result.format!=='plain');
    if(pairs)localizePairs();
    $('invCorrect').hidden=publicView||mode.value==='current'||result.source==='verified';
    const host=$('invWeeks');
    host.replaceChildren();
    for(const [i,offers] of [result.offers,result.next].entries()){
      const section=el('section',null,'iv-week'),head=el('header'),grid=el('div',null,'iv-cards');
      const source=i?'forecast':result.source;
      const badge=el('span',w[source],'iv-badge');
      if(source==='verified')badge.dataset.confirmed='';
      head.append(el('h3',i?w.next:w.thisWeek),el('span',time(result.now+i*model.week)),badge);
      section.append(head);
      if(offers){
        offers.forEach(([frame,a,b],index)=>{
          const card=el('article',null,'iv-offer'),heading=el('h4');
          heading.append(el('span',index+1),frame||w.unknown);
          card.append(heading);
          for(const key of [a,b]){
            const stat=el('div',null,'iv-stat'),num=el('b',values[key]);
            num.dir='ltr';
            if(values[key])stat.append(num);
            stat.append(el('span',w[key]||w.unknown));
            card.append(stat);
          }
          grid.append(card);
        });
        section.append(grid);
      }else section.append(el('p',w.error,'iv-help'));
      host.append(section);
    }
  }
  function reset(){
    running?.abort();running=null;result=null;
    comparison?.abort();comparison=null;match.disabled=false;
    check.open=false;feedback='';
    if(pairs)for(const select of pairs.flat())select.value='';
    status();render();
  }
  function rollover(){
    if(week()===rotation)return;
    const current=mode.value==='current'&&model.valid(slots.map(s=>s.value))&&week()===rotation+model.week;
    rotation=week();personal=null;
    mode.value=current?'previous':'auto';
    if(!current)setSlots([]);
    publicView=false;reset();status('resetNotice');
  }
  function localize(){
    lang=window.codexResolvedLanguage()||'en';
    w=window.invigorationsWords[lang]||window.invigorationsWords.en;
    for(const node of app.querySelectorAll('[data-iv]'))node.textContent=w[node.dataset.iv];
    slots.forEach((s,i)=>s.previousElementSibling.textContent=w.slot+' '+(i+1));
    $('invReset').textContent=w.reset+' · '+time(rotation+model.week);
    status(notice);render();
  }
  function storeInputs(){
    const username=model.clean(name.value);
    if(!remember.checked||!username)return;
    if(remembered!==JSON.stringify(prefs.readJSON(store))){remember.checked=false;return}
    if(!result||publicView||result.name!==username||result.platform!==platform.value||result.now!==week())return;
    const entry={name:username,platform:result.platform,format:result.format,week:rotation,mode:mode.value,
      slots:mode.value==='auto'?[]:slots.map(s=>s.value)};
    if(prefs.writeJSON(store,entry))remembered=JSON.stringify(entry);
  }
  async function submit(using=format,sample){
    if(rotation!==week()){rollover();localize();return}
    const username=publicView?codex.name:model.clean(name.value);
    const source=publicView?'auto':mode.value;
    const selected=source==='auto'?[]:slots.map(s=>s.value);
    reset();
    if(username.length<4||username.length>64){status('invalid');name.focus();return}
    if(source!=='auto'&&!model.valid(selected)){
      status('missing');
      slots[selected.findIndex((s,i)=>!s||selected.indexOf(s)!==i)]?.focus();
      return;
    }
    if(!publicView)player=username;
    const job=running=new AbortController();
    status('loading');
    try{
      const res=await model.predict({name:username,platform:publicView?'pc':platform.value,
        format:publicView?'plain':using,mode:source,slots:selected,now:rotation,signal:job.signal,sample});
      if(job!==running)return;
      if(week()!==rotation){rollover();localize();return}
      result=res;
      if(!publicView){format=res.format;storeInputs()}
      notice='';
      return res;
    }catch{if(job===running)notice='error'}
    finally{
      if(job===running){running=null;status(notice);render()}
    }
  }
  if(window.codexMemory)remember.closest('label').hidden=true;
  window.codexFormAction(form,$('invRun'),name,()=>{if(!running)submit()});
  // Keep hand-entered slots if the name is filled in last. Once attached to a
  // player they must never carry across a change of alias or platform.
  let player=model.clean(name.value),active=platform.value;
  function changePlayer(){
    const alias=model.clean(name.value);
    if(player&&(player!==alias||active!==platform.value)){
      format='plain';mode.value='auto';setSlots([]);
    }
    if(player!==alias)player='';
    active=platform.value;
    reset();
  }
  name.oninput=()=>{
    const detected=model.detect(name.value);
    if(detected)platform.value=detected;
    changePlayer();
  };
  platform.onchange=()=>{
    name.value=model.clean(name.value);
    changePlayer();
  };
  mode.onchange=()=>{setSlots(mode.value==='current'&&result?model.suitNames(result.offers):[]);reset()};
  for(const s of slots)s.onchange=()=>{player=model.clean(name.value);reset()};
  remember.onchange=()=>{
    if(remember.checked){
      remembered=JSON.stringify(prefs.readJSON(store));
      if(result)storeInputs();
    }else if(remembered===JSON.stringify(prefs.readJSON(store))&&prefs.write(store,null))remembered=JSON.stringify(null);
  };
  // Build the optional three-pair comparison only when opened.
  function localizePairs(){
    pairs.forEach(([off,utility],i)=>{
      off.parentElement.querySelector('legend').textContent=w.slot+' '+(i+1);
      for(const select of [off,utility]){
        const label=select===off?w.offense:w.utility;
        select.setAttribute('aria-label',w.slot+' '+(i+1)+' · '+label);
        for(const option of select.options)option.textContent=option.value?w[option.value]:label;
      }
    });
  }
  check.ontoggle=()=>{
    if(!check.open||pairs)return;
    const offensive=['PowerStrength','PowerRange','PowerDuration','MeleeDamage','PrimaryDamage',
      'SecondaryDamage','PrimaryCritChance','SecondaryCritChance','MeleeCritChance'];
    const utility=Object.keys(values).filter(k=>!offensive.includes(k));
    pairs=slots.map(()=>{
      const field=el('fieldset');
      field.append(el('legend'));
      $('invPairs').append(field);
      return [offensive,utility].map(keys=>{
        const select=el('select');
        for(const key of ['',...keys])select.add(new Option('',key));
        field.append(select);
        return select;
      });
    });
    localizePairs();
  };
  function report(key){
    feedback=key;
    $('invFeedback').textContent=key?w[key]:'';
  }
  $('invPairs').onchange=()=>{
    comparison?.abort();comparison=null;match.disabled=false;report('');
  };
  match.onclick=async()=>{
    if(!result||publicView||!pairs||comparison)return;
    if(week()!==rotation){rollover();localize();return}
    const empty=pairs.flat().find(select=>!select.value);
    if(empty){report('incomplete');empty.focus();return}
    const job=comparison=new AbortController();
    match.disabled=true;report('checking');
    try{
      const buffs=pairs.map(row=>row.map(select=>select.value));
      const found=await model.matchBuffs({...result,buffs,signal:job.signal});
      if(job!==comparison)return;
      if(week()!==rotation){rollover();localize();return}
      if(!found){report('unmatched');return}
      if(found.sample){
        // Keep the exact current-week response we checked, including its suit IDs.
        const updated=await submit(found.format,found.sample);
        if(!updated||updated!==result||publicView)return;
        pairs.forEach((row,i)=>row.forEach((select,j)=>select.value=buffs[i][j]));
        check.open=true;
      }
      report('matched');
    }catch{if(job===comparison)report('error')}
    finally{if(job===comparison){comparison=null;match.disabled=false}}
  };
  $('invPlain').onclick=()=>submit('plain');
  $('invCorrect').onclick=()=>{
    mode.value='current';setSlots(model.suitNames(result.offers));reset();
    slots[0].focus();
  };
  $('invCodex').onclick=()=>{
    publicView=!publicView;
    if(publicView){personal=result;submit()}
    else{reset();result=personal;personal=null;render()}
  };
  let timer;
  function watch(){
    clearTimeout(timer);
    if(document.documentElement.dataset.calculatorView!=='invigorations'||document.hidden)return;
    rollover();localize();
    timer=setTimeout(watch,Math.max(1,rotation+model.week-Date.now()+25));
  }
  document.addEventListener('calculator-view-change',watch);
  document.addEventListener('visibilitychange',watch);
  document.addEventListener('codex-language-changed',localize);
  document.addEventListener('codex-timezone-change',localize);
  watch();
})();
