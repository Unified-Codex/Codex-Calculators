// Original synthesized cues. No samples, external requests or microphone access.
window.createFissureAudio=function(enabled=()=>false,controls=''){
  let ctx,output,active,custom,wasRunning=false;
  async function decode(file){
    if(!unlock())throw Error();
    const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
    if(!buffer.duration||buffer.duration>12)throw Error('Invalid duration');
    return buffer;
  }
  function unlock(){
    try{
      if(!ctx||ctx.state==='closed'){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        output=ctx.createGain();output.connect(ctx.destination);
        ctx.addEventListener('statechange',()=>{if(ctx.state==='running')wasRunning=true});
      }
      if(ctx.state!=='running')ctx.resume().then(()=>{if(ctx.state==='running')wasRunning=true}).catch(()=>{});
      else wasRunning=true;
    }catch{return false}
    return true;
  }
  // An interaction anywhere on the calculator can unlock an enabled cue.
  function enable(event){
    if(event.isTrusted&&ctx?.state!=='running'&&(enabled()||(controls&&event.target?.closest?.(controls))))unlock();
  }
  for(const event of ['click','keydown','touchend','pointerup'])document.addEventListener(event,enable,true);
  // Mobile browsers interrupt Web Audio when the screen locks or another app takes over.
  // Resume only previously unlocked, enabled audio; never keep a silent stream running.
  function recover(){
    if(!document.hidden&&wasRunning&&enabled()&&ctx?.state!=='running')unlock();
  }
  document.addEventListener('visibilitychange',recover);
  window.addEventListener('pageshow',recover);
  if(navigator.userActivation?.hasBeenActive)queueMicrotask(()=>{if(enabled())unlock()});
  function stop(){
    if(active){active.disconnect();active=null}
  }
  function volume(value){
    if(output)output.gain.setTargetAtTime((value/100)**1.5*.48,ctx.currentTime,.012);
  }
  function play(id,value){
    if(!id||!unlock())return false;
    stop();volume(value);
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
