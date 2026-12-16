// Only new feed occurrences can alert. Filtering, starring and language changes never trigger audio.
window.createBountyAlerts=function($,read,write,key,view,describe){
  const player=window.createFissureAudio(()=>!!cue),ids=['','void','sonar','orokin','surge',...(window.warframeCues?.ids||[])];
  const sound=$('Sound'),volume=$('Volume'),preview=$('Preview'),prefs=read('-audio',{})||{};
  let cue=ids.includes(prefs.sound)?prefs.sound:'',note='',unlock='';
  volume.value=Number(prefs.volume)||55;
  const seen=new Map(),pending=new Map();
  let currentBatch;
  const save=()=>write('-audio',{sound:cue,volume:Number(volume.value)});
  const armed=()=>!!cue&&player.ready();
  const desktop=window.codexDesktop;
  const enabled=()=>!!cue||desktop?.enabled('bounties');
  desktop?.bind('bounties',view,()=>play(true));
  function status(){
    if(!cue)pending.clear();
    preview.disabled=volume.disabled=!cue;
    $('AudioNote').textContent=cue&&!armed()?unlock:note;
  }
  function play(preview=false){
    if(cue)(preview&&player.preview?player.preview:player.play)(cue,Number(volume.value));
    status();setTimeout(status,300);
  }
  sound.onchange=()=>{player.stop();cue=sound.value;save();play(true);view()};
  preview.onclick=()=>play(true);
  volume.oninput=()=>player.volume(Number(volume.value));
  volume.onchange=save;
  function translate(lang){
    const words=window.fissureFavoriteWords[lang].split('|');
    $('SoundLabel').textContent=words[2];$('VolumeLabel').textContent=words[9];
    preview.textContent=words[10];unlock=words[17];
    note=window.arbitrationWords[lang].split('|')[13];
    sound.replaceChildren(...ids.map((id,i)=>new Option(window.warframeCues?.label(id,lang)??words[3+i],id)));
    sound.value=cue;status();
  }
  window.codexPreferences.watch(key+'-audio',()=>{
    const next=read('-audio',{})||{};
    cue=ids.includes(next.sound)?next.sound:'';
    sound.value=cue;volume.value=Number(next.volume)||55;
    player.stop();player.volume(Number(volume.value));status();view();
  });
  function notifyOnce(fresh){
    const claim=()=>{
      if(!armed())return;
      const now=Date.now(),prior=read('-heard',{}),heard={};
      for(const [id,end] of Object.entries(prior||{}))if(Number.isFinite(end)&&end>now)heard[id]=end;
      let playNow=false;
      for(const [id,end] of fresh)if(end>now&&!heard[id]){
        heard[id]=end;playNow=true;
      }
      if(playNow){write('-heard',heard);play()}
    };
    if(window.codexAlerts)window.codexAlerts.once('bounties',[...fresh],claim);
    else claim();
  }
  function flush(){
    const fresh=new Map();
    for(const [id,{row,matches}] of pending){
      if(!cue||row.end<=Date.now()||!matches(row))pending.delete(id);
      else if(armed()){fresh.set(id,row.end);pending.delete(id)}
    }
    if(fresh.size)notifyOnce(fresh);
  }
  function observe(rows,matches,notify,shared=()=>false){
    const now=Date.now();
    for(const [key,end] of seen)if(end<=now)seen.delete(key);
    const batch=new Map();
    for(const r of rows){
      if(!r.end||r.end<=now)continue;
      const key=[r.board,r.tier,r.mission,r.taskKey,Math.round(r.end/60000)].join('|');
      // Track each location, but ordinary mission favorites still share a single alert.
      const location=r.site?key+'|'+r.site:key;
      if(enabled()&&notify&&!seen.has(location)&&matches(r)){
        const id=shared(r)?key:location;
        if(!seen.has(id)){
          if(desktop?.enabled('bounties'))desktop.notify('bounties',id,r.end,describe(r),
            {pushId:key,matches:()=>currentBatch.has(location)&&matches(r)});
          if(cue)pending.set(id,{row:r,matches});
        }
      }
      batch.set(location,r.end);
      batch.set(key,r.end);
    }
    currentBatch=batch;
    for(const [key,end] of batch)seen.set(key,end);
    for(const id of pending.keys())if(!batch.has(id))pending.delete(id);
    flush();
  }
  return {enabled,observe,translate,flush};
};
