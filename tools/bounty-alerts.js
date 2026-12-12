// Only new feed occurrences can alert. Filtering, starring and language changes never trigger audio.
window.createBountyAlerts=function($,read,write,key,view){
  const player=window.createFissureAudio(),ids=['','void','sonar','orokin','surge'];
  const sound=$('Sound'),volume=$('Volume'),preview=$('Preview'),prefs=read('-audio',{})||{};
  let cue=ids.includes(prefs.sound)?prefs.sound:'',note='',unlock='';
  volume.value=Number(prefs.volume)||55;
  const seen=new Map();
  const save=()=>write('-audio',{sound:cue,volume:Number(volume.value)});
  const armed=()=>!!cue&&player.ready();
  function status(){
    preview.disabled=volume.disabled=!cue;
    $('AudioNote').textContent=cue&&!armed()?unlock:note;
  }
  function play(){
    if(cue)player.play(cue,Number(volume.value));
    status();setTimeout(status,300);
  }
  sound.onchange=()=>{player.stop();cue=sound.value;save();play()};
  preview.onclick=play;
  volume.oninput=()=>player.volume(Number(volume.value));
  volume.onchange=save;
  function translate(lang){
    const words=window.fissureFavoriteWords[lang].split('|');
    $('SoundLabel').textContent=words[2];$('VolumeLabel').textContent=words[9];
    preview.textContent=words[10];unlock=words[17];
    note=window.arbitrationWords[lang].split('|')[13];
    sound.replaceChildren(...ids.map((id,i)=>new Option(words[3+i],id)));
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
    // Serialize simultaneous refreshes across tabs when Web Locks are available.
    if(!window.codexMemory&&navigator.locks)void navigator.locks.request(key+'-heard',claim).catch(claim);
    else claim();
  }
  function observe(rows,matches,notify,shared=()=>false){
    const now=Date.now();
    for(const [key,end] of seen)if(end<=now)seen.delete(key);
    const fresh=new Map();
    const batch=new Map();
    for(const r of rows){
      if(!r.end||r.end<=now)continue;
      const key=[r.board,r.tier,r.mission,r.taskKey,Math.round(r.end/60000)].join('|');
      // Track each location, but ordinary mission favorites still share a single alert.
      const location=r.site?key+'|'+r.site:key;
      if(notify&&!seen.has(location)&&matches(r)){
        const id=shared(r)?key:location;
        if(!seen.has(id))fresh.set(id,r.end);
      }
      batch.set(location,r.end);
      batch.set(key,r.end);
    }
    for(const [key,end] of batch)seen.set(key,end);
    if(fresh.size&&armed())notifyOnce(fresh);
  }
  return {armed,observe,translate};
};
