// A state is the next paid action. Every roll can finish, change its lock,
// or splice immediately. Index zero is the unlocked action within each phase.
(typeof window==='undefined'?self:window).kuvaModel=(()=>{
  'use strict';
  const prices=[900,1000,1200,1400,1700,2000,2350,2750,3150];
  const price=cycle=>prices[cycle]??3500;
  const vector=n=>new Float64Array(n);
  function makeMatcher(slots){
    const restricted=slots.filter(slot=>slot.size).sort((a,b)=>a.size-b.size);
    return values=>{
      function assign(index,used){
        if(index===restricted.length)return true;
        for(let i=0;i<values.length;i++){
          const bit=1<<i;
          if(!(used&bit)&&restricted[index].has(values[i])&&assign(index+1,used|bit))return true;
        }
        return false;
      }
      return assign(0,0);
    };
  }
  function combinations(pool,count,visit,chosen=[],start=0){
    if(!count){visit(chosen);return}
    for(let i=start;i<=pool.length-count;i++){
      chosen.push(pool[i]);
      combinations(pool,count-1,visit,chosen,i+1);
      chosen.pop();
    }
  }
  // Solve (I - Q) x = cost for a fixed policy. Also used for expected cycles.
  function evaluate(rows,costs){
    const n=rows.length;
    const a=rows.map((row,i)=>{
      const line=Float64Array.from(row,v=>-v);
      line[i]+=1;
      return line;
    });
    const x=Float64Array.from(costs);
    for(let i=0;i<n;i++){
      const pivot=a[i][i];
      if(!(pivot>1e-14))throw Error('Unreachable Kuva target');
      for(let j=i+1;j<n;j++){
        const factor=a[j][i]/pivot;
        if(!factor)continue;
        for(let k=i;k<n;k++)a[j][k]-=factor*a[i][k];
        x[j]-=factor*x[i];
      }
    }
    for(let i=n-1;i>=0;i--){
      for(let k=i+1;k<n;k++)x[i]-=a[i][k]*x[k];
      x[i]/=a[i][i];
    }
    return x;
  }
  function weight(row,values){
    let sum=0;
    for(let i=0;i<row.length;i++)sum+=row[i]*values[i];
    return sum;
  }
  function advance(dist,rows){
    const next=vector(dist.length);
    for(let i=0;i<dist.length;i++)if(dist[i]){
      for(let j=0;j<next.length;j++)next[j]+=dist[i]*rows[i][j];
    }
    return next;
  }
  function phase(pos,neg,slots,negative,splices){
    const p=slots.length, matches=makeMatcher(slots);
    const actions=[null,...pos.map(id=>({id,negative:false}))];
    if(negative)for(const id of neg)actions.push({id,negative:true});
    const n=actions.length,rolls=[];
    const win=(plus,minus)=>matches(plus)&&(!negative||!negative.size||negative.has(minus));
    const positive=new Map(pos.map((id,i)=>[id,i+1]));
    const negativesById=new Map(neg.map((id,i)=>[id,1+pos.length+i]));
    const options=(plus,minus)=>{
      const ids=plus.map(id=>positive.get(id));
      if(minus>=0)ids.push(negativesById.get(minus));
      return ids;
    };
    let sets=0;
    combinations(pos,p,plus=>{
      sets++;
      const negatives=negative?neg.filter(id=>!plus.includes(id)):[-1];
      for(const minus of negatives){
        const ids=options(plus,minus);
        const w=1/negatives.length;
        const roll={ids,w,win:win(plus,minus),recipes:[]};
        if(!roll.win&&splices){
          for(const [a,b] of splices.pairs){
            if(!(plus.includes(a)||minus===a)||!(plus.includes(b)||minus===b))continue;
            const remaining=plus.filter(v=>v!==a&&v!==b);
            const replaceNeg=minus===a||minus===b;
            const pool=(replaceNeg?neg:pos).filter(v=>!remaining.includes(v)&&(replaceNeg||v!==minus));
            const outcomes=pool.map(v=>splices.after.outcome(replaceNeg?remaining:[...remaining,v],replaceNeg?v:minus));
            roll.recipes.push(outcomes);
          }
        }
        rolls.push(roll);
      }
    });
    const free=splices?0.25:1;
    const direct=free*rolls.reduce((sum,r)=>sum+(r.win?r.w:0),0)/sets;
    const availableLocks=new Set();
    for(const roll of rolls)if(!roll.win)for(const id of roll.ids)availableLocks.add(id);
    const outcome=(plus,minus)=>win(plus,minus)?null:options(plus,minus);
    const choose=(ids,values)=>{
      let best=0;
      for(const id of ids)if(values[id]+1e-7<values[best])best=id;
      return best;
    };
    // Only use post-splice outcomes when their expected continuation is cheaper.
    function transitions(values,post,initial=false){
      const rows=actions.map(()=>vector(n+(post?.length||0)));
      rows[0][0]=1-free;
      for(const r of rolls){
        if(r.win)continue;
        const best=initial?0:choose(r.ids,values);
        let picked=null,lowest=values[best];
        for(const recipe of r.recipes){
          const results=recipe.map(ids=>ids?choose(ids,post):-1);
          const mean=results.reduce((sum,id)=>sum+(id<0?0:post[id]),0)/results.length;
          if(mean<lowest||(!picked&&initial&&lowest===Infinity)){lowest=mean;picked=results}
        }
        function add(row,prob){
          if(!picked){row[best]+=prob;return}
          for(const id of picked)if(id>=0)row[n+id]+=prob/picked.length;
        }
        add(rows[0],r.w*free/sets);
        for(const id of r.ids){
          // A locked negative leaves a uniformly sampled positive set.
          const prob=actions[id].negative?pos.length/(pos.length-p):r.w*pos.length/p;
          add(rows[id],prob/sets);
        }
      }
      return rows;
    }
    return {actions,direct,outcome,transitions,availableLocks};
  }
  // The optimal policy depends on the requested stats and cycle, never the budget.
  let cached;
  function solve({budget=null,...input}){
    const key=JSON.stringify(input,(_,v)=>v instanceof Set?[...v].sort((a,b)=>a-b):v);
    if(cached?.key!==key)cached={key,value:plan(input)};
    if(!cached.value)return null;
    const {chance,...result}=cached.value;
    return {...result,success:budget===null?null:chance(budget)};
  }
  function plan({pos,neg,slots,negative,pairs=[],spliceSlot=-1,start=10,adaptive=true}){
    let after=pairs.length?phase(pos,neg,slots.filter((_,i)=>i!==spliceSlot),negative):null;
    if(after&&!after.direct){after=null;pairs=[]}
    const before=phase(pos,neg,slots,negative,{after,pairs});
    if(!before.direct&&!after?.direct)return null;
    const phases=after?[before,after]:[before];
    const actions=phases.flatMap(s=>s.actions);
    const n=actions.length,split=before.actions.length;
    const costs=actions.map(a=>a?2:1);
    function policy(values,initial=false){
      const post=values.slice(split);
      const rows=before.transitions(values,post,initial);
      if(after)for(const row of after.transitions(post,null,initial)){
        const padded=vector(n);padded.set(row,split);rows.push(padded);
      }
      return rows;
    }
    let values=vector(n).fill(Infinity),rows;
    // Start with free rolls and immediate splicing. Every subsequent policy
    // improvement can retain that action or take a cheaper available lock.
    for(let iteration=0;iteration<100;iteration++){
      rows=policy(values,iteration===0||!adaptive);
      const next=evaluate(rows,costs.map(c=>3500*c));
      const done=next.every((v,i)=>Math.abs(v-values[i])<1e-6);
      values=next;
      if(done)break;
    }
    let cycles=evaluate(rows,actions.map(()=>1));
    const prefix=[];
    for(let i=prices.length-1;i>=start;i--){
      const step=policy(values,!adaptive);
      prefix.unshift(step);
      values=step.map((row,j)=>price(i)*costs[j]+weight(row,values));
      cycles=step.map(row=>1+weight(row,cycles));
    }
    const summary=distribution(rows,prefix,costs,start);
    function ranking(part,offset){
      return part.actions.map((a,i)=>part.availableLocks.has(i)&&({...a,value:values[offset+i]}))
        .filter(a=>a&&a.value+1e-6<values[offset]).sort((a,b)=>a.value-b.value);
    }
    return {kuva:values[0],cycles:cycles[0],direct:before.direct,...summary,
      locks:ranking(before,0),afterLocks:after?ranking(after,split):[]};
  }
  // Track the discounted cycles exactly, then use powers of the 3500-Kuva
  // transition matrix. Locked actions spend two units before the next decision.
  function distribution(rows,prefix,costs,start){
    const n=rows.length,early=[];
    let frontier=new Map([[0,vector(n)]]);frontier.get(0)[0]=1;
    for(let k=0;k<prefix.length;k++){
      const next=new Map();
      for(const [spent,dist] of frontier)for(let i=0;i<n;i++)if(dist[i]){
        const amount=spent+price(start+k)*costs[i];
        if(!next.has(amount))next.set(amount,vector(n));
        const to=next.get(amount),row=prefix[k][i];
        let left=dist[i];
        for(let j=0;j<n;j++){const mass=dist[i]*row[j];to[j]+=mass;left-=mass}
        if(left>0)early.push([amount,left]);
      }
      frontier=next;
    }
    const size=2*n;
    const matrix=Array.from({length:size},()=>vector(size));
    for(let i=0;i<n;i++){
      if(costs[i]===2)matrix[i][n+i]=1;
      else matrix[i].set(rows[i]);
      matrix[n+i].set(rows[i]);
    }
    const powers=[matrix],survival=new Map([[0,vector(size).fill(1)]]);
    function remaining(units){
      if(survival.has(units))return survival.get(units);
      let v=survival.get(0);
      for(let bit=0,m=units;m>0;bit++,m=Math.floor(m/2)){
        if(!powers[bit]){
          const prev=powers[bit-1];
          powers.push(prev.map(row=>advance(row,prev)));
        }
        if(m%2)v=Float64Array.from(powers[bit],row=>weight(row,v));
      }
      if(survival.size>2048){const zero=survival.get(0);survival.clear();survival.set(0,zero)}
      survival.set(units,v);
      return v;
    }
    function chance(amount){
      let total=0;
      for(const [spent,mass] of early)if(spent<=amount)total+=mass;
      for(const [spent,dist] of frontier)if(spent<=amount){
        const fail=remaining(Math.floor((amount-spent)/3500));
        for(let i=0;i<n;i++)total+=dist[i]*(1-fail[i]);
      }
      return Math.max(0,Math.min(1,total));
    }
    function quantile(q){
      let low=0,high=1;
      while(chance(high*50)<q)high*=2;
      while(high-low>1){
        const mid=Math.floor((low+high)/2);
        if(chance(mid*50)>=q)high=mid;else low=mid;
      }
      return high*50;
    }
    return {chance,thresholds:[.5,.9,.95].map(quantile)};
  }
  return {solve,price};
})();
if(typeof window==='undefined'&&typeof self!=='undefined'&&typeof self.postMessage==='function'){
  self.onmessage=({data:{id,options}})=>self.postMessage({id,result:self.kuvaModel.solve(options)});
}
