// All times are Unix seconds. Reject partial feeds and unknown node IDs rather than shifting a rotation.
window.arbitrationSchedule=(()=>{
  const {nodes,start,rotation}=window.arbitrationData;
  const ids=new Map(nodes.map((n,i)=>[n[0],i]));
  const hour=3600;
  function parse(text,now){
    const first=Math.floor(now/hour)*hour,slots=new Map();
    for(const line of text.split('\n')){
      const [raw,id]=line.trim().split(','),epoch=Number(raw);
      if(epoch<first||epoch>first+91*86400)continue;
      if(!Number.isInteger(epoch)||epoch%hour||!ids.has(id)||slots.has(epoch))throw Error('Unexpected schedule');
      slots.set(epoch,ids.get(id));
    }
    const count=91*24+1;
    if(slots.size!==count)throw Error('Incomplete schedule');
    return {start:first,rotation:Array.from({length:count},(_,i)=>String.fromCharCode(35+slots.get(first+i*hour))).join(''),checked:now};
  }
  function rows(now,cache){
    const first=Math.floor(now/hour)*hour,out=[];
    for(let i=0;i<=90*24;i++){
      const epoch=first+i*hour;
      const code=cache?.rotation?.charCodeAt((epoch-cache.start)/hour);
      const index=Number.isInteger(code)&&nodes[code-35]?code-35:rotation.charCodeAt((epoch-start)/hour)-35;
      if(nodes[index])out.push({epoch,index,id:nodes[index][0],key:epoch+'-'+nodes[index][0]});
    }
    return out;
  }
  function excluded(time,from,to){
    return from<to?time>=from&&time<to:from>to&&(time>=from||time<to);
  }
  function validate(cache){
    if(cache&&(typeof cache.rotation!=='string'||cache.rotation.length!==91*24+1||!Number.isSafeInteger(cache.start)||cache.start%3600||!Number.isSafeInteger(cache.checked)||cache.checked>Date.now()/1000||[...cache.rotation].some(c=>!nodes[c.charCodeAt(0)-35])))cache=null;
    return cache||null;
  }
  return {parse,rows,excluded,validate};
})();
