window.createFissureFavorites=({get,group,isTau,TAU,names,render,visibility,current:isCurrent})=>{
  const storageKey='codex-fissure-favorites-v1',historyKey='codex-fissure-heard-v1';
  const search=get('Search'),saved=get('Saved'),suggestions=get('Suggestions');
  const sound=get('Sound'),volume=get('Volume'),player=window.createFissureAudio(()=>audible()),clips=window.fissureClips;
  const read=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key));return value&&typeof value==='object'&&!Array.isArray(value)?value:fallback}catch{return fallback}};
  const prefs=read(storageKey,{}),favorites=new Map(),history=read(historyKey,{});
  const {key,fold:normalize,identity}=window.codexFissureModel;
  function readNodes(prefs){
    favorites.clear();
    if(Array.isArray(prefs.nodes))for(const item of prefs.nodes){
      if(![0,1,2].includes(item?.mode)||typeof item.node!=='string')continue;
      const tau=window.codexTauFissures.get(item.node);
      const saved=tau?{...item,node:tau[0],missionType:tau[1]}:item;
      favorites.set(key(saved.mode,saved.node),saved);
    }
  }
  readNodes(prefs);
  const watched=m=>favorites.has(key(group(m),m.node));
  const ids=['','void','sonar','orokin','surge','custom',...(window.warframeCues?.ids||[])];
  const cueLabel=id=>window.warframeCues?.label(id,window.codexResolvedLanguage?.()||'en')??labels[3+ids.indexOf(id)];
  let pathLabels=[];
  let cue=ids.includes(prefs.sound)?prefs.sound:'void',only=false,labels,mode=0,custom=null,clipLoading=false;
  volume.value=Number(prefs.volume)||55;
  const feedback=i=>get('AudioStatus').textContent=labels[i]||'';
  // A clip can change while every visible preference stays the same.
  let clipRevision=prefs.clipRevision||'',clipRequest=0,selection=0;
  function persist(fields,change,focusId){
    window.codexPreferences.edit(storageKey,()=>{
      const latest=read(storageKey,{});
      readNodes(latest);
      change?.();
      const next={...latest,nodes:[...favorites.values()],...fields};
      try{
        localStorage.setItem(storageKey,JSON.stringify(next));
        if(change){
          window.dispatchEvent(new Event(storageKey));
          window.codexPushControls.changed();
        }
      }
      catch{readNodes(latest);feedback(19);get('Alerts').open=true}
      if(change){
        render();visibility();
        for(const next of document.querySelectorAll('#fissuresApp .fx-star')){
          if(next.dataset.favorite===focusId){next.focus({preventScroll:true});break}
        }
      }
    });
  }
  const desktop=window.codexDesktop;
  const audible=()=>!!(cue&&favorites.size);
  const armed=()=>audible()||!!(favorites.size&&desktop.enabled('fissures'));
  desktop.bind('fissures',visibility,()=>play(true));
  function summary(){
    get('Summary').textContent=labels[2]+' · '+cueLabel(cue)+(desktop.enabled('fissures')?' · '+document.querySelector('[data-desktop=fissures] span').textContent:'')+(audible()&&!player.ready()?' · '+labels[17]:'');
    get('Preview').disabled=!cue;
    get('Delete').hidden=!custom;
    saved.textContent='★ '+labels[1]+' · '+favorites.size;
    saved.setAttribute('aria-pressed',String(only));
  }
  const unlock=()=>{
    if(!cue)return;
    player.unlock();setTimeout(summary,150);
  };
  function play(preview=false){
    if(!cue)return;
    if(!(preview&&player.preview?player.preview:player.play)(cue,Number(volume.value))){feedback(17);return}
    setTimeout(()=>{if(!player.ready())feedback(17);summary()},250);
  }
  let pendingAudio=false;
  function check(current,words){
    if(desktop.enabled('fissures'))for(const m of current){
      if(watched(m))desktop.notify('fissures',m.id,m.end,[words[2+group(m)],m.tier,names(m.missionType),m.node].join(' · '),
        {pushId:identity(m),start:m.start,matches:()=>watched(m)&&isCurrent(m)});
    }
    pendingAudio=audible()&&(!player.ready()||clipLoading);
    if(!audible()||pendingAudio)return;
    const now=Date.now();
    const eligible=current.filter(m=>watched(m)&&!(history[m.id]>now||history[identity(m)]>now));
    if(!eligible.length)return;
    window.codexAlerts.once('fissures',eligible.map(m=>[identity(m),m.end]),()=>{
      if(!audible()||!player.ready()||clipLoading)return;
      const heard=read(historyKey,{});
      let fresh=false;
      for(const m of eligible){
        const occurrence=identity(m);
        if(!watched(m)||history[occurrence]>now||m.end<=Date.now())continue;
        if(heard[m.id]>now||heard[occurrence]>now){history[occurrence]=m.end;continue}
        history[occurrence]=heard[occurrence]=heard[m.id]=m.end;fresh=true;
      }
      if(!fresh)return;
      for(const id in heard)if(!(heard[id]>now))delete heard[id];
      try{localStorage.setItem(historyKey,JSON.stringify(heard))}catch{}
      play();
    });
  }
  function star(item){
    const id=key(item.mode,item.node),on=favorites.has(id),b=document.createElement('button');
    b.type='button';b.className='fx-star';b.textContent=on?'★':'☆';
    b.setAttribute('aria-pressed',String(on));b.title=(on?labels[15]:labels[14])+' · '+(isTau(item)?pathLabels[item.mode+2]+' · ':'')+item.node;
    b.setAttribute('aria-label',b.title);b.dataset.favorite=id;
    b.addEventListener('click',()=>{
      if(!on)unlock();
      persist({},()=>{if(on)favorites.delete(id);else favorites.set(id,item)},id);
    });
    return b;
  }
  const matches=m=>{
    const text=normalize([isTau(m)?'Tau Omnia':'',m.node,m.tier,m.missionType,names(m.missionType),m.enemy,names(m.enemy||'')].join(' '));
    return normalize(search.value).split(/\s+/).every(part=>text.includes(part));
  };
  function draw(current,selected,words){
    mode=selected;pathLabels=words;summary();
    const liveKeys=new Set(current.map(m=>key(group(m),m.node)));
    const results=new Map();
    if(only)for(const [id,item] of favorites){
      if((isTau(item)?TAU:item.mode)===mode&&!liveKeys.has(id)&&matches(item))results.set(id,item);
    }
    if(!only&&search.value.trim())for(const [node,missionType,rail] of window.codexFissureNodes){
      if(rail!==Number(mode===2))continue;
      const item={node,missionType};
      if(isTau(item)!==(mode===TAU)||!matches(item))continue;
      for(const path of mode===TAU?[0,1]:[mode]){
        const id=key(path,node);
        if(!liveKeys.has(id))results.set(id,{...item,mode:path});
      }
    }
    suggestions.replaceChildren();suggestions.hidden=!results.size;
    if(results.size){
      const heading=document.createElement('small');heading.textContent=labels[16]+' · '+(mode===TAU?words[19]:words[mode+2]);
      suggestions.append(heading);
      for(const item of results.values()){
        const row=document.createElement('div'),title=document.createElement('span');
        title.textContent=(mode===TAU?words[item.mode+2]+' · ':'')+item.node+(item.missionType?' · '+names(item.missionType):'');
        row.append(star(item),title);suggestions.append(row);
      }
    }
  }
  function options(){
    sound.replaceChildren();
    ids.forEach(id=>{if(id!=='custom'||custom)sound.add(new Option(cueLabel(id),id))});
    sound.value=cue;summary();
  }
  function translate(lang){
    labels=(window.fissureFavoriteWords[lang]||window.fissureFavoriteWords.en).split('|');
    search.placeholder=labels[0];search.setAttribute('aria-label',labels[0]);
    for(const [id,i] of Object.entries({SoundLabel:2,VolumeLabel:9,Preview:10,Upload:11,Delete:12,Privacy:13}))get(id).textContent=labels[i];
    if(window.codexMemory)get('Privacy').textContent=window.fissureSessionHint[lang]||window.fissureSessionHint.en;
    options();
  }
  search.addEventListener('input',render);
  saved.addEventListener('click',()=>{only=!only;search.value='';render()});
  sound.addEventListener('change',()=>{
    selection++;cue=sound.value;player.stop();feedback(-1);unlock();if(!window.codexMemory||cue!=='custom')persist({sound:cue});summary();visibility();play(true);
  });
  volume.addEventListener('input',()=>{player.volume(Number(volume.value));persist({volume:volume.value})});
  get('Preview').addEventListener('click',()=>{feedback(-1);unlock();play(true)});
  get('File').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    const request=++clipRequest,choice=selection;
    e.target.value='';player.unlock();clipLoading=true;
    try{
      if(file.size>2097152)throw Error();
      const buffer=await player.decode(file);
      if(request!==clipRequest)return;
      await clips.save(file);
      if(request!==clipRequest)return;
      clipRevision=crypto.randomUUID();
      // A preset chosen while the file decoded takes precedence over auto-preview.
      player.clip(buffer);custom=file;
      if(choice===selection)cue='custom';
      if(!window.codexMemory)persist(choice===selection?{sound:cue,clipRevision}:{clipRevision});
      options();feedback(-1);
      if(choice===selection)play(true);
      visibility();
    }catch{if(request===clipRequest)feedback(18)}finally{if(request===clipRequest)clipLoading=false}
  });
  get('Delete').addEventListener('click',async()=>{
    try{
      const request=++clipRequest;clipLoading=false;
      await clips.remove();
      if(request!==clipRequest)return;
      clipRevision=crypto.randomUUID();
      custom=null;player.stop();player.clip(null);
      if(cue==='custom')cue='void';
      persist(window.codexMemory?{sound:cue}:{sound:cue,clipRevision});options();feedback(-1);
    }catch{feedback(19)}
  });
  window.codexPreferences.watch(storageKey,()=>{
    const next=read(storageKey,{});
    readNodes(next);
    const prev=cue;
    const localClip=window.codexMemory&&custom&&prev==='custom';
    cue=localClip?'custom':ids.includes(next.sound)?next.sound:'void';
    volume.value=Number(next.volume)||55;
    if(prev!==cue){selection++;player.stop()}
    player.volume(Number(volume.value));
    if(!window.codexMemory&&clipRevision!==(next.clipRevision||'')){
      clipRevision=next.clipRevision||'';
      player.stop();player.clip(null);custom=null;
      void restore();
    }else if(cue==='custom'&&!custom&&!clipLoading)void restore();
    options();render();visibility();
  });
  async function restore(){
    const request=++clipRequest;
    clipLoading=true;
    try{
      const file=await clips.load();
      if(request!==clipRequest)return;
      const buffer=file?await player.decode(file):null;
      if(request!==clipRequest)return;
      custom=file||null;player.clip(buffer);
      if(!custom&&cue==='custom')cue='void';
    }catch{if(request===clipRequest&&cue==='custom'){cue='void';feedback(18)}}
    finally{if(request===clipRequest){clipLoading=false;options()}}
  }
  return {translate,restore,armed,awaitingAudio:()=>pendingAudio&&audible()&&player.ready()&&!clipLoading,check,watched,draw,show:m=>(!only||watched(m))&&matches(m),
    star:m=>star({mode:group(m),node:m.node,missionType:m.missionType,nodeKey:isTau(m)?m.nodeKey:undefined})};
};
