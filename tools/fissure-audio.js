// Warframe audio © Digital Extremes. Sources and edits in assets/alerts/README.md.
// Decode only the chosen clip, synchronously, so the first tap can play on iOS.
window.warframeCues=(()=>{
  const rows={
  "ko": "자리움 획득|희귀 저장고|두비리 조각|클렘|오디스|월리|중재자",
  "tr": "Zarium toplama|Nadir zula|Duviri parçası|Clem|Ordis|Wally|Arbiter",
  "uk": "Підбір заріуму|Рідкісний сховок|Фрагмент Дувірі|Клем|Ордіс|Воллі|Арбітр",
  "th": "เก็บ Zarium|กล่องหายาก|ชิ้นส่วน Duviri|Clem|Ordis|Wally|Arbiter",
  "zh-Hant": "拾取 Zarium|稀有儲藏箱|渡域碎片|Clem|Ordis|Wally|仲裁者",

    en:"Zarium pickup|Rare cache|Duviri fragment|Clem|Ordis|Wally|Arbiter",
    es:"Recogida de Zarium|Alijo raro|Fragmento de Duviri|Clem|Ordis|Wally|Árbitro",
    pt:"Coleta de Zarium|Caixa rara|Fragmento de Duviri|Clem|Ordis|Wally|Árbitro",
    fr:"Collecte de Zarium|Cache rare|Fragment de Duviri|Clem|Ordis|Wally|Arbitre",
    de:"Zarium-Fund|Seltener Behälter|Duviri-Fragment|Clem|Ordis|Wally|Schiedsrichter",
    it:"Raccolta Zarium|Cassa rara|Frammento di Duviri|Clem|Ordis|Wally|Arbitro",
    pl:"Podniesienie Zarium|Rzadka skrytka|Fragment Duviri|Clem|Ordis|Wally|Arbiter",
    ru:"Подбор Зариума|Редкий тайник|Фрагмент Дувири|Клем|Ордис|Человек в стене|Арбитр",
    zh:"拾取扎里姆|稀有储藏箱|双衍王境碎片|克莱姆|奥迪斯|墙中人|仲裁者",
    ja:"Zarium 取得|レアコンテナ|デュヴィリ断片|クレム|Ordis|壁の中の者|仲裁者",
    ar:"التقاط زاريوم|مخبأ نادر|شظية دوفيري|كليم|أورديس|رجل الجدار|المُحكّم"
  };
  const pcm=window.codexAlertPCM||{},ids=Object.freeze(Object.keys(pcm)),cache=new Map();
  function label(id,lang){
    const index=ids.indexOf(id);
    if(index<0)return;
    const name=(rows[lang]||rows.en).split('|')[index];
    return 'WF · '+name+(index>=3&&lang!=='en'&&id!=='clem'?' (EN)':'');
  }
  function samples(id){
    if(!Object.hasOwn(pcm,id))return;
    if(!cache.has(id)){
      const bytes=atob(pcm[id]),out=new Float32Array(bytes.length/2);
      for(let i=0;i<out.length;i++){
        const n=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8);
        out[i]=(n>=32768?n-65536:n)/32768;
      }
      cache.set(id,out);
    }
    return cache.get(id);
  }
  return {ids,label,samples};
})();
window.createFissureAudio=function(enabled=()=>false){
  let ctx,output,active,custom,resuming,primed=false,serial=0,media,mediaURL,fallbackReady=false,mediaMode=false;
  const touch=navigator.maxTouchPoints>0;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||navigator.platform==='MacIntel'&&touch;
  const foregroundOnly=ios||/Android/.test(navigator.userAgent||'');
  async function decode(file){
    if(!unlock())throw Error();
    const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
    if(!buffer.duration||buffer.duration>12)throw Error('Invalid duration');
    return buffer;
  }
  function unlock(gesture=navigator.userActivation?.isActive===true){
    try{
      if(!ctx||ctx.state==='closed'){
        stop();
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        output=ctx.createGain();output.connect(ctx.destination);
        primed=false;resuming=null;
      }
      // WebKit can require a source to start synchronously during a real tap.
      if(touch&&gesture&&!primed){
        try{
          const source=ctx.createBufferSource();
          source.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
          source.connect(ctx.destination);source.onended=()=>source.disconnect();
          source.start();primed=true;
        }catch{}
      }
      // iOS also reports "interrupted" after app switches or screen locks.
      if(ctx.state!=='running')resuming=Promise.resolve(ctx.resume()).catch(()=>{});
    }catch{return false}
    return true;
  }
  // An interaction anywhere on the calculator can unlock an enabled cue.
  function enable(event){
    if(ios&&mediaMode)return;
    if(event.isTrusted&&enabled()&&((touch&&!primed)||ctx?.state!=='running'))unlock(true);
  }
  for(const event of touch?['click','keydown','pointerup','touchend']:['click','keydown','touchend'])document.addEventListener(event,enable,true);
  if(navigator.userActivation?.hasBeenActive)queueMicrotask(()=>{if(enabled())unlock()});
  // Recover previously enabled audio on return, without polling or starting new contexts.
  function recover(){
    // Mobile can keep reporting "running" while its output is suppressed.
    // Cancel pending starts on hide instead of consuming an unheard occurrence.
    if(foregroundOnly&&document.hidden){stop();return}
    if(!document.hidden&&!(ios&&mediaMode)&&ctx&&ctx.state!=='running'&&enabled())unlock(false);
  }
  if(touch){
    document.addEventListener('visibilitychange',recover);
    window.addEventListener('pageshow',recover);
    window.addEventListener('focus',recover);
  }
  function stop(){
    serial++;
    if(active){active.disconnect();active=null}
    if(media)try{media.pause();media.currentTime=0}catch{}
    if(mediaURL){URL.revokeObjectURL(mediaURL);mediaURL=null}
  }
  function volume(value){
    if(!output)return;
    const level=(value/100)**1.5*.48;
    // Set the first sample to the requested level. Ramp only active slider edits.
    if(active)output.gain.setTargetAtTime(level,ctx.currentTime,.012);
    else output.gain.setValueAtTime(level,ctx.currentTime);
  }
  function playMedia(id,value,request,declined){
    try{
      media??=new window.Audio();
      mediaURL=URL.createObjectURL(waveFile(id,value));
      media.src=mediaURL;
      Promise.resolve(media.play()).then(()=>{
        if(serial!==request)return;
        if(foregroundOnly&&document.hidden){stop();return}
        fallbackReady=true;if(ios)mediaMode=true;
      },()=>{
        if(serial!==request)return;
        fallbackReady=false;declined?.();
      });
      return true;
    }catch{fallbackReady=false;return false}
  }
  function play(id,value,preview=false){
    if(!id)return false;
    if(foregroundOnly&&document.hidden){stop();return false}
    // An explicit iOS preview uses ordinary media playback. Once that element
    // succeeds, foreground alerts reuse it; a running Web Audio context alone
    // cannot tell us whether its ambient output is audible on the phone.
    if(ios&&(preview||mediaMode)){
      stop();
      if(!window.Audio||!fallbackReady&&(!preview||navigator.userActivation?.isActive!==true))return false;
      mediaMode=true;
      // A denied preview stays unready. Never follow it with a second engine.
      return playMedia(id,value,serial);
    }
    const available=unlock();
    stop();
    if(available&&(!touch||ctx.state==='running'))return startCue(id,value);
    if(!touch)return false;
    // Never play both engines. Only try media on an active gesture or after an
    // earlier successful media play; both engines remain subject to OS policy.
    const context=ctx,request=serial,deadline=Date.now()+2500;
    const current=()=>serial===request&&!document.hidden&&Date.now()<=deadline;
    function resumeCue(){
      if(!available)return;
      if(current()&&ctx===context&&ctx.state==='running')startCue(id,value);
      else resuming?.then(()=>{
        if(current()&&ctx===context&&ctx.state==='running')startCue(id,value);
      }).catch(()=>{});
    }
    if(!document.hidden&&window.Audio&&(fallbackReady||navigator.userActivation?.isActive===true)){
      if(playMedia(id,value,request,resumeCue))return true;
    }
    resumeCue();
    return available;
  }
  function startCue(id,value){
    volume(value);
    const bus=active=ctx.createGain();bus.connect(output);
    const start=ctx.currentTime+.015;
    function tone(delay,hz,to,length,level,attack=.008,wave='sine'){
      const osc=ctx.createOscillator(),env=ctx.createGain(),at=start+delay;
      osc.type=wave;osc.frequency.setValueAtTime(hz,at);
      osc.frequency.exponentialRampToValueAtTime(to,at+length);
      env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(level,at+attack);
      env.gain.exponentialRampToValueAtTime(.0001,at+length);
      osc.connect(env);env.connect(bus);osc.start(at);osc.stop(at+length+.015);
    }
    const clip=window.warframeCues.samples(id);
    if(clip||id==='custom'&&custom){
      const source=ctx.createBufferSource();
      if(clip){
        source.buffer=ctx.createBuffer(1,clip.length,16000);
        source.buffer.copyToChannel(clip,0);
      }else source.buffer=custom;
      source.connect(bus);source.start(start);
    }else notes(id,tone);
    return true;
  }
  // Both playback engines share the exact cue patterns.
  function notes(id,tone){
    if(id==='void'){
      // Suspended fifth and a detuned crystalline shimmer.
      tone(0,440,444,1.5,.52);tone(.13,660,660,1.35,.42);tone(.29,988,992,1.3,.29);
      tone(.29,992,995,1.1,.12);tone(.48,1320,1315,.8,.08);
    }else if(id==='sonar'){
      for(const i of [0,.34]){
        tone(i,260,130,.32,.45,.01,'triangle');tone(i,889,681,.47,.38);
        tone(i+.11,850,665,.43,.12);
      }
    }else if(id==='orokin'){
      for(const [ratio,gain,duration] of [[1,.55,2],[2.01,.29,1.4],[2.76,.14,.85],[4.08,.08,.42]]){
        tone(0,330*ratio,329*ratio,duration,gain);
        tone(.22,495*ratio,493*ratio,duration,.64*gain);
      }
    }else if(id==='surge'){
      tone(0,125,495,.65,.42,.23,'triangle');tone(.04,248,988,.61,.3,.25);
      tone(.3,740,740,.8,.38);tone(.36,988,994,1,.22);tone(.48,1480,1450,.64,.09);
    }
  }
  // Tiny mono WAV for iOS previews or a blocked mobile context. No sample download,
  // background playback loop, external URL or additional service request.
  function waveFile(id,value){
    const rate=16000,list=[];
    const clip=window.warframeCues.samples(id),uploaded=id==='custom'&&custom;
    if(!uploaded&&!clip)notes(id,(...note)=>list.push(note));
    const seconds=uploaded?custom.duration:Math.max(.1,...list.map(([delay,,,length])=>delay+length));
    const length=clip?.length??Math.max(1,Math.ceil(seconds*rate)),pcm=clip??new Float32Array(length);
    if(uploaded){
      for(let ch=0;ch<custom.numberOfChannels;ch++){
        const samples=custom.getChannelData(ch);
        for(let i=0;i<length;i++)pcm[i]+=(samples[Math.min(samples.length-1,Math.floor(i*custom.sampleRate/rate))]||0)/custom.numberOfChannels;
      }
    }else for(const [delay,hz,to,duration,level,attack=.008,wave='sine'] of list){
      const start=Math.round(delay*rate),count=Math.ceil(duration*rate);
      let phase=0;
      for(let i=0;i<count&&start+i<length;i++){
        const t=i/rate;
        phase+=2*Math.PI*hz*(to/hz)**(t/duration)/rate;
        const envelope=t<attack?level*t/attack:level*(.0001/level)**((t-attack)/Math.max(.001,duration-attack));
        pcm[start+i]+=(wave==='triangle'?2/Math.PI*Math.asin(Math.sin(phase)):Math.sin(phase))*envelope;
      }
    }
    const bytes=new ArrayBuffer(44+length*2),view=new DataView(bytes);
    const ascii=(offset,s)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i))};
    ascii(0,'RIFF');view.setUint32(4,36+length*2,true);ascii(8,'WAVE');ascii(12,'fmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
    ascii(36,'data');view.setUint32(40,length*2,true);
    const gain=(Math.max(0,Math.min(100,value))/100)**1.5*.48;
    for(let i=0;i<length;i++)view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,pcm[i]*gain))*32767),true);
    return new Blob([bytes],{type:'audio/wav'});
  }
  return {decode,clip:b=>{custom=b},unlock,play,preview:(id,value)=>play(id,value,true),stop,volume,
    ready:()=>(!foregroundOnly||!document.hidden)&&(ios&&mediaMode?fallbackReady:
      ctx?.state==='running'||(touch&&fallbackReady&&!document.hidden))};
};
