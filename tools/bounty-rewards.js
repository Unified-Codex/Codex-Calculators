(()=>{
  const keys=Object.keys(window.bountyRewards);
  const place={z:'Zariman',c:'Entrati Lab',h:'WF1999',v:'Orb Vallis',e:'Cetus',d:'Cambion Drift'};
  // Use the published level bands so a missing table cannot shift later rewards.
  const bands={z:[50,60,70,90,110],c:[55,65,75,95,115],h:[55,65,75,85,95,105,115]};
  const nokko=[false,true].map(sp=>['Critter Liberation','Corporate Restructuring','Weed The Gardens']
    .map(name=>keys.find(k=>k.startsWith('Nokko: '+name)&&k.includes('Steel Path')===sp)));
  const heists=new Map(keys.filter(k=>k.includes('PROFIT-TAKER - PHASE ')).map(k=>[k.slice(-1),k]));
  const node=(tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;return el};
  function source(r,steel=false){
    const b=r.origin||r.board;
    if(r.board==='n')return nokko[Number(steel)][+r.tier-1];
    if(r.tier==='heist'){
      return heists.get(r.mission.slice(-1));
    }
    if(r.path==='both'){
      const n=bands[b]?.[+r.tier-1];
      if(n)return 'Level '+n+' - '+(n+5)+' '+place[b]+' Bounty';
      return;
    }
    if(!r.levels)return;
    return 'Level '+r.levels.replace('–',' - ')+' '+((r.arcana||r.tier.startsWith('V'))?(r.arcana?'Arcana ':'')+'Isolation Vault':place[b]+' Bounty');
  }
  function display(d,w,lang){
    const num=n=>n.toLocaleString(lang);
    const value=(amount,board)=>{
      const mult=board==='z'?2500:board==='d'?100:1;
      if(mult===1)return num(amount)+' '+d[1];
      return num(amount)+' '+d[board==='z'?3:2]+' · '+d[29]+' '+num(amount*mult)+' '+d[1];
    };
    function earnings(r,path){
      if(r.board==='n')return (path==='steel'?'15–19':'11–15')+' Fergolyte · '+d[28]+' · '+d[19]+(path==='steel'?' · 1 '+d[4]:'');
      if(r.path==='both'){
        const base=r.board==='z'?+r.tier:r.tier==='7'?7500:1000*Number(r.tier);
        const a=value(base,r.board),b=value(Math.ceil(base*1.5),r.board)+' · 1 '+d[4];
        return path==='base'?a:path==='steel'?b:w[9]+' · '+a+'\n'+w[10]+' · '+b;
      }
      if(r.tier==='field')return '';
      return r.xp?value(r.xp,r.board):'';
    }
    function fill(parent,r,steel){
      const data=window.bountyRewards[source(r,steel)];
      if(!data){parent.append(node('small',d[22]));return}

      let displayed=false;
      for(const [stage,items] of Object.entries(data)){
        if(r.mission==='Profit3'&&stage.startsWith('First Completion')){
          for(const [item] of items)parent.append(node('b',d[24]+' · '+item));
          continue;
        }
        if(r.mission==='Profit3'&&stage.startsWith('Subsequent Completions'))parent.append(node('b',d[25]));
        const rotation=stage.match(/^Rotation ([ABC])/i)?.[1];
        if(rotation&&r.rotation&&rotation!==r.rotation)continue;
        if(stage.includes('Stage 4 of 5')&&r.stages&&r.stages<5)continue;
        if(!items.length)continue;
        displayed=true;
        let label=d[6];
        if(stage.includes('Stage 1'))label=d[5]+' 1';
        if(stage.includes('Stage 2'))label=d[5]+' '+(r.stages===3?'2':'2–3');
        if(stage.includes('Stage 4 of 5'))label=d[5]+' 4';
        if(r.board==='n')label=d[5]+' '+('ABC'.indexOf(rotation)+1);
        else if(rotation)label=d[21]+' '+rotation+' · '+label;
        parent.append(node('b',label));
        for(const [name,chance] of items){
          const line=node('p');
          line.append(node('span',window.rivenLongTranslate?.(name)||name),node('span',chance.toLocaleString(lang,{maximumSignificantDigits:21})+'%'));
          parent.append(line);
        }
      }
      if(!displayed)parent.append(node('small',d[22]));
    }
    function details(r,rows,steel=false,open=new Map()){
      const id=JSON.stringify([r.board,r.site,r.tier,r.mission,r.task,r.end,r.rotation,steel]);
      function remember(el,key){
        el.addEventListener('toggle',()=>{
          if(el.isConnected)el.open?open.set(key,r.end):open.delete(key);
        });
        if(open.has(key))el.open=true;
      }
      const el=node('details');
      el.append(node('summary',d[0]));
      el.ontoggle=()=>{
        if(!el.open||el.children.length>1)return;
        if(r.tier!=='field'){fill(el,r,steel);return}
        const tiers=rows.filter(x=>x.board===r.board&&x.tier.match(/^[1-5]$/)&&x.path==='base'&&!x.fixed);
        if(!tiers.length){el.append(node('small',d[22]));return}
        for(const x of tiers){
          const sub=node('details');
          const range=(r.board==='d'?['12–18','24–36','40','72–88','115–135']:['1,000–1,500','1,750–2,250','2,500–3,000','3,250–3,750','4,000–4,500'])[+x.tier-1];
          sub.append(node('summary',w[5]+' '+x.tier+' · '+range+' '+d[r.board==='d'?2:1]));
          sub.ontoggle=()=>{if(sub.open&&sub.children.length===1)fill(sub,x)};
          remember(sub,id+x.tier);el.append(sub);
        }
      };
      remember(el,id);
      return el;
    }
    return {earnings,details};
  }
  window.bountyPayouts={source,display};
})();
