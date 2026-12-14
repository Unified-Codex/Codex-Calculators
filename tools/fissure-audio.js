// Original synthesized cues. No samples, external requests or microphone access.
window.createFissureAudio=function(enabled=()=>false){
  let ctx,output,active,custom,resuming,primed=false,serial=0;
  const touch=navigator.maxTouchPoints>0;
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
    if(event.isTrusted&&enabled()&&((touch&&!primed)||ctx?.state!=='running'))unlock(true);
  }
  for(const event of touch?['click','keydown','pointerup','touchend']:['click','keydown','touchend'])document.addEventListener(event,enable,true);
  if(navigator.userActivation?.hasBeenActive)queueMicrotask(()=>{if(enabled())unlock()});
  // Recover previously enabled audio on return, without polling or starting new contexts.
  function recover(){
    if(!document.hidden&&ctx&&ctx.state!=='running'&&enabled())unlock(false);
  }
  if(touch){
    document.addEventListener('visibilitychange',recover);
    window.addEventListener('pageshow',recover);
    window.addEventListener('focus',recover);
  }
  function stop(){
    serial++;
    if(active){active.disconnect();active=null}
  }
  function volume(value){
    if(output)output.gain.setTargetAtTime((value/100)**1.5*.48,ctx.currentTime,.012);
  }
  function play(id,value){
    if(!id||!unlock())return false;
    stop();
    if(!touch||ctx.state==='running')return startCue(id,value);
    // Wait for the actual resume rather than scheduling sound into a blocked context.
    // Discard stale previews and any cue superseded by another selection or stop.
    const context=ctx,request=serial,deadline=Date.now()+2500;
    resuming?.then(()=>{
      if(ctx===context&&serial===request&&ctx.state==='running'&&!document.hidden&&Date.now()<=deadline)startCue(id,value);
    }).catch(()=>{});
    return true;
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
    if(id==='custom'&&custom){
      const source=ctx.createBufferSource();source.buffer=custom;source.connect(bus);source.start(start);
    }else if(id==='void'){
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
    return true;
  }
  return {decode,clip:b=>{custom=b},unlock,play,stop,volume,ready:()=>ctx?.state==='running'};
};
