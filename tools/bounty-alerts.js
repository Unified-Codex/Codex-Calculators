// Only new feed occurrences can alert. Filtering, starring and language changes never trigger audio.
window.createBountyAlerts=function($,read,write){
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
  function observe(rows,matches,notify,shared=()=>false){
    const now=Date.now();
    for(const [key,end] of seen)if(end<=now)seen.delete(key);
    let fresh=false;
    const batch=new Map();
    for(const r of rows){
      if(!r.end||r.end<=now)continue;
      const key=[r.board,r.tier,r.mission,r.taskKey,Math.round(r.end/60000)].join('|');
      // Track each location, but ordinary mission favorites still share a single alert.
      const location=r.site?key+'|'+r.site:key;
      if(notify&&!seen.has(location)&&matches(r)&&(!seen.has(key)||!shared(r)))fresh=true;
      batch.set(location,r.end);
      batch.set(key,r.end);
    }
    for(const [key,end] of batch)seen.set(key,end);
    if(fresh&&armed())play();
  }
  return {armed,observe,translate};
};
